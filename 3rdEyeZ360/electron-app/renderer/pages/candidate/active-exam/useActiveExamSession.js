import { useCallback, useEffect, useRef } from "react";
import {
  enterCandidateAssessment,
  interruptCandidateAssessment,
  sendInterruptKeepalive,
} from "../../../services/api/candidateApi";
import { canonicalStatus, normalizeAssessment, normalizeExam } from "./activeExamUtils";
import { useActiveExamStatusPoll } from "./useActiveExamStatusPoll";

export function useActiveExamSession({
  examId,
  assessmentId,
  accessToken,
  waitingSessionId,
  clearWaitingSession,
  assessmentStatus,
  liveAssessmentStatus,
  isExamRunning,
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
  setProgressiveWarning,
  ensureTimerStarted,
  startAiMonitoring,
  cleanupExamShell,
  hideBrowserForPause,
  showBrowserForActiveState,
  presentViolationRemoval,
  finishExam,
  onReturnToDashboard,
}) {
  const {
    completedRef,
    entryGrantedRef,
    intentionalExitRef,
    sessionIdRef,
    thresholdExitRef,
    removalNoticeRef,
  } = refs;

  const entryRequestRef = useRef(null);

  const { heartbeatFailureRef } = useActiveExamStatusPoll({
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
  });

  const reportInterruption = useCallback(
    async (reason, source) => {
      if (
        !entryGrantedRef.current ||
        completedRef.current ||
        intentionalExitRef.current ||
        !assessmentId ||
        !accessToken
      ) {
        return;
      }
      intentionalExitRef.current = true;
      try {
        await interruptCandidateAssessment(assessmentId, {
          reason,
          source,
          sessionId: sessionIdRef.current,
        });
      } catch (error) {
        console.warn("Failed to report assessment interruption", error);
      } finally {
        entryGrantedRef.current = false;
        sessionIdRef.current = null;
      }
    },
    [accessToken, assessmentId, completedRef, entryGrantedRef, intentionalExitRef, sessionIdRef],
  );

  const obtainEntryPermission = useCallback(async () => {
    if (!isExamRunning || completedRef.current || intentionalExitRef.current) return false;
    if (entryGrantedRef.current && sessionIdRef.current) {
      await startAiMonitoring("ENTRY_ALREADY_GRANTED");
      return true;
    }
    if (!assessmentId || !accessToken) return false;
    if (entryRequestRef.current) return entryRequestRef.current;

    const currentStatus = canonicalStatus(assessmentStatus);
    const explicitlyApproved = ["LATEENTRYAPPROVED", "REENTRYAPPROVED"].includes(currentStatus);

    if (!sessionIdRef.current && !explicitlyApproved) {
      const message =
        "The waiting session was not registered. Late-entry permission is required.";
      setBrowserError(message);
      await cleanupExamShell();
      await onReturnToDashboard?.();
      return false;
    }

    const requestedSessionId =
      sessionIdRef.current ||
      globalThis.crypto?.randomUUID?.() ||
      `SES-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const fromWaitingRoom = Boolean(sessionIdRef.current && waitingSessionId);

    entryRequestRef.current = (async () => {
      try {
        const data = await enterCandidateAssessment(assessmentId, {
          sessionId: requestedSessionId,
          fromWaitingRoom,
        });
        const sessionId = data?.sessionid || data?.session_id;
        if (!sessionId || data?.waiting === true) {
          throw new Error("The server did not create an active assessment session.");
        }
        sessionIdRef.current = sessionId;
        entryGrantedRef.current = true;
        intentionalExitRef.current = false;
        heartbeatFailureRef.current = false;
        thresholdExitRef.current = false;
        removalNoticeRef.current = false;
        setProgressiveWarning(null);
        ensureTimerStarted();
        clearWaitingSession();

        if (data?.exam) setLiveExam(normalizeExam(data.exam));
        if (data?.assessment) {
          const enteredAssessment = normalizeAssessment(data.assessment);
          setLiveAssessment(enteredAssessment);
          if (!data?.exam && enteredAssessment?.sessiondeadlineat) {
            setLiveExam((previous) => ({
              ...(previous || {}),
              examid: examId,
              status: "RUNNING",
              examstatus: "RUNNING",
              durationminutes: enteredAssessment.durationminutes,
              timeextensionminutes: enteredAssessment.timeextensionminutes,
              sessiondeadlineat: enteredAssessment.sessiondeadlineat,
            }));
          }
        }
        setBrowserError("");
        await startAiMonitoring("ENTRY_GRANTED");
        return true;
      } catch (error) {
        entryGrantedRef.current = false;
        sessionIdRef.current = null;
        const message =
          error?.response?.data?.detail ||
          error?.message ||
          "Entry permission could not be verified.";
        setBrowserError(message);
        await cleanupExamShell();
        await onReturnToDashboard?.();
        return false;
      } finally {
        entryRequestRef.current = null;
      }
    })();

    return entryRequestRef.current;
  }, [
    accessToken,
    assessmentId,
    assessmentStatus,
    cleanupExamShell,
    clearWaitingSession,
    completedRef,
    ensureTimerStarted,
    entryGrantedRef,
    examId,
    heartbeatFailureRef,
    intentionalExitRef,
    isExamRunning,
    onReturnToDashboard,
    removalNoticeRef,
    sessionIdRef,
    setBrowserError,
    setLiveAssessment,
    setLiveExam,
    setProgressiveWarning,
    startAiMonitoring,
    thresholdExitRef,
    waitingSessionId,
  ]);

  useEffect(() => {
    if (!isExamRunning || !assessmentId || !accessToken) return;
    if (entryGrantedRef.current || entryRequestRef.current) return;
    void obtainEntryPermission();
  }, [accessToken, assessmentId, entryGrantedRef, isExamRunning, obtainEntryPermission]);

  useEffect(
    () => () => {
      if (
        completedRef.current ||
        intentionalExitRef.current ||
        !entryGrantedRef.current ||
        !assessmentId ||
        !accessToken
      ) {
        return;
      }
      if (String(assessmentId).startsWith("INTASM-IASN-")) return;
      sendInterruptKeepalive(
        assessmentId,
        {
          reason: "Assessment component closed unexpectedly",
          source: "COMPONENT_UNMOUNT",
          sessionId: sessionIdRef.current,
        },
        accessToken,
      );
      window.electronAPI?.stopCapture?.();
      window.electronAPI?.closeBrowser?.();
      window.electronAPI?.disableLockdown?.();
      window.electronAPI?.exitExamWindowMode?.();
      window.electronAPI?.setClosable?.(true);
    },
    [accessToken, assessmentId, completedRef, entryGrantedRef, intentionalExitRef, sessionIdRef],
  );

  return {
    obtainEntryPermission,
    reportInterruption,
  };
}
