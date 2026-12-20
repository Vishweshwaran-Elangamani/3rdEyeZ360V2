import React from "react";
import { CheckItem } from "./PreCheckUI";
import { VOICE_PARAGRAPH, VOICE_PARAGRAPH_INTERVIEW } from "./preCheckUtils";

const CORNERS = ["tl", "tr", "bl", "br"];

export function PreCheckCameraCard({
  isInterview,
  videoRef,
  checks,
  running,
  allPassed,
  hasAnyFailure,
  completedChecks,
  totalChecks,
  progressPct,
  overallLabel,
  overallTone,
  biometrics,
  precheckError,
  canContinue,
  onRetry,
  onContinue,
}) {
  const voiceStatusText =
    biometrics.voiceState === "recording"
      ? "Recording for 20 seconds..."
      : biometrics.voiceState === "passed"
        ? "Voice sample recorded."
        : biometrics.voiceState === "bypassed"
          ? "Voice bypassed in development."
          : "Record when the identity photo is ready.";

  const isVoicePositive =
    biometrics.voiceState === "passed" || biometrics.voiceState === "bypassed";

  return (
    <div className="precheck__card precheck__card--main">
      <div className="precheck__card-accent" aria-hidden="true" />

      <div>
        <div className={`precheck__status-pill precheck__status-pill--${overallTone}`}>
          <span
            className={`precheck__dot ${running ? "precheck__dot--pulse" : ""}`}
            aria-hidden="true"
          />
          {overallLabel}
        </div>
        <h1 className="precheck__heading">Let&apos;s verify your setup</h1>
        <p className="precheck__subtitle">
          We need to confirm your camera, microphone, and internet connection are working before you
          enter the {isInterview ? "interview room" : "exam hall"}.
        </p>
      </div>

      <div className="precheck__camera-box">
        <video ref={videoRef} autoPlay muted playsInline className="precheck__video" />

        {checks.camera === true ? (
          <div className="precheck__camera-hud" aria-hidden="true">
            <div className="precheck__scanline" />
            {CORNERS.map((corner) => (
              <div key={corner} className={`precheck__corner precheck__corner--${corner}`} />
            ))}
          </div>
        ) : null}

        <div className="precheck__live-badge">
          <span
            className={`precheck__live-dot ${
              checks.camera === true ? "precheck__live-dot--on" : "precheck__live-dot--off"
            }`}
            aria-hidden="true"
          />
          {checks.camera === true ? "Live" : checks.camera === false ? "Offline" : "Standby"}
        </div>

        {checks.camera !== true ? (
          <div className="precheck__camera-overlay">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.7">
              <path d="M23 7l-7 5 7 5V7z" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
            </svg>
            <div className="precheck__camera-overlay-text">
              {checks.camera === null ? "Requesting camera access..." : "Camera unavailable"}
            </div>
          </div>
        ) : null}
      </div>

      <div>
        <div className="precheck__progress-head">
          <span className="precheck__progress-label">Diagnostic Checks</span>
          <span className="precheck__progress-count">
            {completedChecks} / {totalChecks}
          </span>
        </div>
        <div className="precheck__progress-track">
          <div
            className="progress-fill precheck__progress-bar"
            style={{ "--progress": `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="precheck__checks-list">
        <CheckItem label="Camera" status={checks.camera} iconKey="camera" index={0} />
        <CheckItem label="Microphone" status={checks.microphone} iconKey="camera" index={1} />
        <CheckItem
          label="Internet Connection"
          status={checks.internet}
          iconKey="internet"
          index={2}
        />
      </div>

      <div className="precheck__biometric-grid">
        <div className="precheck__biometric-card">
          <b>Identity photo</b>
          <div
            className={`precheck__biometric-msg ${
              biometrics.identityState === "passed" ? "precheck__biometric-msg--ok" : ""
            }`}
          >
            {biometrics.identityMessage}
          </div>
          {biometrics.identityReference?.referencePhoto ? (
            <img
              src={biometrics.identityReference.referencePhoto}
              alt="Identity reference"
              className="precheck__ref-photo"
            />
          ) : null}
          {biometrics.identityReferenceReused ? (
            <div className="precheck__reused-pill">
              {isInterview
                ? "Already captured for this interview"
                : "Already captured for this assessment"}
            </div>
          ) : null}
          <button
            type="button"
            disabled={
              !allPassed || biometrics.identityReferenceLoading || biometrics.identityReferenceReused
            }
            onClick={biometrics.openIdentityModal}
            className="precheck__capture-btn"
          >
            {biometrics.identityReferenceLoading
              ? "Checking existing photo..."
              : biometrics.identityReferenceReused
                ? "Photo already captured"
                : biometrics.identityReference
                  ? "Retake photo"
                  : "Start automatic capture"}
          </button>
        </div>

        <div className="precheck__biometric-card">
          <div className="precheck__voice-head">
            <b>Voice paragraph</b>
            {import.meta.env.DEV ? (
              <button type="button" onClick={biometrics.toggleVoice}>
                {biometrics.voiceEnabled ? "Enabled" : "Bypassed"}
              </button>
            ) : null}
          </div>
          <p className="precheck__voice-copy">
            {isInterview ? VOICE_PARAGRAPH_INTERVIEW : VOICE_PARAGRAPH}
          </p>
          <div
            className={`precheck__voice-status ${
              isVoicePositive ? "precheck__voice-status--ok" : ""
            }`}
          >
            {voiceStatusText}
          </div>
          <button
            type="button"
            disabled={
              !biometrics.voiceEnabled ||
              !biometrics.identityReference ||
              biometrics.voiceState === "recording"
            }
            onClick={biometrics.recordVoice}
            className="precheck__voice-btn"
          >
            {biometrics.voiceState === "recording" ? "Recording..." : "Record paragraph"}
          </button>
        </div>
      </div>

      {precheckError ? (
        <div className="precheck__error" role="alert">
          {precheckError}
        </div>
      ) : null}

      {!running && hasAnyFailure ? (
        <div className="precheck__warning">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="precheck__icon-shrink">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <span>Some checks did not pass. You can retry.</span>
        </div>
      ) : null}

      <div className="precheck__actions">
        {!running ? (
          <button type="button" onClick={onRetry} className="precheck__retry-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Retry
          </button>
        ) : null}

        <button
          type="button"
          onClick={onContinue}
          disabled={!canContinue}
          aria-disabled={!canContinue}
          className={`cta-shine precheck__continue-btn ${
            running ? "precheck__continue-btn--running" : ""
          } ${canContinue ? "precheck__continue-btn--ready" : ""}`}
        >
          <span className="precheck__continue-inner">
            Continue to Instructions
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </span>
        </button>
      </div>
    </div>
  );
}
