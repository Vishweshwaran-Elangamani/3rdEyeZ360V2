import { useCallback, useEffect, useRef } from "react";
import { useActiveExamState } from "./useActiveExamState";
import { useActiveExamBrowser } from "./useActiveExamBrowser";
import { useActiveExamMonitoring } from "./useActiveExamMonitoring";
import { useActiveExamViolations } from "./useActiveExamViolations";
import { useActiveExamTimer } from "./useActiveExamTimer";
import { useActiveExamSession } from "./useActiveExamSession";
import { useActiveExamSockets } from "./useActiveExamSockets";

export function useActiveExamController({
  exam,
  assessment,
  precheckArtifacts,
  user,
  accessToken,
  waitingSessionId,
  clearWaitingSession,
  socket,
  onComplete,
  onLogout,
  onReturnToDashboard,
}) {
  const st = useActiveExamState({ exam, assessment, user, waitingSessionId });
  const {
    sharedRefs,
    markExamCompleted,
    beginReturning,
    endReturning,
    setLiveExam,
    setLiveAssessment,
    setPauseLocked,
    setViolationsOpen,
    setProgressiveWarning,
    setIdentityBlocked,
    setIdentityBlockDetails,
  } = st;

  const browser = useActiveExamBrowser({
    allowedSites: st.allowedSites,
    activeUrl: st.activeUrl,
    nativeLive: st.nativeLive,
    isExamRunning: st.isExamRunning,
    isPaused: st.isPaused,
    identityBlocked: st.identityBlocked,
    violationsOpen: st.violationsOpen,
    isRemovalActive: st.progressiveWarning?.level === "REMOVAL",
    refs: sharedRefs,
  });

  const {
    browserOpenedRef,
    browserVisibleRef,
    setBrowserError,
    safeElectron,
    cleanupExamShell,
    showBrowserForActiveState,
    hideBrowserForPause,
    hideBrowserImmediately,
    openSecuredBrowser,
  } = browser;

  const { startAiMonitoring } = useActiveExamMonitoring({
    socket,
    examId: st.examId,
    assessmentId: st.assessmentId,
    candidateId: st.candidateId,
    accessToken,
    precheckArtifacts,
    isExamRunning: st.isExamRunning,
    nativeLive: st.nativeLive,
    refs: sharedRefs,
  });

  const violations = useActiveExamViolations({
    assessmentId: st.assessmentId,
    accessToken,
    isTemporaryInterview: st.isTemporaryInterview,
    refs: sharedRefs,
    progressiveWarning: st.progressiveWarning,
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
  });

  const { loadCandidateViolations, presentViolationRemoval } = violations;

  const clearTimerRef = useRef(() => {});
  const finishExam = useCallback(async () => {
    if (!markExamCompleted()) return;
    clearTimerRef.current();
    await cleanupExamShell();
    onComplete?.();
  }, [cleanupExamShell, markExamCompleted, onComplete]);

  const timer = useActiveExamTimer({
    examId: st.examId,
    assessmentId: st.assessmentId,
    accessToken,
    merged: st.merged,
    normalizedExam: st.normalizedExam,
    liveExam: st.liveExam,
    liveAssessment: st.liveAssessment,
    isExamRunning: st.isExamRunning,
    isPaused: st.isPaused,
    isTemporaryInterview: st.isTemporaryInterview,
    completedRef: sharedRefs.completedRef,
    finishExam,
  });

  const { ensureTimerStarted, clearPersistedTimer } = timer;

  useEffect(() => {
    clearTimerRef.current = clearPersistedTimer;
  }, [clearPersistedTimer]);

  const { obtainEntryPermission, reportInterruption } = useActiveExamSession({
    examId: st.examId,
    assessmentId: st.assessmentId,
    accessToken,
    waitingSessionId,
    clearWaitingSession,
    assessmentStatus: st.assessmentStatus,
    liveAssessmentStatus: st.liveAssessment?.status,
    isExamRunning: st.isExamRunning,
    nativeLive: st.nativeLive,
    violationCount: violations.violationCount,
    violationLimit: violations.violationLimit,
    refs: sharedRefs,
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
  });

  useEffect(() => {
    void openSecuredBrowser(obtainEntryPermission);
  }, [openSecuredBrowser, obtainEntryPermission]);

  useActiveExamSockets({
    socket,
    examId: st.examId,
    assessmentId: st.assessmentId,
    candidateId: st.candidateId,
    browserOpenedRef,
    browserVisibleRef,
    setLiveExam,
    setLiveAssessment,
    setPauseLocked,
    setBrowserError,
    finishExam,
    hideBrowserForPause,
    showBrowserForActiveState,
    presentViolationRemoval,
    loadCandidateViolations,
  });

  const openViolationsPanel = useCallback(async () => {
    if (browserOpenedRef.current && window.electronAPI) {
      await hideBrowserForPause();
    }
    setViolationsOpen(true);
    void loadCandidateViolations();
  }, [browserOpenedRef, hideBrowserForPause, loadCandidateViolations, setViolationsOpen]);

  const { isPaused, isExamRunning, returning } = st;

  const closeViolationsPanel = useCallback(() => {
    setViolationsOpen(false);
    window.setTimeout(async () => {
      if (
        !browserOpenedRef.current ||
        sharedRefs.completedRef.current ||
        isPaused ||
        !isExamRunning ||
        !window.electronAPI
      ) {
        return;
      }
      const shown = await showBrowserForActiveState(true);
      if (shown) {
        await safeElectron(
          () => window.electronAPI.focusBrowser(),
          "Failed to focus secured browser.",
          { silent: true },
        );
      }
    }, 80);
  }, [
    browserOpenedRef,
    isExamRunning,
    isPaused,
    safeElectron,
    setViolationsOpen,
    sharedRefs,
    showBrowserForActiveState,
  ]);

  const returnToDashboardSafe = useCallback(async () => {
    if (returning || !beginReturning()) return;
    try {
      await reportInterruption(
        "Candidate returned to dashboard during the active assessment",
        "RETURN_TO_DASHBOARD",
      );
      await cleanupExamShell();
      await onReturnToDashboard?.();
    } finally {
      endReturning();
    }
  }, [beginReturning, cleanupExamShell, endReturning, onReturnToDashboard, reportInterruption, returning]);

  const handleLogout = useCallback(async () => {
    await reportInterruption("Candidate logged out during the active assessment", "LOGOUT");
    await cleanupExamShell();
    await onLogout?.();
  }, [cleanupExamShell, onLogout, reportInterruption]);

  return {
    examId: st.examId,
    assessmentId: st.assessmentId,
    candidateId: st.candidateId,
    examName: st.examName,
    merged: st.merged,
    allowedSites: st.allowedSites,
    activeTab: st.activeTab,
    setActiveTab: st.setActiveTab,
    assessmentStatus: st.assessmentStatus,
    examStatus: st.examStatus,
    isPaused: st.isPaused,
    isTemporaryInterview: st.isTemporaryInterview,
    isInterviewSession: st.isInterviewSession,
    nativeLive: st.nativeLive,
    nativeAssignmentId: st.nativeAssignmentId,
    allowedSitesOpen: st.allowedSitesOpen,
    setAllowedSitesOpen: st.setAllowedSitesOpen,
    violationsOpen: st.violationsOpen,
    openViolationsPanel,
    closeViolationsPanel,
    returning: st.returning,
    returnToDashboardSafe,
    handleLogout,
    browserAreaRef: browser.browserAreaRef,
    browserError: browser.browserError,
    remainingMs: timer.remainingMs,
    totalMs: timer.totalMs,
    fiveMinuteAlertOpen: timer.fiveMinuteAlertOpen,
    setFiveMinuteAlertOpen: timer.setFiveMinuteAlertOpen,
    progressiveWarning: st.progressiveWarning,
    identityBlocked: st.identityBlocked,
    identityBlockDetails: st.identityBlockDetails,
    candidateViolations: violations.candidateViolations,
    violationCount: violations.violationCount,
    violationLimit: violations.violationLimit,
    violationsLoading: violations.violationsLoading,
    violationsError: violations.violationsError,
    confirmDisqualificationExit: violations.confirmDisqualificationExit,
  };
}
