import React, { useState } from "react";
import { THEMES, useTheme } from "../../../utils/theme";
import { useInterviewMonitor } from "./useInterviewMonitor";
import { InterviewAlertsPanel } from "../alerts/InterviewAlertsPanel";
import { LiveMonitorStage } from "./LiveMonitorVideo";
import { MonitorRightPanel } from "./MonitorRightPanel";
import { StandaloneAlertsFallback } from "./StandaloneAlertsFallback";
import { useLiveMonitorControls } from "./useLiveMonitorControls";
import "../../../styles/interview/InterviewLiveMonitor.css";

export { useInterviewMonitor, InterviewAlertsPanel };

function useSyncedTheme(themeProp) {
  const { theme } = useTheme();
  const key = themeProp === "light" || themeProp === "dark" ? themeProp : theme;
  return THEMES[key] || THEMES.dark;
}

export default function InterviewLiveMonitor({
  assignmentId,
  theme,
  compactMode = false,
  monitor: externalMonitor = null,
  hideInlineAlerts = false,
  onOpenAlerts,
}) {
  const t = useSyncedTheme(theme);
  const internalMonitor = useInterviewMonitor(externalMonitor ? null : assignmentId);
  const mon = externalMonitor || internalMonitor;
  const ctrl = useLiveMonitorControls({ mon });

  const [confirmTerminateOpen, setConfirmTerminateOpen] = useState(false);

  const handleTerminateConfirm = async () => {
    await mon.decide("TERMINATE");
    setConfirmTerminateOpen(false);
  };

  return (
    <div className="iv-mon">
      {mon.pending ? (
        <div className="iv-mon__threshold-banner">
          <div className="iv-mon__threshold-title">
            VIOLATION THRESHOLD REACHED — INTERVIEWER DECISION REQUIRED
          </div>
          <p className="iv-mon__threshold-desc">
            {mon.vcount} of {mon.threshold || "—"} active violations. Candidate monitoring remains
            active.
          </p>
          <div className="iv-mon__threshold-actions">
            <button
              type="button"
              onClick={() => mon.decide("CONTINUE")}
              disabled={Boolean(mon.busy)}
              className="iv-mon__continue-btn"
            >
              Continue Interview
            </button>
            <button
              type="button"
              onClick={() => setConfirmTerminateOpen(true)}
              disabled={Boolean(mon.busy)}
              className="iv-mon__terminate-btn"
            >
              Terminate Interview
            </button>
          </div>
        </div>
      ) : null}

      {mon.error ? (
        <div className="iv-mon__error" role="alert">
          {mon.error}
        </div>
      ) : null}

      <div className={`iv-mon__grid ${compactMode ? "iv-mon__grid--compact" : ""}`}>
        <LiveMonitorStage
          assignmentId={assignmentId}
          candidateEmail={mon.candidate.email || mon.candidate.user_email || mon.candidateId}
          nativeLive={ctrl.nativeLive}
          showNativeCall={ctrl.showNativeCall}
          isPaused={ctrl.isPaused}
          isCompleted={ctrl.isCompleted}
          live={ctrl.live}
        />

        <MonitorRightPanel
          t={t}
          chatOpen={ctrl.chatOpen}
          onOpenChat={ctrl.openChat}
          onCloseChat={ctrl.closeChat}
          chatReady={ctrl.chatReady}
          unreadChatCount={ctrl.unreadChatCount}
          examId={mon.examId}
          assessmentId={mon.assessmentId}
          candidateId={mon.candidateId}
          candidateName={mon.candidateName}
          examStatus={ctrl.examStatus}
          isRunning={ctrl.isRunning}
          isPaused={ctrl.isPaused}
          isLowTime={ctrl.isLowTime}
          sessionTimerText={ctrl.sessionTimerText}
          sessionRemainingMs={ctrl.sessionRemainingMs}
          baseDurationMinutes={ctrl.baseDurationMinutes}
          extensionMinutes={ctrl.extensionMinutes}
          setData={mon.setData}
          setError={mon.setError}
          wcount={mon.wcount}
          vcount={mon.vcount}
          threshold={mon.threshold}
          violations={mon.violations}
          warnings={mon.warnings}
          onOpenAlerts={onOpenAlerts}
        />
      </div>

      <StandaloneAlertsFallback
        hideInlineAlerts={hideInlineAlerts}
        violations={mon.violations}
        images={mon.images}
        loadingImages={mon.loadingImages}
        busy={mon.busy}
        review={mon.review}
        rejectModalViolation={mon.rejectModalViolation}
        setRejectModalViolation={mon.setRejectModalViolation}
        rejectReason={mon.rejectReason}
        setRejectReason={mon.setRejectReason}
        confirmTerminateOpen={confirmTerminateOpen}
        setConfirmTerminateOpen={setConfirmTerminateOpen}
        onConfirmTerminate={handleTerminateConfirm}
      />
    </div>
  );
}
