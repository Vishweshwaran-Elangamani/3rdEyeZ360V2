import React, { useState } from "react";
import "../../../styles/candidate/PreCheckUI.css";

export function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`pc-toggle ${isDark ? "pc-toggle--dark" : "pc-toggle--light"}`}
    >
      <span className="pc-toggle__star pc-toggle__star--alpha" aria-hidden="true" />
      <span className="pc-toggle__star pc-toggle__star--beta" aria-hidden="true" />
      <span className="pc-toggle__star pc-toggle__star--gamma" aria-hidden="true" />
      <span className="pc-toggle__knob" aria-hidden="true">
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pc-toggle__icon pc-toggle__icon--moon"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pc-toggle__icon pc-toggle__icon--sun"
        >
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

export function BackButton({ onClick, disabled }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="pc-back-btn">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pc-back-btn__icon"
      >
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
      Back
    </button>
  );
}

export function LogoutButton({ onLogout }) {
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
      className="pc-logout-btn"
    >
      {loading ? (
        <span className="pc-logout-btn__spinner" aria-hidden="true" />
      ) : (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pc-logout-btn__icon"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}

export const CHECK_ICONS = {
  camera: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 7l-7 5 7 5V7z" />
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
    </svg>
  ),
  face: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <circle cx="9" cy="10" r="1" />
      <circle cx="15" cy="10" r="1" />
      <path d="M9 15c1 1 2 1 3 1s2 0 3-1" />
    </svg>
  ),
  internet: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="2" y1="12" x2="22" y2="12" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  ),
};

export function StatusBadge({ status }) {
  if (status === null) {
    return (
      <div className="pc-badge pc-badge--pending">
        <span className="pc-badge__spinner" aria-hidden="true" />
      </div>
    );
  }
  if (status === true) {
    return (
      <div className="pc-badge pc-badge--pass">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>
    );
  }
  return (
    <div className="pc-badge pc-badge--fail">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </div>
  );
}

export function CheckItem({ label, status, iconKey, index }) {
  const hint =
    status === false
      ? label === "Camera"
        ? "Camera is unavailable, disabled, or no live video is received"
        : label === "Microphone"
          ? "Microphone is unavailable or disabled"
          : "Check your network or backend service"
      : status === true
        ? "Ready"
        : "Checking...";

  const stateModifier = status === true ? "pass" : status === false ? "fail" : "pending";

  return (
    <div
      className={`pc-check-item pc-check-item--${stateModifier}`}
      style={{ "--row-delay": `${index * 0.08}s` }}
    >
      <div className="pc-check-item__stripe" aria-hidden="true" />
      <div className="pc-check-item__icon">{CHECK_ICONS[iconKey]}</div>
      <div className="pc-check-item__body">
        <div className="pc-check-item__label">{label}</div>
        <div className="pc-check-item__hint">{hint}</div>
      </div>
      <StatusBadge status={status} />
    </div>
  );
}

export function InfoRow({ label, value, mono }) {
  return (
    <div className="pc-info-row">
      <span className="pc-info-row__label">{label}</span>
      <span className={`pc-info-row__value ${mono ? "pc-info-row__value--mono" : ""}`}>
        {value}
      </span>
    </div>
  );
}
