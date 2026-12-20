import React from "react";
import { canonicalStatus, formatStatus, safeHost } from "./activeExamUtils";

const SUCCESS_STATUSES = [
  "ACTIVE",
  "APPROVED",
  "REENTRYAPPROVED",
  "LATEENTRYAPPROVED",
  "READY",
  "ASSIGNED",
  "COMPLETED",
];
const WARNING_STATUSES = ["PAUSED", "PENDING", "REENTRYREQUESTED", "LATEENTRYREQUESTED"];
const DANGER_STATUSES = [
  "TERMINATED",
  "LOCKED",
  "REJECTED",
  "REENTRYREJECTED",
  "LATEENTRYREJECTED",
];

function getStatusTone(status) {
  const s = canonicalStatus(status);
  if (SUCCESS_STATUSES.includes(s)) return "success";
  if (WARNING_STATUSES.includes(s)) return "warning";
  if (DANGER_STATUSES.includes(s)) return "danger";
  if (s === "RUNNING") return "info";
  return "muted";
}

function ActiveExamThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`active-exam__toggle ${
        isDark ? "active-exam__toggle--dark" : "active-exam__toggle--light"
      }`}
    >
      <span className="active-exam__toggle-star active-exam__toggle-star--alpha" aria-hidden="true" />
      <span className="active-exam__toggle-star active-exam__toggle-star--beta" aria-hidden="true" />
      <span className="active-exam__toggle-star active-exam__toggle-star--gamma" aria-hidden="true" />
      <span className="active-exam__toggle-knob" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="active-exam__toggle-icon active-exam__toggle-icon--moon">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="active-exam__toggle-icon active-exam__toggle-icon--sun">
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

function StatusChip({ status, label }) {
  const tone = getStatusTone(status);
  return (
    <div className={`active-exam__status-chip active-exam__status-chip--${tone}`}>
      <span className="active-exam__status-dot" aria-hidden="true" />
      {label ? `${label}: ` : ""}
      {formatStatus(status)}
    </div>
  );
}

export function ActiveExamHeader({
  examName,
  assessmentStatus,
  examStatus,
  violationCount,
  violationLimit,
  theme,
  onToggleTheme,
  onOpenViolations,
  hasLogout,
  onLogout,
}) {
  return (
    <header className="active-exam__header">
      <div className="active-exam__brand">
        <div className="active-exam__titles">
          <span className="active-exam__name">{examName}</span>
          <span className="active-exam__subtitle">Live Proctored Session</span>
        </div>
      </div>

      <div className="active-exam__controls">
        <StatusChip status={assessmentStatus} />
        <StatusChip status={examStatus} />

        <button
          type="button"
          onClick={() => void onOpenViolations()}
          title="View detected violations"
          className={`active-exam__violations-btn ${
            violationCount > 0 ? "active-exam__violations-btn--warn" : ""
          }`}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.3 2.9 1.8 17a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.9a2 2 0 0 0-3.4 0Z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          Violations {violationCount}/{violationLimit || "—"}
        </button>

        <ActiveExamThemeToggle theme={theme} onToggle={onToggleTheme} />

        {hasLogout ? (
          <button
            type="button"
            onClick={onLogout}
            title="Sign out"
            aria-label="Sign out"
            className="active-exam__icon-btn active-exam__icon-btn--danger"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        ) : null}
      </div>
    </header>
  );
}

export function ActiveExamTabBar({ allowedSites, activeTab, isPaused, onSelectTab }) {
  if (allowedSites.length <= 1) return null;

  return (
    <div className="active-exam__tab-bar">
      <span className="active-exam__tab-label">Tabs</span>
      {allowedSites.map((site, index) => {
        const isActive = index === activeTab;
        return (
          <button
            key={`${site}-${index}`}
            type="button"
            onClick={() => onSelectTab(index)}
            disabled={isPaused}
            title={site}
            className={`active-exam__tab-btn ${isActive ? "active-exam__tab-btn--active" : ""}`}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            {safeHost(site)}
          </button>
        );
      })}
    </div>
  );
}
