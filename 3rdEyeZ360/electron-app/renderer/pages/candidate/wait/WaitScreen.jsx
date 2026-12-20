import React from "react";
import FloatingCameraPreview from "../../../components/candidate/FloatingCameraPreview";
import useAuthStore from "../../../store/authStore";
import useExamStore from "../../../store/examStore";
import useSocket from "../../../hooks/useSocket";
import ChatWindow from "../../../components/common/chat/ChatWindow";
import { THEMES, useTheme } from "../../../utils/theme";
import {
  APPROVED_ENTRY_STATUSES,
  PENDING_ENTRY_STATUSES,
  REJECTED_ENTRY_STATUSES,
  buildWaitHeroState,
  formatDateTime,
  pick,
  safeHost,
} from "./waitScreenUtils";
import {
  WaitAnimatedBackground,
  WaitBackButton,
  WaitHeroIcon,
  WaitInfoCard,
  WaitLogoutButton,
  WaitStatusCard,
  WaitThemeToggle,
} from "./WaitScreenPrimitives";
import { useWaitScreen } from "./useWaitScreen";
import "../../../styles/candidate/WaitScreen.css";

export default function WaitScreen({
  exam,
  assessment,
  onExamStart,
  onLogout,
  onComplete,
  onReturnToDashboard,
}) {
  const { theme, toggleTheme } = useTheme();
  const t = THEMES[theme] || THEMES.dark;
  const { accessToken, user } = useAuthStore();
  const socket = useSocket(accessToken);
  const waitingSessionId = useExamStore((state) => state.waitingSessionId);

  const state = useWaitScreen({
    exam,
    assessment,
    user,
    accessToken,
    socket,
    waitingSessionId,
    onExamStart,
    onComplete,
    onReturnToDashboard,
  });

  const mergedExamName = pick(
    state.liveAssessment?.name,
    state.liveExam?.name,
    assessment?.name,
    exam?.name,
    state.isInterview ? "Interview" : "Exam",
  );
  const mergedDate = pick(
    state.liveAssessment?.date,
    state.liveExam?.date,
    assessment?.date,
    exam?.date,
    "—",
  );
  const mergedStart = pick(
    state.liveAssessment?.starttime,
    state.liveExam?.starttime,
    assessment?.starttime,
    exam?.starttime,
    "—",
  );
  const mergedEnd = pick(
    state.liveAssessment?.endtime,
    state.liveExam?.endtime,
    assessment?.endtime,
    exam?.endtime,
    "—",
  );
  const mergedDuration =
    Number(
      pick(
        state.liveAssessment?.durationminutes,
        state.liveExam?.durationminutes,
        assessment?.durationminutes,
        exam?.durationminutes,
        0,
      ),
    ) || 0;

  const examRunning = state.currentExamStatus === "RUNNING";
  const approvedToEnter = APPROVED_ENTRY_STATUSES.has(state.currentAssessmentStatus);
  const pendingApproval = PENDING_ENTRY_STATUSES.has(state.currentAssessmentStatus);
  const rejectedRequest = REJECTED_ENTRY_STATUSES.has(state.currentAssessmentStatus);

  const heroState = buildWaitHeroState({
    approvedToEnter,
    examRunning,
    rejectedRequest,
    pendingApproval,
    isInterview: state.isInterview,
  });

  return (
    <div data-theme={theme} className="wait">
      <FloatingCameraPreview />
      <WaitAnimatedBackground />

      <header className="wait__header">
        <div className="wait__header-left">
          <div className="wait__header-titles">
            <span className="wait__header-title">
              {state.isInterview ? "Interview Waiting Window" : "Assessment Waiting Window"}
            </span>
            <span className="wait__header-subtitle">Live proctoring session</span>
          </div>
        </div>

        <div className="wait__header-right">
          {typeof onReturnToDashboard === "function" ? (
            <WaitBackButton
              onClick={state.returnToDashboardSafe}
              disabled={state.returning}
              loading={state.returning}
            />
          ) : null}
          <WaitThemeToggle theme={theme} onToggle={toggleTheme} />
          {onLogout ? <WaitLogoutButton onLogout={onLogout} /> : null}
        </div>
      </header>

      <div className="wait__scroll">
        <div className="wait__container">
          <div className={`wait__hero wait__hero--${heroState.tone}`}>
            <div className="wait__hero-bar" aria-hidden="true" />
            <div className="wait__hero-glow" aria-hidden="true" />
            <div className="wait__hero-body">
              <div className="wait__radar">
                <span className="wait__radar-ring wait__radar-ring--outer" aria-hidden="true" />
                <span className="wait__radar-ring wait__radar-ring--inner" aria-hidden="true" />
                <div className="wait__radar-core">
                  <WaitHeroIcon type={heroState.icon} />
                </div>
              </div>

              <div className="wait__hero-text">
                <h1 className="wait__hero-headline">{heroState.headline}</h1>
                <p className="wait__hero-sub">{heroState.sub}</p>
                {state.checking ? (
                  <div className="wait__checking">
                    <span className="wait__checking-spinner" aria-hidden="true" />
                    Checking live status
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="wait__section-card">
            <div className="wait__kicker">
              <span className="wait__kicker-line" />
              Session details
            </div>
            <h2 className="wait__exam-title">{mergedExamName}</h2>

            <div className="wait__meta-grid">
              <WaitInfoCard
                label={state.isInterview ? "Interview ID" : "Exam ID"}
                value={state.examId ?? "—"}
                mono
              />
              <WaitInfoCard
                label={state.isInterview ? "Assignment ID" : "Assessment ID"}
                value={state.assessmentId ?? "—"}
                mono
              />
              <WaitInfoCard label="Scheduled start" value={formatDateTime(mergedDate, mergedStart)} />
              <WaitInfoCard
                label={state.isInterview ? "Interview end time" : "Exam end time"}
                value={mergedEnd}
              />
              <WaitInfoCard
                label="Duration"
                value={
                  <span className="wait__duration">
                    {mergedDuration}
                    <span className="wait__duration-unit">min</span>
                  </span>
                }
              />
              <WaitInfoCard
                label="Browser readiness"
                value={
                  <span
                    className={`wait__readiness ${
                      state.allowedSites.length
                        ? "wait__readiness--ready"
                        : "wait__readiness--missing"
                    }`}
                  >
                    {state.allowedSites.length ? "Ready" : "Missing website config"}
                  </span>
                }
              />
              <WaitInfoCard label="Local time" value={state.now.toLocaleTimeString()} mono wide />
            </div>
          </div>

          <div className="wait__status-grid">
            <WaitStatusCard
              label={state.isInterview ? "Interview status" : "Assessment status"}
              status={state.currentAssessmentStatus}
            />
            <WaitStatusCard
              label={state.isInterview ? "Session status" : "Exam status"}
              status={state.currentExamStatus}
            />
            <WaitStatusCard label="Final status" status={state.currentFinalStatus} />
            <WaitStatusCard
              label="Basic device monitoring"
              status={state.monitoringReady ? "ACTIVE" : "PENDING"}
            />
          </div>

          <div className="wait__section-card wait__section-card--compact">
            <div className="wait__kicker">
              <span className="wait__kicker-line" />
              Allowed websites ({state.allowedSites.length})
            </div>

            {state.allowedSites.length ? (
              <div className="wait__sites-list">
                {state.allowedSites.map((site, index) => (
                  <span key={`${site}-${index}`} title={site} className="wait__site-chip">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="2" y1="12" x2="22" y2="12" />
                      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                    </svg>
                    {safeHost(site)}
                  </span>
                ))}
              </div>
            ) : (
              <div className="wait__sites-empty">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="wait__icon-shrink">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>No allowed websites are currently available in the payload.</span>
              </div>
            )}
          </div>

          {state.actionMsg ? (
            <div className="wait__notices">
              <div className="wait__action-msg">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="wait__action-icon">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                <span>{state.actionMsg}</span>
              </div>

              {typeof onReturnToDashboard === "function" && rejectedRequest ? (
                <button
                  type="button"
                  onClick={state.returnToDashboardSafe}
                  disabled={state.returning}
                  className="wait__return-btn"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                  </svg>
                  {state.returning ? "Returning..." : "Back to Dashboard"}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {state.examId && state.candidateId ? (
        <ChatWindow
          examId={state.examId}
          assessmentId={state.assessmentId}
          candidateId={state.candidateId}
          currentUser={user}
          conversationType="PRIVATE"
          embedded={false}
          theme={t}
        />
      ) : null}
    </div>
  );
}
