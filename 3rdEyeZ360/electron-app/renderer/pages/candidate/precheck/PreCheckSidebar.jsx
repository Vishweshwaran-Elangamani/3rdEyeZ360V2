import React from "react";
import { InfoRow } from "./PreCheckUI";
import { formatStatus, getStatusTone, normalizeStatusKey } from "./preCheckUtils";

export function PreCheckSidebar({ examView, isInterview }) {
  const statusTone = getStatusTone(examView.status);
  const examStatusTone = getStatusTone(examView.examstatus);
  const isRunning = normalizeStatusKey(examView.examstatus) === "RUNNING";

  return (
    <div className="precheck__sidebar">
      <div className="precheck__card precheck__card--summary">
        <div className="precheck__summary-glow" aria-hidden="true" />

        <div className="precheck__summary-layer">
          <div className="precheck__kicker">
            <span className="precheck__kicker-line" />
            {isInterview ? "Interview" : "Assessment"}
          </div>

          <h3 className="precheck__exam-name">{examView.name}</h3>

          <div className="precheck__rows">
            <InfoRow
              label={isInterview ? "Assignment ID" : "Assessment ID"}
              value={examView.displayAssignmentId}
              mono
            />
            <InfoRow
              label={isInterview ? "Interview ID" : "Exam ID"}
              value={examView.examid}
              mono
            />
            <div className="precheck__divider" />
            <InfoRow label="Date" value={examView.date} />
            <InfoRow label="Window" value={`${examView.starttime} — ${examView.endtime}`} />
            <InfoRow
              label="Duration"
              value={
                <span className="precheck__duration">
                  {examView.durationminutes}
                  <span className="precheck__duration-unit">min</span>
                </span>
              }
            />
            <div className="precheck__divider" />
            <InfoRow
              label={isInterview ? "Interview Status" : "Assessment Status"}
              value={
                <span className={`precheck__status-text precheck__status-text--${statusTone}`}>
                  {formatStatus(examView.status)}
                </span>
              }
            />
            <InfoRow
              label={isInterview ? "Interview Session" : "Exam Session"}
              value={
                <span
                  className={`precheck__session-status precheck__status-text--${examStatusTone}`}
                >
                  {isRunning ? <span className="precheck__session-dot" aria-hidden="true" /> : null}
                  {formatStatus(examView.examstatus)}
                </span>
              }
            />
          </div>
        </div>
      </div>

      <div className="precheck__card precheck__card--access">
        <div className="precheck__access-kicker">
          <span className="precheck__kicker-line" />
          Permitted Access
        </div>

        <div className="precheck__access-group">
          <div className="precheck__access-label">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            Websites ({examView.allowedwebsites.length})
          </div>
          {examView.allowedwebsites.length > 0 ? (
            <div className="precheck__chips">
              {examView.allowedwebsites.map((site, index) => (
                <span key={`${site}-${index}`} className="precheck__chip">
                  {site}
                </span>
              ))}
            </div>
          ) : isInterview && examView.interviewMode === "NATIVE_LIVE" ? (
            <div className="precheck__native-pill">
              Built-in 3rdEyeZ360 Native Live Workspace
            </div>
          ) : (
            <div className="precheck__none">None permitted</div>
          )}
        </div>

        <div>
          <div className="precheck__access-label">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="4" y="4" width="16" height="16" rx="2" />
              <path d="M9 10h6M9 14h4" />
            </svg>
            Applications ({examView.allowedapplications.length})
          </div>
          {examView.allowedapplications.length > 0 ? (
            <div className="precheck__chips">
              {examView.allowedapplications.map((app, index) => (
                <span key={`${app}-${index}`} className="precheck__chip">
                  {app}
                </span>
              ))}
            </div>
          ) : (
            <div className="precheck__none">None permitted</div>
          )}
        </div>
      </div>

      <div className="precheck__dev-note">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="precheck__dev-icon">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <div>
          <div className="precheck__dev-title">Development mode</div>
          <div className="precheck__dev-copy">
            Checks are visible for review but will not block the flow. Strict enforcement can be
            re-enabled once routing and {isInterview ? "interview" : "exam"} flow are finalized.
          </div>
        </div>
      </div>
    </div>
  );
}
