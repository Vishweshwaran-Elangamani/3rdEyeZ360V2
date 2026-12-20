import React, { useMemo } from "react";
import useAuthStore from "../../../store/authStore";
import useSocket from "../../../hooks/useSocket";
import ChatWindow from "../../common/chat/ChatWindow";
import { THEMES, useTheme } from "../../../utils/theme";
import { buildInterviewWaitHero, safeHost } from "./interviewWaitUtils";
import {
  InterviewWaitBackButton,
  InterviewWaitBackground,
  InterviewWaitHeroIcon,
  InterviewWaitInfoCard,
  InterviewWaitLogoutButton,
  InterviewWaitStatusCard,
  InterviewWaitThemeToggle,
} from "./InterviewWaitPrimitives";
import { useInterviewWaitScreen } from "./useInterviewWaitScreen";
import "../../../styles/interview/InterviewWaitScreen.css";

export default function InterviewWaitScreen({
  assignment,
  exam,
  assessment,
  accessToken,
  onApproved,
  onReturnToDashboard,
  onLogout,
}) {
  const { theme, toggleTheme } = useTheme();
  const t = THEMES[theme] || THEMES.dark;
  const { user } = useAuthStore();
  const socket = useSocket(accessToken);

  const state = useInterviewWaitScreen({
    assignment,
    exam,
    assessment,
    user,
    accessToken,
    socket,
    onApproved,
    onReturnToDashboard,
  });

  const interviewName = exam?.name || assignment?.interview?.name || "Interview";
  const interviewMode = String(
    exam?.interview_mode || assignment?.interview?.interview_mode || "EXTERNAL",
  ).toUpperCase();
  const isNativeLive = interviewMode === "NATIVE_LIVE";

  const allowedSites = useMemo(() => {
    const list =
      exam?.allowedwebsites ||
      exam?.allowed_websites ||
      assignment?.interview?.allowed_websites ||
      [];
    return Array.isArray(list) ? list.filter(Boolean) : [];
  }, [exam, assignment]);

  const durationMinutes =
    Number(
      exam?.durationminutes ||
        exam?.duration_minutes ||
        assignment?.duration_minutes ||
        assignment?.interview?.duration_minutes ||
        0,
    ) || 60;

  const scheduledText = assignment?.scheduled_start_at
    ? new Date(assignment.scheduled_start_at).toLocaleString()
    : "Scheduled by interviewer";

  const hero = buildInterviewWaitHero({
    interviewStatus: state.interviewStatus,
    admissionStatus: state.admissionStatus,
  });

  const isWorkspaceReady = isNativeLive || allowedSites.length > 0;

  return (
    <div data-theme={theme} className="iv-wait">
      <InterviewWaitBackground />

      <header className="iv-wait__header">
        <div className="iv-wait__header-left">
          <div className="iv-wait__header-titles">
            <span className="iv-wait__header-title">Interview Waiting Window</span>
            <span className="iv-wait__header-subtitle">Live proctoring session</span>
          </div>
        </div>

        <div className="iv-wait__header-right">
          {typeof onReturnToDashboard === "function" ? (
            <InterviewWaitBackButton
              onClick={state.handleReturnSafe}
              disabled={state.returning}
              loading={state.returning}
            />
          ) : null}
          <InterviewWaitThemeToggle theme={theme} onToggle={toggleTheme} />
          {onLogout ? <InterviewWaitLogoutButton onLogout={onLogout} /> : null}
        </div>
      </header>

      <div className="iv-wait__scroll">
        <div className="iv-wait__container">
          <div className={`iv-wait__hero iv-wait__hero--${hero.tone}`}>
            <div className="iv-wait__hero-bar" aria-hidden="true" />
            <div className="iv-wait__hero-glow" aria-hidden="true" />
            <div className="iv-wait__hero-body">
              <div className="iv-wait__radar">
                <span className="iv-wait__radar-ring iv-wait__radar-ring--outer" aria-hidden="true" />
                <span className="iv-wait__radar-ring iv-wait__radar-ring--inner" aria-hidden="true" />
                <div className="iv-wait__radar-core">
                  <InterviewWaitHeroIcon type={hero.icon} />
                </div>
              </div>

              <div className="iv-wait__hero-copy">
                <h1 className="iv-wait__hero-headline">{hero.headline}</h1>
                <p className="iv-wait__hero-sub">{hero.sub}</p>
                {state.checking ? (
                  <div className="iv-wait__checking">
                    <span className="iv-wait__checking-spinner" aria-hidden="true" />
                    Checking live admission status
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="iv-wait__section-card">
            <div className="iv-wait__kicker">
              <span className="iv-wait__kicker-line" />
              Session details
            </div>
            <h2 className="iv-wait__title">{interviewName}</h2>

            <div className="iv-wait__meta-grid">
              <InterviewWaitInfoCard
                label="Interview ID"
                value={assignment?.interview_id || state.examId || "—"}
                mono
              />
              <InterviewWaitInfoCard
                label="Assignment ID"
                value={state.assignmentId || "—"}
                mono
              />
              <InterviewWaitInfoCard label="Scheduled start" value={scheduledText} />
              <InterviewWaitInfoCard
                label="Session ID"
                value={assignment?.selected_session_id || "—"}
                mono
              />
              <InterviewWaitInfoCard
                label="Duration"
                value={
                  <span className="iv-wait__display-num">
                    {durationMinutes}
                    <span className="iv-wait__unit">min</span>
                  </span>
                }
              />
              <InterviewWaitInfoCard
                label="Workspace readiness"
                value={
                  <span
                    className={`iv-wait__readiness ${
                      isWorkspaceReady ? "iv-wait__readiness--ok" : "iv-wait__readiness--warn"
                    }`}
                  >
                    {isNativeLive
                      ? "Native Live Ready"
                      : allowedSites.length
                        ? "Ready"
                        : "Missing website config"}
                  </span>
                }
              />
              <InterviewWaitInfoCard
                label="Local time"
                value={state.now.toLocaleTimeString()}
                mono
                wide
              />
            </div>
          </div>

          <div className="iv-wait__status-grid">
            <InterviewWaitStatusCard label="Admission status" status={state.admissionStatus} />
            <InterviewWaitStatusCard label="Interview status" status={state.interviewStatus} />
            <InterviewWaitInfoCard
              label="Re-entry requests"
              value={
                <span className="iv-wait__display-num">
                  {state.requestCount}
                  <span className="iv-wait__sub-count">
                    ({state.successfulReentries} approved)
                  </span>
                </span>
              }
            />
            <InterviewWaitStatusCard
              label="Basic device monitoring"
              status={state.monitoringReady ? "ACTIVE" : "PENDING"}
            />
          </div>

          <div className="iv-wait__section-card iv-wait__section-card--compact">
            <div className="iv-wait__kicker">
              <span className="iv-wait__kicker-line" />
              {isNativeLive
                ? "Interview workspace mode"
                : `Allowed websites (${allowedSites.length})`}
            </div>

            {isNativeLive ? (
              <div className="iv-wait__native-pill">
                <span className="iv-wait__native-dot" aria-hidden="true" />
                3rdEyeZ360 Native Live Interview — no external browser required
              </div>
            ) : allowedSites.length ? (
              <div className="iv-wait__sites-list">
                {allowedSites.map((site, index) => (
                  <span key={`${site}-${index}`} title={site} className="iv-wait__site-chip">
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
              <div className="iv-wait__sites-empty">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="iv-wait__icon-shrink">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>No allowed websites are configured for this interview.</span>
              </div>
            )}
          </div>

          {state.actionMsg || state.errorMsg ? (
            <div className="iv-wait__banners">
              {state.actionMsg ? (
                <div className="iv-wait__action-banner">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="iv-wait__action-icon">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                  <span>{state.actionMsg}</span>
                </div>
              ) : null}

              {state.errorMsg ? (
                <div className="iv-wait__error-banner" role="alert">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="iv-wait__icon-shrink">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{state.errorMsg}</span>
                </div>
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
