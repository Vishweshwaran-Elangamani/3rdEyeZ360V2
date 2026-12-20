import React, { useState } from "react";
import { WAIT_BUBBLES, getInterviewWaitStatusMeta } from "./interviewWaitUtils";

export function InterviewWaitThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`iv-wait__toggle ${isDark ? "iv-wait__toggle--dark" : "iv-wait__toggle--light"}`}
    >
      <span className="iv-wait__toggle-star iv-wait__toggle-star--alpha" aria-hidden="true" />
      <span className="iv-wait__toggle-star iv-wait__toggle-star--beta" aria-hidden="true" />
      <span className="iv-wait__toggle-star iv-wait__toggle-star--gamma" aria-hidden="true" />
      <span className="iv-wait__toggle-knob" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="iv-wait__toggle-icon iv-wait__toggle-icon--moon">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="iv-wait__toggle-icon iv-wait__toggle-icon--sun">
          <circle cx="12" cy="12" r="4" />
          <line x1="12" y1="2" x2="12" y2="4" />
          <line x1="12" y1="20" x2="12" y2="22" />
          <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
          <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
          <line x1="2" y1="12" x2="4" y2="12" />
          <line x1="20" y1="12" x2="22" y2="12" />
          <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
          <line x1="17.66" y1="6.34" x2="19.07" y2="4.93" />
        </svg>
      </span>
    </button>
  );
}

export function InterviewWaitBackButton({ onClick, disabled, loading }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="iv-wait__back-btn">
      {loading ? (
        <span className="iv-wait__btn-spinner" aria-hidden="true" />
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="iv-wait__back-icon">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
      )}
      {loading ? "Returning" : "Dashboard"}
    </button>
  );
}

export function InterviewWaitLogoutButton({ onLogout }) {
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await onLogout?.();
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      aria-label="Sign out"
      title="Sign out"
      className="iv-wait__logout-btn"
    >
      {loading ? (
        <span className="iv-wait__btn-spinner" aria-hidden="true" />
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="iv-wait__logout-icon">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}

export function InterviewWaitBackground() {
  return (
    <div aria-hidden="true" className="iv-wait__bg">
      <div className="iv-wait__blob iv-wait__blob--primary" />
      <div className="iv-wait__blob iv-wait__blob--secondary" />
      <div className="iv-wait__blob iv-wait__blob--tertiary" />
      {WAIT_BUBBLES.map((bubble, index) => (
        <div
          key={`b-${index}`}
          className="iv-wait__bubble"
          style={{
            "--bubble-top": bubble.top,
            "--bubble-left": bubble.left,
            "--bubble-size": `${bubble.size}px`,
            "--bubble-dur": `${bubble.dur}s`,
            "--bubble-delay": `${bubble.delay}s`,
            "--bubble-glint": `${bubble.size * 0.28}px`,
          }}
        >
          <span className="iv-wait__bubble-glint" />
        </div>
      ))}
    </div>
  );
}

export function InterviewWaitStatusPill({ status }) {
  const meta = getInterviewWaitStatusMeta(status);
  return (
    <span className={`iv-wait__status-pill iv-wait__status-pill--${meta.tone}`}>
      {meta.isLive ? <span className="iv-wait__status-dot" aria-hidden="true" /> : null}
      {meta.label}
    </span>
  );
}

export function InterviewWaitInfoCard({ label, value, mono, wide }) {
  return (
    <div className={`iv-wait__info-card ${wide ? "iv-wait__info-card--wide" : ""}`}>
      <div className="iv-wait__info-label">{label}</div>
      <div className={`iv-wait__info-val ${mono ? "iv-wait__info-val--mono" : ""}`}>
        {value ?? "—"}
      </div>
    </div>
  );
}

export function InterviewWaitStatusCard({ label, status }) {
  return (
    <div className="iv-wait__info-card">
      <div className="iv-wait__status-card-label">{label}</div>
      <InterviewWaitStatusPill status={status || "—"} />
    </div>
  );
}

export function InterviewWaitHeroIcon({ type }) {
  if (type === "cross") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    );
  }
  if (type === "clock") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
