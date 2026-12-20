import React from "react";
import { TempCameraSection } from "./TempCameraSection";
import { TempResumeSection } from "./TempResumeSection";
import { TempDetailsSection } from "./TempDetailsSection";
import "../../../styles/temporary-candidate/TempProfileSetupModal.css";

export default function TempProfileSetupModal({
  theme,
  active,
  accessToken,
  closeSetup,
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
  setPhotoError,
  startCamera,
  stopCamera,
  captureAndValidate,
  saving,
  resumeFile,
  setResumeFile,
  resumeError,
  setResumeError,
  resumeInputRef,
  handleResumeChange,
  dateOfBirth,
  setDateOfBirth,
  dobError,
  setDobError,
  todayIso,
  session,
  setSession,
  setupLocation,
  setSetupLocation,
  bypassLocation,
  setBypassLocation,
  completeSetup,
}) {
  if (!active) return null;

  const canSave =
    Boolean(capturedImage) &&
    Boolean(resumeFile || active.has_resume) &&
    Boolean(dateOfBirth) &&
    Boolean(session) &&
    Boolean(setupLocation || bypassLocation) &&
    !saving;

  const footerHint = !capturedImage
    ? "Capture & validate your photo to continue."
    : !resumeFile && !active.has_resume
      ? "Upload your resume (PDF format required)."
      : !dateOfBirth
        ? "Enter your date of birth."
        : !session
          ? "Select an available session slot."
          : !setupLocation && !bypassLocation
            ? "Confirm your location (or enable dev bypass)."
            : "All required details are ready.";

  return (
    <div className="tc-modal__backdrop">
      <section className="tc-modal">
        <div className="tc-modal__header">
          <div className="tc-modal__header-glow" aria-hidden="true" />
          <div className="tc-modal__header-copy">
            <div className="tc-modal__eyebrow">
              Profile Setup · {active.interview?.name || "Interview"}
            </div>
            <h2 className="tc-modal__title">Complete your interview profile</h2>
          </div>
          <button
            type="button"
            onClick={closeSetup}
            aria-label="Close setup modal"
            className="tc-modal__close-btn"
          >
            ×
          </button>
        </div>

        <div className="tc-modal__body">
          <div className="tc-modal__grid">
            <div className="tc-modal__left-col">
              <TempCameraSection
                capturedImage={capturedImage}
                setCapturedImage={setCapturedImage}
                cameraOpen={cameraOpen}
                setCameraOpen={setCameraOpen}
                cameraReady={cameraReady}
                canAccept={canAccept}
                videoRef={videoRef}
                canvasRef={canvasRef}
                liveValidation={liveValidation}
                photoStatus={photoStatus}
                setPhotoStatus={setPhotoStatus}
                photoError={photoError}
                startCamera={startCamera}
                stopCamera={stopCamera}
                captureAndValidate={captureAndValidate}
                saving={saving}
              />

              <TempResumeSection
                active={active}
                resumeFile={resumeFile}
                setResumeFile={setResumeFile}
                resumeError={resumeError}
                setResumeError={setResumeError}
                resumeInputRef={resumeInputRef}
                handleResumeChange={handleResumeChange}
              />
            </div>

            <TempDetailsSection
              theme={theme}
              active={active}
              accessToken={accessToken}
              dateOfBirth={dateOfBirth}
              setDateOfBirth={setDateOfBirth}
              dobError={dobError}
              setDobError={setDobError}
              todayIso={todayIso}
              session={session}
              setSession={setSession}
              setSetupLocation={setSetupLocation}
              bypassLocation={bypassLocation}
              setBypassLocation={setBypassLocation}
              setPhotoError={setPhotoError}
            />
          </div>
        </div>

        <div className="tc-modal__footer">
          <div className="tc-modal__footer-hint">{footerHint}</div>
          <div className="tc-modal__footer-actions">
            <button
              type="button"
              onClick={closeSetup}
              disabled={saving}
              className="tc-modal__cancel-btn"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={completeSetup}
              className="tc-modal__save-btn"
            >
              {saving ? "Saving..." : "Save Profile & Session"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
