import React, { useRef, useState } from "react";
import { THEMES } from "../../../utils/theme";
import { getCardState, getStatusMeta, isExamRunningStatus } from "../utils/candidateUtils";
import "../../../styles/candidate/CandidateDashboardUI.css";

export function AssessmentCard({ exam, pendingRequest, theme, onEnter, onRequest, index }) {
  const t = THEMES[theme] || THEMES.dark;
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const cardRef = useRef(null);

  const meta = getStatusMeta(exam.status, exam.examstatus, pendingRequest, t, exam);
  const cardState = getCardState(exam, pendingRequest);
  const isEnterable = cardState.mode === "enter";
  const isRunningNow = isExamRunningStatus(exam.examstatus);
  const tone = meta.tone || "muted";

  const handleMouseMove = (event) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMouse({
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    });
  };

  const renderCta = () => {
    if (cardState.mode === "enter") {
      return (
        <button
          type="button"
          onClick={() => onEnter?.(exam)}
          className="cta-shine cd-card__cta cd-card__cta--enter"
        >
          <span className="cd-card__cta-inner">
            {cardState.cta}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </span>
        </button>
      );
    }
    if (cardState.mode === "request") {
      return (
        <button
          type="button"
          onClick={() => onRequest?.(exam)}
          className="cta-shine cd-card__cta cd-card__cta--request"
        >
          <span className="cd-card__cta-inner">{cardState.cta}</span>
        </button>
      );
    }
    return (
      <button type="button" disabled className="cd-card__cta cd-card__cta--disabled">
        {cardState.cta}
      </button>
    );
  };

  const helperModifier =
    cardState.helperTone === "danger"
      ? "danger"
      : isEnterable
        ? "accent"
        : "neutral";

  return (
    <div
      ref={cardRef}
      onMouseLeave={() => setMouse({ x: 0.5, y: 0.5 })}
      onMouseMove={handleMouseMove}
      className={`cd-card cd-card--${tone} ${isEnterable ? "cd-card--enterable" : ""}`}
      style={{
        "--card-delay": `${index * 0.05}s`,
        "--mouse-x": `${mouse.x * 100}%`,
        "--mouse-y": `${mouse.y * 100}%`,
      }}
    >
      <div className="cd-card__spotlight" aria-hidden="true" />
      <div className="cd-card__accent-bar" aria-hidden="true" />

      <div className="cd-card__header">
        <div className="cd-card__title-wrap">
          <div className="cd-card__title">{exam.name}</div>
          {exam.examtype !== "MULTI_SESSION" ? (
            <div className="cd-card__schedule">
              <span className="cd-card__schedule-item">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                {exam.date || "—"}
              </span>
              <span className="cd-card__schedule-item">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                {exam.starttime} — {exam.endtime}
              </span>
            </div>
          ) : null}
        </div>

        <div className="cd-card__status-pill">
          {isRunningNow ? <span className="cd-card__status-dot" aria-hidden="true" /> : null}
          {meta.label}
        </div>
      </div>

      {exam.examtype === "MULTI_SESSION" && exam.timeframes?.length ? (
        <div className="cd-card__sessions">
          <div className="cd-card__sessions-title">Multi-Session Timeframes</div>
          <div className="cd-card__sessions-list">
            {exam.timeframes.map((frame, timeframeIndex) => (
              <div
                key={`${frame.date}-${frame.starttime || frame.start_time}-${timeframeIndex}`}
                className="cd-card__sessions-item"
              >
                {frame.date} · {frame.starttime || frame.start_time} -{" "}
                {frame.endtime || frame.end_time}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className={`cd-card__desc ${exam.description ? "" : "cd-card__desc--empty"}`}>
        {exam.description || "No additional description provided for this assessment."}
      </div>

      <div className="cd-card__stats">
        <div className="cd-card__stat-box">
          <div className="cd-card__stat-label">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            Duration
          </div>
          <div className="cd-card__stat-value">
            {exam.durationminutes}
            <span className="cd-card__stat-unit">min</span>
          </div>
        </div>
        <div className="cd-card__stat-box">
          <div className="cd-card__stat-label">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            Allowed
          </div>
          <div className="cd-card__stat-value">
            {exam.allowedwebsites.length}
            <span className="cd-card__stat-unit">sites</span>
          </div>
        </div>
      </div>

      {cardState.helper ? (
        <div className={`cd-card__helper cd-card__helper--${helperModifier}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="cd-card__helper-icon">
            <circle cx="12" cy="12" r="10" />
            {cardState.helperTone === "danger" ? (
              <>
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </>
            ) : (
              <>
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </>
            )}
          </svg>
          <div className="cd-card__helper-body">
            {cardState.helperLabel ? (
              <div className="cd-card__helper-label">{cardState.helperLabel}</div>
            ) : null}
            <div>{cardState.helper}</div>
          </div>
        </div>
      ) : null}

      <div className="cd-card__footer">{renderCta()}</div>
    </div>
  );
}
