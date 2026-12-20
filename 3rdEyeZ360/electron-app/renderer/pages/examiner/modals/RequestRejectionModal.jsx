import React from "react";
import { requestTypeLabel } from "../utils/examinerUtils";
import "../../../styles/examiner/ExaminerModals.css";

export function RequestRejectionModal({
  open,
  request,
  reason,
  onChange,
  onCancel,
  onConfirm,
  working,
}) {
  if (!open || !request) return null;

  return (
    <div
      className="ex-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !working) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-rejection-title"
        className="ex-rejection-modal"
      >
        <div className="ex-rejection-modal__header">
          <div className="ex-rejection-modal__icon">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="8" y1="8" x2="16" y2="16" />
              <line x1="16" y1="8" x2="8" y2="16" />
            </svg>
          </div>
          <div className="ex-rejection-modal__title-wrap">
            <div id="request-rejection-title" className="ex-rejection-modal__title">
              Reject entry request
            </div>
            <div className="ex-rejection-modal__subtitle">
              {requestTypeLabel(request.type)} request from{" "}
              {request.candidatename || request.candidateid}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            aria-label="Close rejection dialog"
            className="ex-rejection-modal__close-btn"
          >
            ×
          </button>
        </div>

        <div className="ex-rejection-modal__body">
          <label className="ex-rejection-modal__label" htmlFor="ex-rejection-reason-input">
            Rejection reason
          </label>
          <textarea
            id="ex-rejection-reason-input"
            autoFocus
            value={reason}
            onChange={(event) => onChange(event.target.value)}
            rows={5}
            placeholder="Explain why the request is being rejected..."
            className="ex-rejection-modal__textarea"
          />
          <div className="ex-rejection-modal__note">
            The reason will be recorded and shown to the candidate.
          </div>
        </div>

        <div className="ex-rejection-modal__footer">
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            className="ex-rejection-modal__cancel-btn"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={working || !reason.trim()}
            className="ex-rejection-modal__submit-btn"
          >
            {working ? "Rejecting..." : "Reject request"}
          </button>
        </div>
      </div>
    </div>
  );
}
