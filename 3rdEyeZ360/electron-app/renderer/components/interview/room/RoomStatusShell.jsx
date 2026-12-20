import React from "react";
import { useTheme } from "../../../utils/theme";

export function RoomStatusShell({
  eyebrow,
  title,
  description,
  tone = "info",
  interviewName,
  statusLabel,
  infoNote,
  actionLabel,
  onAction,
}) {
  const { theme } = useTheme();
  const isSuccess = tone === "success";
  const isError = tone === "error";

  return (
    <main data-theme={theme} className={`iv-room iv-room--${tone}`}>
      <section className="iv-room__card">
        <div className="iv-room__top-bar" aria-hidden="true" />

        <div className="iv-room__body">
          <div className="iv-room__icon-badge">
            {isSuccess ? (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : isError ? (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            ) : (
              <span className="iv-room__spinner" aria-hidden="true" />
            )}
          </div>

          {eyebrow ? <div className="iv-room__eyebrow">{eyebrow}</div> : null}

          <h2 className="iv-room__title">{title}</h2>

          {description ? <p className="iv-room__desc">{description}</p> : null}

          {interviewName || statusLabel ? (
            <div className="iv-room__summary-grid">
              <div className="iv-room__tile">
                <div className="iv-room__tile-label">Interview</div>
                <div className="iv-room__tile-name" title={interviewName}>
                  {interviewName || "Interview Session"}
                </div>
              </div>

              <div className="iv-room__tile iv-room__tile--status">
                <div className="iv-room__tile-label">Final Status</div>
                <div className="iv-room__status-val">
                  <span className="iv-room__status-dot" aria-hidden="true" />
                  {statusLabel || "Completed"}
                </div>
              </div>
            </div>
          ) : null}

          {infoNote ? (
            <div className="iv-room__notice">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="iv-room__notice-icon">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span className="iv-room__notice-text">{infoNote}</span>
            </div>
          ) : null}
        </div>

        {actionLabel && onAction ? (
          <div className="iv-room__footer">
            <button type="button" onClick={onAction} className="iv-room__cta">
              <span>{actionLabel}</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
        ) : null}
      </section>
    </main>
  );
}
