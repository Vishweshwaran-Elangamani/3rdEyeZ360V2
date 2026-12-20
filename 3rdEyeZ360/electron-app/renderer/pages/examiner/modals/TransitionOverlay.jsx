import React from "react";
import "../../../styles/examiner/ExaminerModals.css";

export function TransitionOverlay({ open, variant, title, subtitle }) {
  if (!open) return null;

  const isEnding = variant === "end";

  return (
    <div className={`ex-transition ${isEnding ? "ex-transition--end" : "ex-transition--start"}`}>
      <div className="ex-transition__content">
        <div className="ex-transition__rings">
          <span className="ex-transition__ring ex-transition__ring--outer" aria-hidden="true" />
          <span className="ex-transition__ring ex-transition__ring--inner" aria-hidden="true" />
          <div className="ex-transition__badge">
            {isEnding ? (
              <svg width="34" height="34" viewBox="0 0 24 24" fill="#ffffff">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            ) : (
              <svg width="34" height="34" viewBox="0 0 24 24" fill="#ffffff">
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
            )}
          </div>
        </div>

        <div className="ex-transition__title">{title}</div>
        <div className="ex-transition__subtitle">
          <span className="ex-transition__spinner" aria-hidden="true" />
          {subtitle}
        </div>
      </div>
    </div>
  );
}
