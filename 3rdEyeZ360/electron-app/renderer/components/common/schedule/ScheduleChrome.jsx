import React from "react";
import "../../../styles/common/SchedulePickers.css";

export function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`spick-toggle ${isDark ? "spick-toggle--dark" : "spick-toggle--light"}`}
    >
      <span className="spick-toggle__star spick-toggle__star--alpha" aria-hidden="true" />
      <span className="spick-toggle__star spick-toggle__star--beta" aria-hidden="true" />
      <span className="spick-toggle__star spick-toggle__star--gamma" aria-hidden="true" />
      <span className="spick-toggle__knob" aria-hidden="true">
        <svg
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="spick-toggle__icon spick-toggle__icon--moon"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="spick-toggle__icon spick-toggle__icon--sun"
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

export function BackButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="spick-back-btn">
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="spick-back-btn__icon"
      >
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
      Back
    </button>
  );
}

export function Field({ label, error, children, hint }) {
  return (
    <div className="spick-field">
      <label className="spick-field__label">{label}</label>
      {children}
      {hint && !error ? <div className="spick-field__hint">{hint}</div> : null}
      {error ? <div className="spick-field__error">{error}</div> : null}
    </div>
  );
}

export function SectionCard({ title, children, danger, className = "", style }) {
  return (
    <div
      className={`spick-card ${danger ? "spick-card--danger" : ""} ${className}`.trim()}
      style={style}
    >
      {title}
      {children}
    </div>
  );
}

export function SectionHeading({ children, desc }) {
  return (
    <div className={`spick-heading ${desc ? "spick-heading--with-desc" : ""}`.trim()}>
      <div className="spick-heading__title">
        <span className="spick-heading__bar" />
        {children}
      </div>
      {desc ? <p className="spick-heading__desc">{desc}</p> : null}
    </div>
  );
}
