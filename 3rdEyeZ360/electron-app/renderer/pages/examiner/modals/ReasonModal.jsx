import React from "react";
import "../../../styles/examiner/ExaminerModals.css";

const CONFIRMATION_WORDS = new Set(["Pause", "Resume", "Terminate"]);

function getActionDescription(actionLabel) {
  if (actionLabel === "Terminate") {
    return "This permanently finalizes this candidate's assessment. ";
  }
  if (actionLabel === "Pause") {
    return "This pauses this candidate's assessment. ";
  }
  return "This resumes this candidate's assessment. ";
}

export function ReasonModal({
  open,
  title,
  actionLabel,
  actionGradient,
  actionGlow,
  reason,
  onChange,
  onCancel,
  onConfirm,
  working,
}) {
  if (!open) return null;

  const confirmationWord = CONFIRMATION_WORDS.has(actionLabel) ? actionLabel : null;
  const normalizedValue = String(reason || "").trim().toLowerCase();
  const isConfirmed = confirmationWord
    ? normalizedValue === confirmationWord.toLowerCase()
    : Boolean(normalizedValue);

  const handleKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (!isConfirmed || working) return;
    event.preventDefault();
    onConfirm();
  };

  return (
    <div
      className="ex-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !working) onCancel();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={title} className="ex-reason-modal">
        <h3 className="ex-reason-modal__title">{title}</h3>

        <p className="ex-reason-modal__desc">
          {confirmationWord ? (
            <>
              {getActionDescription(actionLabel)}
              To confirm, type{" "}
              <strong className="ex-reason-modal__keyword">{confirmationWord}</strong> below.
            </>
          ) : (
            "Please provide a reason. This will be recorded and sent to the candidate."
          )}
        </p>

        {confirmationWord ? (
          <input
            autoFocus
            value={reason}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            spellCheck={false}
            placeholder={`Type ${confirmationWord} to confirm`}
            aria-label={`Type ${confirmationWord} to confirm`}
            className={`ex-reason-modal__input ${
              isConfirmed ? "ex-reason-modal__input--valid" : ""
            }`}
          />
        ) : (
          <textarea
            autoFocus
            value={reason}
            onChange={(event) => onChange(event.target.value)}
            rows={4}
            placeholder="Type your reason..."
            className="ex-reason-modal__textarea"
          />
        )}

        {confirmationWord && reason.trim() && !isConfirmed ? (
          <div className="ex-reason-modal__hint">
            Type {confirmationWord} exactly to enable the action.
          </div>
        ) : null}

        <div className="ex-reason-modal__actions">
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            className="ex-reason-modal__cancel-btn"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={working || !isConfirmed}
            className="ex-reason-modal__confirm-btn"
            style={{
              "--modal-action-bg": actionGradient || "var(--t-accent-gradient)",
              "--modal-action-glow": actionGlow || "var(--t-glow-accent)",
            }}
          >
            {working ? (
              <>
                <span className="ex-modal__spinner" aria-hidden="true" />
                Working...
              </>
            ) : (
              actionLabel || "Confirm"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
