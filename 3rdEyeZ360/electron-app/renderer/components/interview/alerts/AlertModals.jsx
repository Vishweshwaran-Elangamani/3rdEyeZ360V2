import React from "react";

export function AlertModals({
  previewSrc,
  onClosePreview,
  rejectModalViolation,
  rejectReason,
  onRejectReasonChange,
  onCloseReject,
  onConfirmReject,
  busy,
}) {
  return (
    <>
      {previewSrc ? (
        <div
          className="iv-alerts__preview-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClosePreview();
          }}
        >
          <div className="iv-alerts__preview-card">
            <div className="iv-alerts__preview-head">
              <b className="iv-alerts__preview-title">Violation Evidence</b>
              <button
                type="button"
                onClick={onClosePreview}
                className="iv-alerts__preview-close"
              >
                Close
              </button>
            </div>
            <img src={previewSrc} alt="Violation evidence full view" className="iv-alerts__preview-img" />
          </div>
        </div>
      ) : null}

      {rejectModalViolation ? (
        <div
          className="iv-alerts__reject-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) onCloseReject();
          }}
        >
          <div className="iv-alerts__reject-card">
            <h3 className="iv-alerts__reject-title">Reject Violation Evidence</h3>
            <p className="iv-alerts__reject-sub">
              Provide a short reason for dismissing this violation.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(event) => onRejectReasonChange(event.target.value)}
              placeholder="e.g. False positive"
              className="iv-alerts__reject-input"
            />
            <div className="iv-alerts__reject-actions">
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={onCloseReject}
                className="iv-alerts__cancel-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busy) || !rejectReason.trim()}
                onClick={onConfirmReject}
                className="iv-alerts__confirm-reject-btn"
              >
                Reject Evidence
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
