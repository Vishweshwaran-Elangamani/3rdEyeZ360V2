import React from "react";
import { getRequestType } from "../utils/candidateUtils";
import "../../../styles/candidate/CandidateDashboardUI.css";

export function RequestModal({
  open,
  exam,
  reason,
  onChangeReason,
  onClose,
  onSubmit,
  submitting,
  submitError,
}) {
  if (!open || !exam) return null;

  const isReentry = getRequestType(exam) === "REENTRY";

  return (
    <div className="cd-req-modal__backdrop">
      <div role="dialog" aria-modal="true" className="cd-req-modal">
        <div className="cd-req-modal__header">
          <div className="cd-req-modal__glow" aria-hidden="true" />
          <div className="cd-req-modal__header-content">
            <div className="cd-req-modal__title">
              {isReentry ? "Request Re-entry" : "Request Permission"}
            </div>
            <div className="cd-req-modal__subtitle">
              {isReentry ? (
                <>
                  The previous secured session for{" "}
                  <span className="cd-req-modal__exam-name">{exam.name}</span> was locked. Enter an
                  explanation for examiner review before requesting re-entry.
                </>
              ) : (
                <>
                  The exam has already started for{" "}
                  <span className="cd-req-modal__exam-name">{exam.name}</span>. Enter your reason to
                  request permission from the examiner.
                </>
              )}
            </div>
          </div>
        </div>

        <div className="cd-req-modal__body">
          <label className="cd-req-modal__label" htmlFor="cd-req-reason-textarea">
            Reason
          </label>
          <textarea
            id="cd-req-reason-textarea"
            value={reason}
            onChange={(event) => onChangeReason(event.target.value)}
            placeholder={
              isReentry
                ? "Example: The captured event was accidental. Please review the evidence and allow re-entry."
                : "Example: I joined late due to a network issue."
            }
            rows={5}
            className="cd-req-modal__textarea"
          />
          {submitError ? (
            <div className="cd-req-modal__error" role="alert">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="cd-req-modal__error-icon">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{submitError}</span>
            </div>
          ) : null}
        </div>

        <div className="cd-req-modal__footer">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="cd-req-modal__cancel-btn"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting || !reason.trim()}
            className="cd-req-modal__submit-btn"
          >
            {submitting ? (
              <>
                <span className="cd-req-modal__spinner" aria-hidden="true" />
                Submitting...
              </>
            ) : (
              "Submit Request"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
