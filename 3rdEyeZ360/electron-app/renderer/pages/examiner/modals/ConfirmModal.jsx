import React from "react";
import "../../../styles/examiner/ExaminerModals.css";

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger,
  working,
}) {
  if (!open) return null;

  return (
    <div className="ex-modal-backdrop">
      <div className="ex-confirm-modal">
        <div
          className={`ex-confirm-modal__icon-ring ${
            danger ? "ex-confirm-modal__icon-ring--danger" : ""
          }`}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>

        <h3 className="ex-confirm-modal__title">{title}</h3>
        <p className="ex-confirm-modal__message">{message}</p>

        <div className="ex-confirm-modal__actions">
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            className="ex-confirm-modal__cancel-btn"
          >
            {cancelLabel || "Cancel"}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={working}
            className={`ex-confirm-modal__confirm-btn ${
              danger ? "ex-confirm-modal__confirm-btn--danger" : ""
            }`}
          >
            {working ? (
              <>
                <span className="ex-modal__spinner" aria-hidden="true" />
                Working...
              </>
            ) : (
              confirmLabel || "Confirm"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
