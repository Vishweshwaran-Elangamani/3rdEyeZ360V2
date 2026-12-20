import React, { useRef, useState } from "react";
import { GhostButton, GradientButton } from "./InterviewerButtons";
import { interviewStatusMeta } from "./InterviewerStats";
import "../../../styles/interviewer/InterviewerUI.css";

export function InterviewCard({ item, index, onOpen, onReport }) {
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const cardRef = useRef(null);

  const meta = interviewStatusMeta(item);
  const total = Number(item.candidate_count) || 0;
  const done = Number(item.setup_completed_count) || 0;
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const isNative = String(item.interview_mode || "").toUpperCase() === "NATIVE_LIVE";
  const sessionTypeLabel = String(item.session_type || "SINGLE_SESSION").replaceAll("_", " ");
  const durationMinutes = Number(item.duration_minutes) || 0;

  const handleMove = (event) => {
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
      onMouseMove={handleMove}
      onClick={() => onOpen(item)}
      className={`iv-card iv-card--${meta.tone}`}
      style={{
        "--card-delay": `${index * 0.05}s`,
        "--mouse-x": `${mouse.x * 100}%`,
        "--mouse-y": `${mouse.y * 100}%`,
      }}
    >
      <div className="iv-card__spotlight" aria-hidden="true" />
      <div className="iv-card__accent-bar" aria-hidden="true" />

      <div className="iv-card__header">
        <div className="iv-card__title-wrap">
          <div className="iv-card__title">{item.name}</div>
          <div className="iv-card__meta">
            <span>{sessionTypeLabel}</span>
            <span className="iv-card__sep">•</span>
            <span className={`iv-card__mode ${isNative ? "iv-card__mode--native" : "iv-card__mode--external"}`}>
              {isNative ? "Native Live" : "External"}
            </span>
            {item.project_name ? (
              <>
                <span className="iv-card__sep">•</span>
                <span className="iv-card__project">{item.project_name}</span>
              </>
            ) : null}
          </div>
        </div>

        <span className="iv-card__status-badge">{meta.label}</span>
      </div>

      <div className="iv-card__metrics">
        <div className="iv-card__metric-box">
          <div className="iv-card__metric-label">Profiles Ready</div>
          <div className="iv-card__metric-value">
            {done}
            <span className="iv-card__metric-sub">of {total}</span>
          </div>
        </div>

        <div className="iv-card__metric-box">
          <div className="iv-card__metric-label">Duration</div>
          <div className="iv-card__metric-value">
            {durationMinutes || "—"}
            {durationMinutes ? <span className="iv-card__metric-unit">min</span> : null}
          </div>
        </div>
      </div>

      <div className="iv-card__progress-wrap">
        <div className="iv-card__progress-head">
          <span>Candidate readiness</span>
          <span className="iv-card__progress-pct">{pct}%</span>
        </div>
        <div className="iv-card__progress-track">
          <span className="iv-card__progress-fill" style={{ "--progress": `${pct}%` }} />
        </div>
      </div>

      <div className="iv-card__actions">
        <GradientButton
          onClick={(event) => {
            event.stopPropagation();
            onOpen(item);
          }}
          className="iv-card__action-btn"
        >
          Monitor
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </GradientButton>
        <GhostButton
          onClick={(event) => {
            event.stopPropagation();
            onReport?.(item);
          }}
          className="iv-card__action-btn"
        >
          Report
        </GhostButton>
      </div>
    </article>
  );
}
