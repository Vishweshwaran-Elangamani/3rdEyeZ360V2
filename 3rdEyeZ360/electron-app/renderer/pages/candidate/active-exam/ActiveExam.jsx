import React from "react";
import FloatingCameraPreview from "../../../components/candidate/FloatingCameraPreview";
import useAuthStore from "../../../store/authStore";
import useExamStore from "../../../store/examStore";
import useSocket from "../../../hooks/useSocket";
import { useTheme } from "../../../utils/theme";
import ExamSidebar from "./ExamSidebar";
import ExamOverlays from "./ExamOverlays";
import { ActiveExamHeader, ActiveExamTabBar } from "./ActiveExamHeader";
import { ActiveExamStage } from "./ActiveExamStage";
import { useActiveExamController } from "./useActiveExamController";
import "../../../styles/candidate/ActiveExam.css";

export default function ActiveExam({
  exam,
  assessment,
  precheckArtifacts = null,
  onComplete,
  onLogout,
  onReturnToDashboard,
}) {
  const { theme, toggleTheme } = useTheme();
  const { accessToken, user } = useAuthStore();
  const waitingSessionId = useExamStore((state) => state.waitingSessionId);
  const clearWaitingSession = useExamStore((state) => state.clearWaitingSession);
  const socket = useSocket(accessToken);

  const ctrl = useActiveExamController({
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
  });

  return (
    <div data-theme={theme} className="active-exam">
      {!ctrl.isInterviewSession ? <FloatingCameraPreview nativeOverlay /> : null}

      <ActiveExamHeader
        examName={ctrl.examName}
        assessmentStatus={ctrl.assessmentStatus}
        examStatus={ctrl.examStatus}
        violationCount={ctrl.violationCount}
        violationLimit={ctrl.violationLimit}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenViolations={ctrl.openViolationsPanel}
        hasLogout={Boolean(onLogout)}
        onLogout={ctrl.handleLogout}
      />

      <ActiveExamTabBar
        allowedSites={ctrl.allowedSites}
        activeTab={ctrl.activeTab}
        isPaused={ctrl.isPaused}
        onSelectTab={ctrl.setActiveTab}
      />

      <div className="active-exam__body">
        <ActiveExamStage
          browserAreaRef={ctrl.browserAreaRef}
          nativeLive={ctrl.nativeLive}
          nativeAssignmentId={ctrl.nativeAssignmentId}
          isPaused={ctrl.isPaused}
          isTemporaryInterview={ctrl.isTemporaryInterview}
          identityBlocked={ctrl.identityBlocked}
          identityBlockDetails={ctrl.identityBlockDetails}
          browserError={ctrl.browserError}
          allowedSitesCount={ctrl.allowedSites.length}
        />

        <ExamSidebar
          theme={theme}
          isPaused={ctrl.isPaused}
          remainingMs={ctrl.remainingMs}
          totalMs={ctrl.totalMs}
          allowedSitesOpen={ctrl.allowedSitesOpen}
          setAllowedSitesOpen={ctrl.setAllowedSitesOpen}
          isTemporaryInterview={ctrl.isTemporaryInterview}
          allowedSites={ctrl.allowedSites}
          activeTab={ctrl.activeTab}
          setActiveTab={ctrl.setActiveTab}
          merged={ctrl.merged}
          examId={ctrl.examId}
          assessmentId={ctrl.assessmentId}
          candidateId={ctrl.candidateId}
          user={user}
        />
      </div>

      <ExamOverlays
        progressiveWarning={ctrl.progressiveWarning}
        confirmDisqualificationExit={ctrl.confirmDisqualificationExit}
        violationsOpen={ctrl.violationsOpen}
        closeViolationsPanel={ctrl.closeViolationsPanel}
        violationCount={ctrl.violationCount}
        violationLimit={ctrl.violationLimit}
        violationsLoading={ctrl.violationsLoading}
        violationsError={ctrl.violationsError}
        candidateViolations={ctrl.candidateViolations}
        fiveMinuteAlertOpen={ctrl.fiveMinuteAlertOpen}
        setFiveMinuteAlertOpen={ctrl.setFiveMinuteAlertOpen}
        onReturnToDashboard={onReturnToDashboard}
        assessmentStatus={ctrl.assessmentStatus}
        returnToDashboardSafe={ctrl.returnToDashboardSafe}
        returning={ctrl.returning}
      />
    </div>
  );
}
