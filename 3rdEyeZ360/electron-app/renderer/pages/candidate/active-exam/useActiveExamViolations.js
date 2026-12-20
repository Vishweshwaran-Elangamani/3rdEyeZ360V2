import { useCallback, useEffect, useRef, useState } from "react";
import { fetchCandidateViolationSummary } from "../../../services/api/candidateApi";
import {
  canonicalStatus,
  findIdentityContinuitySignal,
  pick,
  toUpper,
} from "./activeExamUtils";

export function useActiveExamViolations({
  assessmentId,
  accessToken,
  isTemporaryInterview,
  refs,
  progressiveWarning,
  setProgressiveWarning,
  setIdentityBlocked,
  setIdentityBlockDetails,
  setLiveAssessment,
  setPauseLocked,
  setBrowserError,
  hideBrowserImmediately,
  cleanupExamShell,
  clearWaitingSession,
  onReturnToDashboard,
}) {
  const {
    completedRef,
    entryGrantedRef,
    intentionalExitRef,
    monitoringStartedRef,
    sessionIdRef,
    thresholdExitRef,
    removalNoticeRef,
  } = refs;

  const removalRedirectTimerRef = useRef(null);

  const [candidateViolations, setCandidateViolations] = useState([]);
  const [violationCount, setViolationCount] = useState(0);
  const [violationLimit, setViolationLimit] = useState(0);
  const [violationsLoading, setViolationsLoading] = useState(false);
  const [violationsError, setViolationsError] = useState("");

  const exitForViolationThreshold = useCallback(
    async (payload = {}) => {
      if (isTemporaryInterview || thresholdExitRef.current || completedRef.current) return;

      thresholdExitRef.current = true;
      intentionalExitRef.current = true;
      entryGrantedRef.current = false;
      monitoringStartedRef.current = false;
      sessionIdRef.current = null;
      setPauseLocked(false);

      setLiveAssessment((previous) => ({
        ...(previous || {}),
        ...(payload?.assessment || {}),
        status: "LOCKED",
        assessmentstatus: "LOCKED",
        assessment_status: "LOCKED",
        thresholdreached: true,
        threshold_reached: true,
        requiresreentryapproval: true,
        requires_reentry_approval: true,
        activesessionid: null,
        active_session_id: null,
      }));
      setBrowserError("");

      try {
        await cleanupExamShell();
      } finally {
        clearWaitingSession();
        await onReturnToDashboard?.();
      }
    },
    [
      cleanupExamShell,
      clearWaitingSession,
      completedRef,
      entryGrantedRef,
      intentionalExitRef,
      isTemporaryInterview,
      monitoringStartedRef,
      onReturnToDashboard,
      sessionIdRef,
      setBrowserError,
      setLiveAssessment,
      setPauseLocked,
      thresholdExitRef,
    ],
  );

  const scheduleDisqualificationExit = useCallback(
    (payload) => {
      if (isTemporaryInterview) return;
      if (removalRedirectTimerRef.current) window.clearTimeout(removalRedirectTimerRef.current);
      removalRedirectTimerRef.current = window.setTimeout(() => {
        removalRedirectTimerRef.current = null;
        void exitForViolationThreshold(payload);
      }, 12000);
    },
    [exitForViolationThreshold, isTemporaryInterview],
  );

  const confirmDisqualificationExit = useCallback(async () => {
    if (removalRedirectTimerRef.current) {
      window.clearTimeout(removalRedirectTimerRef.current);
      removalRedirectTimerRef.current = null;
    }
    await exitForViolationThreshold({
      violation_count: progressiveWarning?.count ?? violationCount,
      allowed_limit: progressiveWarning?.limit ?? violationLimit,
      threshold_reached: true,
      status: "LOCKED",
    });
  }, [exitForViolationThreshold, progressiveWarning, violationCount, violationLimit]);

  const presentViolationRemoval = useCallback(
    (payload = {}) => {
      if (
        isTemporaryInterview ||
        removalNoticeRef.current ||
        thresholdExitRef.current ||
        completedRef.current
      ) {
        return;
      }
      removalNoticeRef.current = true;
      const count = Number(
        pick(
          payload?.violationcount,
          payload?.violation_count,
          payload?.assessment?.violationcount,
          payload?.assessment?.violation_count,
          violationCount,
          0,
        ) || 0,
      );
      const limit = Number(
        pick(
          payload?.allowedlimit,
          payload?.allowed_limit,
          payload?.violationthreshold,
          payload?.violation_threshold,
          payload?.assessment?.violationthreshold,
          payload?.assessment?.violation_threshold,
          violationLimit,
          0,
        ) || 0,
      );
      setProgressiveWarning({
        level: "REMOVAL",
        message:
          "The maximum number of confirmed violations has been reached. Your assessment session has been ended in accordance with the examination monitoring rules.",
        type: "Assessment access revoked",
        count,
        limit,
      });
      hideBrowserImmediately();
      scheduleDisqualificationExit({ ...payload, violation_count: count, allowed_limit: limit });
    },
    [
      completedRef,
      hideBrowserImmediately,
      isTemporaryInterview,
      removalNoticeRef,
      scheduleDisqualificationExit,
      setProgressiveWarning,
      thresholdExitRef,
      violationCount,
      violationLimit,
    ],
  );

  useEffect(
    () => () => {
      if (removalRedirectTimerRef.current) {
        window.clearTimeout(removalRedirectTimerRef.current);
        removalRedirectTimerRef.current = null;
      }
    },
    [],
  );

  const loadCandidateViolations = useCallback(
    async ({ silent = false } = {}) => {
      if (!assessmentId || !accessToken) return;
      if (!silent) setViolationsLoading(true);
      try {
        const data = await fetchCandidateViolationSummary(assessmentId);
        setCandidateViolations(Array.isArray(data?.violations) ? data.violations : []);
        setViolationCount(Number(data?.violationcount ?? data?.violation_count ?? 0) || 0);
        setViolationLimit(Number(data?.allowedlimit ?? data?.allowed_limit ?? 0) || 0);
        setViolationsError("");
      } catch (error) {
        if (!silent) {
          setViolationsError(
            error?.response?.data?.detail || error?.message || "Violation history could not be loaded.",
          );
        }
      } finally {
        if (!silent) setViolationsLoading(false);
      }
    },
    [assessmentId, accessToken],
  );

  useEffect(() => {
    if (!assessmentId || !accessToken) return undefined;
    const poll = () => void loadCandidateViolations({ silent: true });
    const initial = window.setTimeout(poll, 0);
    const timer = window.setInterval(poll, 5000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [assessmentId, accessToken, loadCandidateViolations]);

  useEffect(() => {
    if (!window.electronAPI?.onDetectionResult) return undefined;

    const unsubscribe = window.electronAPI.onDetectionResult((payload) => {
      const identitySignal = findIdentityContinuitySignal(payload);
      if (identitySignal?.mismatch) {
        setIdentityBlockDetails(identitySignal);
        setIdentityBlocked(true);
        hideBrowserImmediately();
      } else if (identitySignal?.samePerson) {
        setIdentityBlockDetails(identitySignal);
        setIdentityBlocked(false);
      }
      window.setTimeout(() => void loadCandidateViolations({ silent: true }), 250);

      const warningPayload =
        payload?.persisted === true ? payload?.backend || payload?.response || null : null;
      const warningAction = canonicalStatus(warningPayload?.action);
      if (warningPayload && ["TOAST", "VIOLATION", "FINALWARNING"].includes(warningAction)) {
        const finalWarning =
          warningAction === "FINALWARNING" || warningPayload?.final_warning === true;
        const graceActive =
          warningAction === "GRACEPERIOD" || warningPayload?.grace_active === true;
        setProgressiveWarning({
          level: finalWarning
            ? "FINAL"
            : graceActive
              ? "GRACE"
              : toUpper(warningPayload?.warning_level || "STANDARD"),
          message: warningPayload?.message || "A proctoring violation was detected.",
          type:
            warningPayload?.violation?.type ||
            warningPayload?.violation?.violation_type ||
            warningPayload?.violation?.detail ||
            "Violation",
          count: Number(warningPayload?.violation_count || warningPayload?.violationcount || 0),
          limit: Number(warningPayload?.allowed_limit || warningPayload?.allowedlimit || 0),
        });
      }

      const persistedItems =
        payload?.persisted === true ? [payload?.backend, payload?.response].filter(Boolean) : [];
      const thresholdPayload = persistedItems.find((item) => {
        const action = canonicalStatus(item?.action);
        const status = canonicalStatus(
          pick(item?.status, item?.assessmentstatus, item?.assessment_status),
        );
        return (
          action === "THRESHOLDREACHED" ||
          action === "LOCK" ||
          status === "LOCKED" ||
          item?.thresholdreached === true ||
          item?.threshold_reached === true
        );
      });

      if (thresholdPayload && !isTemporaryInterview) {
        presentViolationRemoval(thresholdPayload);
      }
    });

    return () => {
      try {
        if (typeof unsubscribe === "function") unsubscribe();
        window.electronAPI.removeDetectionListener?.();
      } catch (error) {
        console.error("Failed to detach detection listener:", error);
      }
    };
  }, [
    hideBrowserImmediately,
    isTemporaryInterview,
    loadCandidateViolations,
    presentViolationRemoval,
    setIdentityBlockDetails,
    setIdentityBlocked,
    setProgressiveWarning,
  ]);

  return {
    candidateViolations,
    violationCount,
    violationLimit,
    violationsLoading,
    violationsError,
    loadCandidateViolations,
    presentViolationRemoval,
    confirmDisqualificationExit,
  };
}
