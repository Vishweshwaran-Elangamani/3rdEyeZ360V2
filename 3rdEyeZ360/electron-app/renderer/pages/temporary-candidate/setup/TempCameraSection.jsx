import React from "react";

export function TempCameraSection({
  capturedImage,
  setCapturedImage,
  cameraOpen,
  setCameraOpen,
  cameraReady,
  canAccept,
  videoRef,
  canvasRef,
  liveValidation,
  photoStatus,
  setPhotoStatus,
  photoError,
  startCamera,
  stopCamera,
  captureAndValidate,
  saving,
}) {
  const captureDisabled = !cameraReady || !canAccept || saving;

  return (
    <>
      <div className="tc-modal__section-label">1. Profile Photo Verification *</div>

      {!capturedImage ? (
        <div className="tc-modal__cam-stage">
          {cameraOpen ? (
            <>
              <video ref={videoRef} autoPlay muted playsInline className="tc-modal__video" />
              <div className="tc-modal__oval-layer">
                <div
                  className={`tc-modal__oval ${canAccept ? "tc-modal__oval--ready" : ""}`}
                />
                <div className="tc-modal__oval-hint">Fit your complete face inside the oval</div>
              </div>
            </>
          ) : (
            <div className="tc-modal__cam-empty">
              <div className="tc-modal__cam-icon">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </div>
              <b className="tc-modal__cam-title">Camera photo required</b>
              <span className="tc-modal__cam-copy">
                Only one clearly visible face is allowed. Allow camera access when prompted.
              </span>
            </div>
          )}
          <canvas ref={canvasRef} className="tc-modal__hidden" />
        </div>
      ) : (
        <div className="tc-modal__preview-box">
          <img src={capturedImage} alt="Validated profile preview" className="tc-modal__preview-img" />
          <div className="tc-modal__preview-ok">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Photo passed face validation
          </div>
        </div>
      )}

      {cameraOpen ? (
        <div
          className={`tc-modal__live-msg ${
            canAccept ? "tc-modal__live-msg--ok" : "tc-modal__live-msg--warn"
          }`}
        >
          {liveValidation}
        </div>
      ) : null}

      {photoStatus ? <div className="tc-modal__status-msg">{photoStatus}</div> : null}

      {photoError ? (
        <div className="tc-modal__error-msg" role="alert">
          {photoError}
        </div>
      ) : null}

      {!capturedImage ? (
        <div className="tc-modal__btn-row">
          {!cameraOpen ? (
            <button type="button" onClick={startCamera} className="tc-modal__primary-btn">
              Open Camera
            </button>
          ) : (
            <button
              type="button"
              disabled={captureDisabled}
              onClick={captureAndValidate}
              className="tc-modal__capture-btn"
            >
              {saving ? "Checking photo..." : "Capture and Validate"}
            </button>
          )}
          {cameraOpen ? (
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setCameraOpen(false);
                setPhotoStatus("");
              }}
              className="tc-modal__ghost-btn"
            >
              Turn Camera Off
            </button>
          ) : null}
        </div>
      ) : (
        <div className="tc-modal__btn-row">
          <button
            type="button"
            onClick={() => {
              setCapturedImage("");
              setPhotoStatus("");
              void startCamera();
            }}
            className="tc-modal__retake-btn"
          >
            Retake Photo
          </button>
        </div>
      )}
    </>
  );
}
