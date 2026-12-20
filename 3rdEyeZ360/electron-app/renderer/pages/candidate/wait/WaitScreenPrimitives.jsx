import React, { useState } from "react";
import { getWaitStatusMeta, toUpper } from "./waitScreenUtils";

const WAIT_BUBBLES = [
  { top: "12%", left: "8%", size: 22, dur: 14, delay: 0 },
  { top: "18%", left: "72%", size: 14, dur: 12, delay: 2 },
  { top: "30%", left: "4%", size: 30, dur: 16, delay: 4 },
  { top: "36%", left: "88%", size: 24, dur: 15, delay: 3 },
  { top: "50%", left: "6%", size: 16, dur: 12, delay: 5 },
  { top: "54%", left: "92%", size: 26, dur: 18, delay: 2 },
  { top: "68%", left: "8%", size: 20, dur: 14, delay: 6 },
  { top: "74%", left: "82%", size: 28, dur: 17, delay: 3 },
  { top: "80%", left: "4%", size: 18, dur: 13, delay: 5 },
  { top: "86%", left: "90%", size: 14, dur: 12, delay: 4 },
  { top: "42%", left: "50%", size: 12, dur: 11, delay: 1 },
  { top: "90%", left: "48%", size: 16, dur: 13, delay: 3 },
];

export function WaitThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`wait__toggle ${isDark ? "wait__toggle--dark" : "wait__toggle--light"}`}
    >
      <span className="wait__toggle-star wait__toggle-star--alpha" aria-hidden="true" />
      <span className="wait__toggle-star wait__toggle-star--beta" aria-hidden="true" />
      <span className="wait__toggle-star wait__toggle-star--gamma" aria-hidden="true" />
      <span className="wait__toggle-knob" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="wait__toggle-icon wait__toggle-icon--moon">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="wait__toggle-icon wait__toggle-icon--sun">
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

export function WaitBackButton({ onClick, disabled, loading }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="wait__back-btn">
      {loading ? (
        <span className="wait__btn-spinner" aria-hidden="true" />
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="wait__back-icon">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
      )}
      {loading ? "Returning" : "Dashboard"}
    </button>
  );
}

export function WaitLogoutButton({ onLogout }) {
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
      className="wait__logout-btn"
    >
      {loading ? (
        <span className="wait__btn-spinner" aria-hidden="true" />
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="wait__logout-icon">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}

export function WaitAnimatedBackground() {
  return (
    <div aria-hidden="true" className="wait__bg">
      <div className="wait__blob wait__blob--primary" />
      <div className="wait__blob wait__blob--secondary" />
      <div className="wait__blob wait__blob--tertiary" />
      {WAIT_BUBBLES.map((bubble, index) => (
        <div
          key={`bubble-${index}`}
          className="wait__bubble"
          style={{
            "--bubble-top": bubble.top,
            "--bubble-left": bubble.left,
            "--bubble-size": `${bubble.size}px`,
            "--bubble-dur": `${bubble.dur}s`,
            "--bubble-delay": `${bubble.delay}s`,
            "--bubble-glint": `${bubble.size * 0.28}px`,
          }}
        >
          <span className="wait__bubble-glint" />
        </div>
      ))}
    </div>
  );
}

export function WaitStatusPill({ status }) {
  const meta = getWaitStatusMeta(status);
  const isRunning = toUpper(status) === "RUNNING";
  return (
    <span className={`wait__status-pill wait__status-pill--${meta.tone}`}>
      {isRunning ? <span className="wait__status-dot" aria-hidden="true" /> : null}
      {meta.label}
    </span>
  );
}

export function WaitInfoCard({ label, value, mono, wide }) {
  return (
    <div className={`wait__info-card ${wide ? "wait__info-card--wide" : ""}`}>
      <div className="wait__info-label">{label}</div>
      <div className={`wait__info-value ${mono ? "wait__info-value--mono" : ""}`}>
        {value ?? "—"}
      </div>
    </div>
  );
}

export function WaitStatusCard({ label, status }) {
  return (
    <div className="wait__info-card">
      <div className="wait__status-card-label">{label}</div>
      <WaitStatusPill status={status || "—"} />
    </div>
  );
}

export function WaitHeroIcon({ type }) {
  if (type === "check") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
  }
  if (type === "cross") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    );
  }
  if (type === "alert") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
