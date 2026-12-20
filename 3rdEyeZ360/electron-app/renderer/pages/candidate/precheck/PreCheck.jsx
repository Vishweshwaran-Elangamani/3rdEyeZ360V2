import React, { useCallback, useMemo, useState } from "react";
import { useTheme } from "../../../utils/theme";
import { BackButton, LogoutButton, ThemeToggle } from "./PreCheckUI";
import { buildPreCheckExamView } from "./preCheckUtils";
import { usePreCheckDevices } from "./usePreCheckDevices";
import { usePreCheckBiometrics } from "./usePreCheckBiometrics";
import { PreCheckCameraCard } from "./PreCheckCameraCard";
import { PreCheckSidebar } from "./PreCheckSidebar";
import { PreCheckIdentityModal } from "./PreCheckIdentityModal";
import "../../../styles/candidate/PreCheck.css";

export default function PreCheck({
  exam,
  accessToken,
  onPass,
  onLogout,
  onBack,
  reuseExistingSetup = false,
  interviewAssignmentId = null,
  interviewProfilePictureUrl = "",
}) {
  const { theme, toggleTheme } = useTheme();
  const [precheckError, setPrecheckError] = useState("");

  const isInterview = useMemo(
    () =>
      Boolean(
        interviewAssignmentId ||
          String(exam?.source_type || "").toUpperCase() === "INTERVIEW" ||
          String(exam?.examid || exam?.examId || exam?.exam_id || "")
            .toUpperCase()
            .startsWith("INTEX-") ||
          String(exam?.assessmentid || exam?.assessmentId || exam?.assessment_id || "")
            .toUpperCase()
            .startsWith("INTASM-"),
      ),
    [exam, interviewAssignmentId],
  );

  const examView = useMemo(
    () => buildPreCheckExamView(exam, isInterview, interviewAssignmentId),
    [exam, isInterview, interviewAssignmentId],
  );

  const devices = usePreCheckDevices();
  const allPassed = Object.values(devices.checks).every((value) => value === true);

  const biometrics = usePreCheckBiometrics({
    assessmentId: examView.assessmentid,
    accessToken,
    isInterview,
    interviewAssignmentId,
    interviewProfilePictureUrl,
    allPassed,
    videoRef: devices.videoRef,
    streamRef: devices.streamRef,
    setPrecheckError,
  });

  const voiceBypassed = import.meta.env.DEV && biometrics.voiceEnabled === false;
  const voiceComplete =
    reuseExistingSetup || voiceBypassed || biometrics.voiceState === "passed";
  const identityComplete = biometrics.identityReference?.status === "VALIDATED";
  const canContinue = allPassed && identityComplete && voiceComplete && !devices.running;

  const { stopDeviceMedia } = devices;
  const { stopBiometricMedia } = biometrics;

  const handleBack = useCallback(() => {
    stopDeviceMedia();
    stopBiometricMedia();
    if (typeof onBack === "function") {
      onBack();
      return;
    }
    try {
      localStorage.setItem("app-screen", "dashboard");
      window.dispatchEvent(new CustomEvent("app-navigate", { detail: { screen: "dashboard" } }));
      window.location.reload();
      return;
    } catch (error) {
      console.warn("app-screen fallback failed:", error);
    }
    if (window.history?.length > 1) window.history.back();
  }, [onBack, stopDeviceMedia, stopBiometricMedia]);

  const handleContinue = () => {
    setPrecheckError("");
    if (devices.running) {
      setPrecheckError("Wait for the system checks to finish.");
      return;
    }
    if (!allPassed) {
      setPrecheckError("Camera, microphone, and connection checks must pass.");
      return;
    }
    if (!identityComplete) {
      setPrecheckError("Capture and validate the identity photo before continuing.");
      return;
    }
    if (!voiceComplete) {
      setPrecheckError(
        'Finish the voice recording, or switch "Enabled" to "Bypassed" in development mode.',
      );
      return;
    }
    if (typeof onPass !== "function") {
      setPrecheckError("Unable to open Instructions because navigation is unavailable.");
      return;
    }

    onPass({
      referencePhoto: biometrics.identityReference?.referencePhoto || null,
      photoCapturedAt: biometrics.identityReference.photoCapturedAt,
      identityReference: biometrics.identityReference,
      voiceSample: voiceBypassed ? null : biometrics.voiceSample,
      voiceSampleMimeType: voiceBypassed ? null : biometrics.voiceSample?.type || null,
      voiceRecordedAt: biometrics.voiceState === "passed" ? new Date().toISOString() : null,
      voiceValidationBypassed: voiceBypassed,
      voice_validation_bypassed: voiceBypassed,
      temporary: true,
    });
  };

  const hasAnyFailure = Object.values(devices.checks).some((value) => value === false);
  const completedChecks = Object.values(devices.checks).filter((value) => value !== null).length;
  const totalChecks = 3;
  const progressPct = (completedChecks / totalChecks) * 100;

  const overallLabel = devices.running
    ? "Running system checks"
    : allPassed
      ? "All systems ready"
      : hasAnyFailure
        ? "Some checks need attention"
        : "Ready to verify";
  const overallTone = devices.running
    ? "warning"
    : allPassed
      ? "success"
      : hasAnyFailure
        ? "danger"
        : "accent";

  return (
    <div data-theme={theme} className="precheck">
      <div className="precheck__blob precheck__blob--primary" aria-hidden="true" />
      <div className="precheck__blob precheck__blob--secondary" aria-hidden="true" />

      <header className="precheck__header">
        <div className="precheck__header-left">
          <BackButton onClick={handleBack} disabled={devices.running} />
          <div className="precheck__header-sep" />
          <div className="precheck__header-titles">
            <span className="precheck__header-title">System Precheck</span>
            <span className="precheck__header-subtitle">Step 1 of 2 · Verify Setup</span>
          </div>
        </div>

        <div className="precheck__header-right">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <LogoutButton onLogout={onLogout} />
        </div>
      </header>

      <div className="precheck__scroll">
        <div className="precheck__container">
          <div className="precheck__grid">
            <PreCheckCameraCard
              isInterview={isInterview}
              videoRef={devices.videoRef}
              checks={devices.checks}
              running={devices.running}
              allPassed={allPassed}
              hasAnyFailure={hasAnyFailure}
              completedChecks={completedChecks}
              totalChecks={totalChecks}
              progressPct={progressPct}
              overallLabel={overallLabel}
              overallTone={overallTone}
              biometrics={biometrics}
              precheckError={precheckError}
              canContinue={canContinue}
              onRetry={devices.startChecks}
              onContinue={handleContinue}
            />
            <PreCheckSidebar examView={examView} isInterview={isInterview} />
          </div>
        </div>
      </div>

      <PreCheckIdentityModal
        open={biometrics.identityOpen}
        modalVideoRef={biometrics.modalVideoRef}
        identityState={biometrics.identityState}
        identityMessage={biometrics.identityMessage}
        onClose={biometrics.closeIdentityModal}
      />
    </div>
  );
}
