import { useCallback, useEffect, useRef } from "react";
import {
  fetchExamById,
  fetchRawAssessmentById,
  sendCandidateHeartbeat,
} from "../../../services/api/candidateApi";
import {
  TERMINAL_ASSESSMENT_STATUSES,
  TERMINAL_EXAM_STATUSES,
  canonicalStatus,
  getAssessmentStatus,
  getExamStatus,
  getFinalStatus,
  normalizeAssessment,
  normalizeExam,
} from "./activeExamUtils";

export function useActiveExamStatusPoll({
  examId,
  assessmentId,
  accessToken,
  liveAssessmentStatus,
  nativeLive,
  violationCount,
  violationLimit,
  refs,
  browserOpenedRef,
  browserVisibleRef,
  setLiveExam,
  setLiveAssessment,
  setPauseLocked,
  setBrowserError,
  cleanupExamShell,
  hideBrowserForPause,
  showBrowserForActiveState,
  presentViolationRemoval,
  finishExam,
  onReturnToDashboard,
}) {
  const { completedRef, entryGrantedRef, sessionIdRef, thresholdExitRef } = refs;
  const heartbeatFailureRef = useRef(false);

  useEffect(() => {
    if (!entryGrantedRef.current || !sessionIdRef.current || !assessmentId || !accessToken) {
      return undefined;
    }
    let cancelled = false;
    let sessionInvalidated = false;

    const sendHeartbeat = async () => {
      if (sessionInvalidated || cancelled || !entryGrantedRef.current || !sessionIdRef.current) {
        return;
      }
      try {
        await sendCandidateHeartbeat(assessmentId, sessionIdRef.current);
      } catch (error) {
        if (cancelled) return;
        const statusCode = error?.response?.status;
        if (statusCode === 409 && String(assessmentId).startsWith("INTASM-IASN-")) {
          sessionInvalidated = true;
          heartbeatFailureRef.current = true;
          entryGrantedRef.current = false;
          sessionIdRef.current = null;
          await cleanupExamShell();
          await onReturnToDashboard?.();
          return;
        }
        if (statusCode === 409 && !heartbeatFailureRef.current) {
          heartbeatFailureRef.current = true;
          const errDetail = String(error?.response?.data?.detail || "");
          const isLocked =
            canonicalStatus(error?.response?.data?.status) === "LOCKED" ||
            error?.response?.data?.threshold_reached === true ||
            errDetail.toLowerCase().includes("threshold");
          if (isLocked) {
            presentViolationRemoval({
              ...(error?.response?.data || {}),
              violation_count: violationCount,
              allowed_limit: violationLimit,
              threshold_reached: true,
              status: "LOCKED",
            });
          } else {
            entryGrantedRef.current = false;
            sessionIdRef.current = null;
            await cleanupExamShell();
            await onReturnToDashboard?.();
          }
          return;
        }
        if ([401, 403].includes(statusCode) && !heartbeatFailureRef.current) {
          heartbeatFailureRef.current = true;
          entryGrantedRef.current = false;
          sessionIdRef.current = null;
          await cleanupExamShell();
          await onReturnToDashboard?.();
        }
      }
    };

    void sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    accessToken,
    assessmentId,
    cleanupExamShell,
    entryGrantedRef,
    liveAssessmentStatus,
    onReturnToDashboard,
    presentViolationRemoval,
    sessionIdRef,
    violationCount,
    violationLimit,
  ]);

  const checkLiveStatus = useCallback(async () => {
    if (completedRef.current || !examId || !assessmentId || !accessToken) return;
    try {
      const [examRaw, assessmentRaw] = await Promise.all([
        fetchExamById(examId),
        fetchRawAssessmentById(assessmentId),
      ]);
      const latestExam = normalizeExam(examRaw);
      const latestAssessment = normalizeAssessment(assessmentRaw);
      if (latestExam) setLiveExam(latestExam);
      if (latestAssessment) {
        setLiveAssessment(latestAssessment);
        if (latestAssessment.sessiondeadlineat) {
          setLiveExam((previous) => ({
            ...(previous || {}),
            sessiondeadlineat: latestAssessment.sessiondeadlineat,
            timeextensionminutes: latestAssessment.timeextensionminutes,
            durationminutes: latestAssessment.durationminutes,
          }));
        }
      }

      const examStatusValue = getExamStatus(latestExam);
      const assessmentStatusValue = getAssessmentStatus(latestAssessment);
      const finalStatus = getFinalStatus(latestAssessment);

      if (assessmentStatusValue === "LOCKED" || finalStatus === "LOCKED") {
        presentViolationRemoval(latestAssessment || {});
        return;
      }
      const shouldEnd =
        TERMINAL_EXAM_STATUSES.has(examStatusValue) ||
        TERMINAL_ASSESSMENT_STATUSES.has(assessmentStatusValue) ||
        (finalStatus && TERMINAL_ASSESSMENT_STATUSES.has(finalStatus));
      if (shouldEnd) {
        await finishExam();
        return;
      }
      if (examStatusValue !== "RUNNING" && !entryGrantedRef.current) {
        setBrowserError("");
        return;
      }
      if (assessmentStatusValue === "PAUSED" || examStatusValue === "PAUSED") {
        setPauseLocked(true);
        setBrowserError("");
        await hideBrowserForPause();
        return;
      }
      if (assessmentStatusValue === "ACTIVE") {
        setPauseLocked(false);
        if (!nativeLive && browserOpenedRef.current && !browserVisibleRef.current) {
          await showBrowserForActiveState();
        }
      }
    } catch (error) {
      console.warn("ActiveExam status check failed:", error);
    }
  }, [
    accessToken,
    assessmentId,
    browserOpenedRef,
    browserVisibleRef,
    completedRef,
    entryGrantedRef,
    examId,
    finishExam,
    hideBrowserForPause,
    nativeLive,
    presentViolationRemoval,
    setBrowserError,
    setLiveAssessment,
    setLiveExam,
    setPauseLocked,
    showBrowserForActiveState,
  ]);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      if (cancelled || completedRef.current || thresholdExitRef.current) return;
      await checkLiveStatus();
    };
    void poll();
    const timer = window.setInterval(poll, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [checkLiveStatus, completedRef, thresholdExitRef]);

  return { heartbeatFailureRef };
}
