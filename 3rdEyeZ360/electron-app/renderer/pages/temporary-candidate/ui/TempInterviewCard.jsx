import React, { useRef, useState } from "react";
import { getAssignmentMeta } from "./tempAssignmentMeta";
import "../../../styles/temporary-candidate/TempDashboardUI.css";

export function InterviewCard({
  assignment,
  index,
  onOpenSetup,
  onEnterInterview,
  candidateFallbackName,
}) {
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const cardRef = useRef(null);

  const meta = getAssignmentMeta(assignment);
  const done = assignment.profile_setup_status === "COMPLETED";
  const statusUpper = String(assignment.interview_status || "").toUpperCase();
  const isCompleted = statusUpper === "COMPLETED";
  const isTerminated = statusUpper === "TERMINATED";
  const interviewMode = String(assignment.interview?.interview_mode || "EXTERNAL").toUpperCase();
  const durationMinutes =
    Number(assignment.duration_minutes) || Number(assignment.interview?.duration_minutes) || 0;
  const availableCount = Array.isArray(assignment.sessions) ? assignment.sessions.length : 0;
  const displayName = assignment.candidate?.name || candidateFallbackName || "C";

  const handleMouseMove = (event) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMouse({
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    });
  };

  return (
    <article
      ref={cardRef}
      onMouseLeave={() => setMouse({ x: 0.5, y: 0.5 })}
      onMouseMove={handleMouseMove}
      className={`tc-card tc-card--${meta.tone} ${meta.canEnter ? "tc-card--enterable" : ""}`}
      style={{
        "--card-delay": `${index * 0.05}s`,
        "--mouse-x": `${mouse.x * 100}%`,
        "--mouse-y": `${mouse.y * 100}%`,
      }}
    >
      <div className="tc-card__spotlight" aria-hidden="true" />
      <div className="tc-card__accent-bar" aria-hidden="true" />

      <div className="tc-card__head">
        <div className="tc-card__identity">
          {assignment.profile_picture_url ? (
            <img src={assignment.profile_picture_url} alt="Profile" className="tc-card__photo" />
          ) : (
            <div className="avatar-gradient tc-card__avatar">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="tc-card__title-wrap">
            <h2 className="tc-card__title">{assignment.interview?.name || "Interview"}</h2>
            <div className="tc-card__meta">
              <span className="tc-card__mode">
                {interviewMode === "NATIVE_LIVE" ? "Native Live Workspace" : "External Proctored"}
              </span>
              {assignment.project_name ? (
                <>
                  <span className="tc-card__sep">·</span>
                  <span className="tc-card__project">{assignment.project_name}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div className="tc-card__status-badge">
          {meta.isLive ? <span className="tc-card__live-dot" aria-hidden="true" /> : null}
          {meta.label}
        </div>
      </div>

      <div
        className={`tc-card__desc ${
          assignment.interview?.description ? "" : "tc-card__desc--fallback"
        }`}
      >
        {assignment.interview?.description ||
          (done
            ? "Profile setup completed. Join your interview room when the session starts."
            : "Complete your profile photo verification and choose an available session slot.")}
      </div>

      <div className="tc-card__metrics">
        <div className="tc-card__metric-box">
          <div className="tc-card__metric-label">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            Profile
          </div>
          <div className={`tc-card__profile-state ${done ? "tc-card__profile-state--done" : ""}`}>
            {done ? "Completed" : "Pending Setup"}
          </div>
        </div>

        <div className="tc-card__metric-box">
          <div className="tc-card__metric-label">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {done ? "Scheduled" : "Sessions"}
          </div>
          <div
            className="tc-card__schedule-val"
            title={
              done && assignment.scheduled_start_at
                ? new Date(assignment.scheduled_start_at).toLocaleString()
                : undefined
            }
          >
            {done
              ? assignment.scheduled_start_at
                ? new Date(assignment.scheduled_start_at).toLocaleString([], {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Session selected"
              : `${availableCount} slot${availableCount === 1 ? "" : "s"} available`}
          </div>
        </div>
      </div>

      {durationMinutes > 0 || assignment.selected_session_id ? (
        <div className="tc-card__session-strip">
          <span>
            {assignment.selected_session_id
              ? `Session ID: ${assignment.selected_session_id}`
              : "Session not selected yet"}
          </span>
          {durationMinutes > 0 ? <strong className="tc-card__duration">{durationMinutes} min</strong> : null}
        </div>
      ) : null}

      <div className="tc-card__footer">
        {done ? (
          isCompleted || isTerminated ? (
            <button type="button" disabled className="tc-card__cta tc-card__cta--disabled">
              {isTerminated ? "Interview Terminated" : "Interview Completed"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onEnterInterview(assignment)}
              className="cta-shine tc-card__cta tc-card__cta--enter"
            >
              <span className="tc-card__cta-inner">
                Enter Interview
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </span>
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={() => onOpenSetup(assignment)}
            className="cta-shine tc-card__cta tc-card__cta--setup"
          >
            <span className="tc-card__cta-inner">
              Complete Profile Setup
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </span>
          </button>
        )}
      </div>
    </article>
  );
}
