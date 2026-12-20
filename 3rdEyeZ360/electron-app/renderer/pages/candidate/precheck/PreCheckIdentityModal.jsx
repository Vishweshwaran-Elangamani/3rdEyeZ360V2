import React from "react";

export function PreCheckIdentityModal({
  open,
  modalVideoRef,
  identityState,
  identityMessage,
  onClose,
}) {
  if (!open) return null;

  const isAlert = identityState === "adjust" || identityState === "error";

  return (
    <div role="dialog" aria-modal="true" className="precheck__modal-backdrop">
      <div className="precheck__modal-card">
        <div className="precheck__modal-head">
          <div>
            <b className="precheck__modal-title">Automatic identity capture</b>
            <div className="precheck__modal-sub">
              Follow the live suggestion. Capture is automatic.
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close identity capture">
            ×
          </button>
        </div>

        <div className="precheck__modal-stage">
          <video ref={modalVideoRef} autoPlay muted playsInline className="precheck__modal-video" />
          <div
            className={`precheck__modal-oval ${
              isAlert ? "precheck__modal-oval--danger" : "precheck__modal-oval--warning"
            }`}
            aria-hidden="true"
          />
          <div className="precheck__modal-caption">
            {identityState === "storing" ? "Verifying and storing photo..." : identityMessage}
          </div>
        </div>
      </div>
    </div>
  );
}
