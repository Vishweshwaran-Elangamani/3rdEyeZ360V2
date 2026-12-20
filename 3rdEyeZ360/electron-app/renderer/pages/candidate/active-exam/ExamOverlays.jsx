import React from "react";
import {
  canonicalStatus,
  formatViolationLabel,
  formatViolationTime,
} from "./activeExamUtils";
import "../../../styles/candidate/ExamOverlays.css";

export default function ExamOverlays({
  progressiveWarning,
  confirmDisqualificationExit,
  violationsOpen,
  closeViolationsPanel,
  violationCount,
  violationLimit,
  violationsLoading,
  violationsError,
  candidateViolations,
  fiveMinuteAlertOpen,
  setFiveMinuteAlertOpen,
  onReturnToDashboard,
  assessmentStatus,
  returnToDashboardSafe,
  returning,
}) {
  const normalizedStatus = canonicalStatus(assessmentStatus);
  const canReturnFromTerminal =
    typeof onReturnToDashboard === "function" &&
    (normalizedStatus === "LOCKED" || normalizedStatus === "TERMINATED");

  return (
    <>
      {progressiveWarning?.level === "REMOVAL" ? (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="disqualification-title"
          aria-describedby="disqualification-description"
          className="exam-overlays__removal-backdrop"
        >
          <div className="exam-overlays__removal-card">
            <div className="exam-overlays__removal-icon">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.3 2.9 1.8 17a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.9a2 2 0 0 0-3.4 0Z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <div className="exam-overlays__removal-kicker">Violation limit reached</div>
            <h2 id="disqualification-title" className="exam-overlays__removal-title">
              Assessment Access Revoked
            </h2>
            <p id="disqualification-description" className="exam-overlays__removal-desc">
              {progressiveWarning.message}
            </p>
            <div className="exam-overlays__removal-pill">
              <span>
                {progressiveWarning.count} / {progressiveWarning.limit || "—"} confirmed violations
              </span>
            </div>
            <div className="exam-overlays__removal-note">
              You will now be returned to the Candidate Dashboard. If this action requires review,
              submit a re-entry request for Examiner approval.
            </div>
            <button
              type="button"
              onClick={() => void confirmDisqualificationExit()}
              className="exam-overlays__removal-btn"
            >
              Return to Dashboard
            </button>
            <div className="exam-overlays__removal-hint">
              The dashboard will open automatically if no action is taken.
            </div>
          </div>
        </div>
      ) : null}

      {violationsOpen ? (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeViolationsPanel();
          }}
          className="exam-overlays__modal-backdrop"
        >
          <div className="exam-overlays__violations-card">
            <div className="exam-overlays__violations-head">
              <div>
                <div className="exam-overlays__violations-title">My Violations</div>
                <div className="exam-overlays__violations-sub">
                  Detected during this assessment
                </div>
              </div>
              <div className="exam-overlays__violations-actions">
                <div
                  className={`exam-overlays__count-pill ${
                    violationCount > 0
                      ? "exam-overlays__count-pill--warn"
                      : "exam-overlays__count-pill--ok"
                  }`}
                >
                  {violationCount} / {violationLimit || "—"}
                </div>
                <button
                  type="button"
                  onClick={closeViolationsPanel}
                  aria-label="Close violations panel"
                  className="exam-overlays__close-btn"
                >
                  ×
                </button>
              </div>
            </div>

            <div className="exam-overlays__violations-body">
              {violationsLoading ? (
                <div className="exam-overlays__loading">Loading violation history...</div>
              ) : violationsError ? (
                <div className="exam-overlays__error">{violationsError}</div>
              ) : candidateViolations.length === 0 ? (
                <div className="exam-overlays__empty">
                  <div className="exam-overlays__empty-icon">
                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div className="exam-overlays__empty-title">No violations detected</div>
                  <div className="exam-overlays__empty-sub">
                    Detected violations will appear here.
                  </div>
                </div>
              ) : (
                <div className="exam-overlays__list">
                  {candidateViolations.map((item, index) => (
                    <div
                      key={item.violationid || item.violation_id || `${item.timestamp}-${index}`}
                      className="exam-overlays__item"
                    >
                      <div>
                        <div className="exam-overlays__item-label">Violation type</div>
                        <div className="exam-overlays__item-type">
                          {formatViolationLabel(item.violationtype || item.violation_type)}
                        </div>
                      </div>
                      <div>
                        <div className="exam-overlays__item-label">Warning message</div>
                        <div className="exam-overlays__item-msg">
                          {item.warningmessage ||
                            item.warning_message ||
                            item.message ||
                            "A proctoring violation was detected."}
                        </div>
                      </div>
                      <div className="exam-overlays__item-time">
                        {formatViolationTime(item.timestamp)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="exam-overlays__violations-footer">
              Current violation count:{" "}
              <strong className="exam-overlays__strong">{violationCount}</strong> · Allowed limit:{" "}
              <strong className="exam-overlays__strong">{violationLimit || "—"}</strong>
            </div>
          </div>
        </div>
      ) : null}

      {fiveMinuteAlertOpen ? (
        <div role="alert" aria-live="assertive" className="exam-overlays__time-toast">
          <div className="exam-overlays__time-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <polyline points="12 7 12 12 15 14" />
            </svg>
          </div>
          <div className="exam-overlays__time-copy">
            <div className="exam-overlays__time-kicker">Time warning</div>
            <div className="exam-overlays__time-msg">Only 5 minutes left</div>
          </div>
          <button
            type="button"
            onClick={() => setFiveMinuteAlertOpen(false)}
            aria-label="Dismiss five-minute warning"
            title="Dismiss"
            className="exam-overlays__time-dismiss"
          >
            ×
          </button>
        </div>
      ) : null}

      {canReturnFromTerminal ? (
        <div className="exam-overlays__return-fab">
          <button
            type="button"
            onClick={returnToDashboardSafe}
            disabled={returning}
            className="exam-overlays__return-btn"
          >
            {returning ? (
              <>
                <span className="exam-overlays__spinner" aria-hidden="true" />
                Returning...
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="19" y1="12" x2="5" y2="12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>
                Back to Dashboard
              </>
            )}
          </button>
        </div>
      ) : null}
    </>
  );
}
