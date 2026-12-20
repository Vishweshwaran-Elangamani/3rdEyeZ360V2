import React from "react";
import { useTheme } from "../../../utils/theme";
import "../../../styles/candidate/CompletionView.css";

function firstValue(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }
  return null;
}

function toUpper(value) {
  return String(value || "").trim().toUpperCase();
}

export default function CompletionView({ onLogout, exam, assessment }) {
  const { theme } = useTheme();
  const examName = firstValue(
    assessment?.name,
    assessment?.examname,
    assessment?.exam_name,
    exam?.name,
    exam?.examname,
    exam?.exam_name,
    "Assessment",
  );
  const rawStatus = toUpper(
    firstValue(
      assessment?.finalstatus,
      assessment?.final_status,
      assessment?.assessmentstatus,
      assessment?.assessment_status,
      assessment?.status,
      exam?.examstatus,
      exam?.exam_status,
      exam?.status,
      "COMPLETED",
    ),
  );

  const isTerminated = rawStatus === "TERMINATED";
  const tone = isTerminated ? "danger" : "success";
  const heading = isTerminated ? "Assessment Terminated" : "Assessment Completed";
  const description = isTerminated
    ? "The examiner has terminated this assessment. Your secured session has been closed safely."
    : "The examiner has ended this assessment. Your secured session has been closed safely.";
  const statusLabel = isTerminated ? "Terminated" : "Completed";

  return (
    <div
      data-theme={theme}
      className={`completion-page-scroll completion completion--${tone}`}
    >
      <main className="completion__main">
        <section className="completion__card">
          <div className="completion__accent-bar" aria-hidden="true" />

          <div className="completion__hero">
            <div className="completion__icon-wrap">
              <div className="completion__icon-pulse" aria-hidden="true" />
              <div className="completion__icon-badge">
                {isTerminated ? (
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <line x1="8.8" y1="8.8" x2="15.2" y2="15.2" />
                    <line x1="15.2" y1="8.8" x2="8.8" y2="15.2" />
                  </svg>
                ) : (
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </div>
            </div>

            <div className="completion__kicker">Secured session closed</div>
            <h1 className="completion__heading">{heading}</h1>
            <p className="completion__desc">{description}</p>
          </div>

          <div className="completion__body">
            <div className="completion__summary-grid">
              <div className="completion__info-box">
                <div className="completion__info-label">Assessment</div>
                <div className="completion__info-name" title={examName}>
                  {examName}
                </div>
              </div>

              <div className="completion__info-box completion__info-box--status">
                <div className="completion__info-label">Final status</div>
                <div className="completion__status-value">
                  <span className="completion__status-dot" aria-hidden="true" />
                  {statusLabel}
                </div>
              </div>
            </div>

            <div className="completion__note">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="completion__note-icon">
                <circle cx="12" cy="12" r="9" />
                <line x1="12" y1="11" x2="12" y2="16" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <div className="completion__note-text">
                Camera monitoring, secured browsing, and assessment controls have been closed.
                Select Finish and Logout to leave the application safely.
              </div>
            </div>
          </div>

          <div className="completion__footer">
            <button type="button" onClick={onLogout} className="completion__logout-btn">
              Finish and Logout
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <polyline points="13 6 19 12 13 18" />
              </svg>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
