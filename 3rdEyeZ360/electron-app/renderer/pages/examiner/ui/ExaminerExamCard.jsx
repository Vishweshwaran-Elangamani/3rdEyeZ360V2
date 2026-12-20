import React, { useRef, useState } from "react";
import { GhostButton, GradientButton } from "./ExaminerButtons";
import { StatusPill } from "./ExaminerStats";
import "../../../styles/examiner/ExaminerUI.css";

const CARD_STATUS_MODIFIER = {
  RUNNING: "running",
  DRAFT: "draft",
  PUBLISHED: "published",
  COMPLETED: "completed",
  STOPPED: "stopped",
  TERMINATED: "terminated",
};

export function ExamCard({
  exam,
  theme,
  index,
  onMonitor,
  onAssign,
  onReport,
  pendingRequestCount = 0,
  onOpenRequests,
}) {
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const cardRef = useRef(null);
  const statusKey = String(exam.status || "").toUpperCase();
  const statusModifier = CARD_STATUS_MODIFIER[statusKey] || "completed";

  const handleMouseMove = (event) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMouse({
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    });
  };

  const requestTitle = `${pendingRequestCount} pending entry request${
    pendingRequestCount === 1 ? "" : "s"
  }`;

  return (
    <div
      ref={cardRef}
      onMouseLeave={() => setMouse({ x: 0.5, y: 0.5 })}
      onMouseMove={handleMouseMove}
      className={`ex-exam-card ex-exam-card--${statusModifier}`}
      style={{
        "--card-delay": `${index * 0.05}s`,
        "--mouse-x": `${mouse.x * 100}%`,
        "--mouse-y": `${mouse.y * 100}%`,
      }}
    >
      <div className="ex-exam-card__spotlight" aria-hidden="true" />
      <div className="ex-exam-card__accent-bar" aria-hidden="true" />

      {pendingRequestCount > 0 ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpenRequests?.(exam);
          }}
          title={requestTitle}
          aria-label={requestTitle}
          className="ex-exam-card__request-badge"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
          </svg>
          <span className="ex-exam-card__request-count">
            {pendingRequestCount > 9 ? "9+" : pendingRequestCount}
          </span>
        </button>
      ) : null}

      <div className="ex-exam-card__header">
        <div className="ex-exam-card__title-wrap">
          <div className="ex-exam-card__title">{exam.name}</div>
          {exam.examtype !== "MULTI_SESSION" ? (
            <div className="ex-exam-card__schedule">
              <span className="ex-exam-card__schedule-item">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                {exam.date || "—"}
              </span>
              <span className="ex-exam-card__schedule-item">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                {exam.starttime} – {exam.endtime}
              </span>
            </div>
          ) : null}
        </div>
        <StatusPill status={exam.status} theme={theme} />
      </div>

      {exam.examtype === "MULTI_SESSION" ? (
        <div className="ex-exam-card__sessions">
          <div className="ex-exam-card__sessions-title">Multi-Session Exam</div>
          <div className="ex-exam-card__sessions-list">
            {exam.timeframes.map((frame, frameIndex) => (
              <div
                key={`${frame.date}-${frame.starttime || frame.start_time}-${frameIndex}`}
                className="ex-exam-card__sessions-item"
              >
                {frame.date} • {frame.starttime || frame.start_time} -{" "}
                {frame.endtime || frame.end_time}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="ex-exam-card__row">
        <div className="ex-exam-card__duration-box">
          <div className="ex-exam-card__duration-label">
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            Duration
          </div>
          <div className="ex-exam-card__duration-value">
            {exam.durationminutes}
            <span className="ex-exam-card__duration-unit">min</span>
          </div>
        </div>
      </div>

      <div className="ex-exam-card__row">
        <GradientButton
          theme={theme}
          onClick={() => onMonitor(exam)}
          className="ex-exam-card__action-btn"
        >
          Monitor
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </GradientButton>
        <GhostButton
          theme={theme}
          onClick={() => onAssign(exam)}
          className="ex-exam-card__action-btn"
        >
          Assign
        </GhostButton>
        <GhostButton
          theme={theme}
          onClick={() => onReport(exam)}
          className="ex-exam-card__action-btn"
        >
          Report
        </GhostButton>
      </div>
    </div>
  );
}
