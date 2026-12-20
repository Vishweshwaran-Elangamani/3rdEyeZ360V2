import React from "react";

export function ChatDeleteModal({ deleteTarget, isDeleting, onCancel, onConfirm }) {
  if (!deleteTarget) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="chat-delete-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) onCancel();
      }}
      className="chat-win__modal-backdrop"
    >
      <div onMouseDown={(event) => event.stopPropagation()} className="chat-win__modal-card">
        <div className="chat-win__modal-head">
          <div className="chat-win__modal-icon" aria-hidden="true">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14H6L5 6" />
              <path d="M8 6V4h8v2" />
              <line x1="10" y1="11" x2="10" y2="17" />
              <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
          </div>

          <div className="chat-win__modal-titles">
            <div id="chat-delete-title" className="chat-win__modal-title">
              Delete message?
            </div>
            <div className="chat-win__modal-sub">This action cannot be undone.</div>
          </div>

          <button
            type="button"
            title="Close"
            disabled={isDeleting}
            onClick={onCancel}
            className="chat-win__modal-close"
          >
            ×
          </button>
        </div>

        <div className="chat-win__modal-body">
          <div className="chat-win__modal-preview">
            <div className="chat-win__modal-preview-label">Message preview</div>
            <div className="chat-win__modal-preview-text">{deleteTarget.message}</div>
          </div>
        </div>

        <div className="chat-win__modal-footer">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="chat-win__modal-cancel"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void onConfirm()}
            className="chat-win__modal-confirm"
          >
            {isDeleting ? "Deleting..." : "Delete message"}
          </button>
        </div>
      </div>
    </div>
  );
}
