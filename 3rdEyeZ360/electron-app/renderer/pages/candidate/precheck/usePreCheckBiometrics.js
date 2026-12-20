import { useCallback, useEffect, useRef, useState } from "react";
import { validateFaceReferenceFrame } from "../../../services/api/candidateApi";
import { IDENTITY_STABLE_FRAMES, readStoredToken } from "./preCheckUtils";
import {
  loadOrMigrateIdentityReference,
  persistValidatedIdentityPhoto,
  waitForModalVideoReady,
} from "./identityReferenceHelper";
import { usePreCheckVoice } from "./usePreCheckVoice";

export function usePreCheckBiometrics({
  assessmentId,
  accessToken,
  isInterview,
  interviewAssignmentId,
  interviewProfilePictureUrl,
  allPassed,
  videoRef,
  streamRef,
  setPrecheckError,
}) {
  const mountedRef = useRef(true);
  const captureCanvasRef = useRef(null);
  const modalVideoRef = useRef(null);
  const modalStreamRef = useRef(null);
  const captureTimerRef = useRef(null);
  const captureBusyRef = useRef(false);
  const stableRef = useRef(0);

  const [identityOpen, setIdentityOpen] = useState(false);
  const [identityState, setIdentityState] = useState("idle");
  const [identityMessage, setIdentityMessage] = useState("Complete system checks first.");
  const [identityReference, setIdentityReference] = useState(null);
  const [identityReferenceLoading, setIdentityReferenceLoading] = useState(true);
  const [identityReferenceReused, setIdentityReferenceReused] = useState(false);

  const voice = usePreCheckVoice({ streamRef, setPrecheckError });
  const { stopVoiceTimer } = voice;

  const closeIdentityModal = useCallback(() => {
    if (captureTimerRef.current) {
      window.clearInterval(captureTimerRef.current);
      captureTimerRef.current = null;
    }
    captureBusyRef.current = false;
    stableRef.current = 0;

    if (modalStreamRef.current) {
      modalStreamRef.current.getTracks().forEach((track) => track.stop());
      modalStreamRef.current = null;
    }
    if (modalVideoRef.current) {
      try {
        modalVideoRef.current.pause();
        modalVideoRef.current.srcObject = null;
      } catch (error) {
        console.warn("Unable to clear identity capture camera:", error);
      }
    }
    setIdentityOpen(false);
  }, []);

  const stopBiometricMedia = useCallback(() => {
    closeIdentityModal();
    stopVoiceTimer();
  }, [closeIdentityModal, stopVoiceTimer]);

  const loadExistingIdentityReference = useCallback(async () => {
    const token = accessToken || readStoredToken();
    if (!assessmentId || assessmentId === "—" || !token) {
      if (mountedRef.current) setIdentityReferenceLoading(false);
      return null;
    }
    if (mountedRef.current) setIdentityReferenceLoading(true);
    try {
      const outcome = await loadOrMigrateIdentityReference({
        assessmentId,
        token,
        interviewAssignmentId,
        interviewProfilePictureUrl,
      });
      if (!mountedRef.current) return null;
      if (outcome.status === "non_embedded_photo") {
        setIdentityMessage(outcome.message);
        return null;
      }
      if (outcome.status === "found") {
        setIdentityReference(outcome.reference);
        setIdentityReferenceReused(true);
        setIdentityState("passed");
        setIdentityMessage(
          isInterview
            ? "Identity photo already captured for this interview. The existing reference will be reused."
            : "Identity photo already captured for this assessment. The existing reference will be reused.",
        );
        return outcome.reference;
      }
      return null;
    } catch (error) {
      console.warn("Unable to load existing identity reference:", error);
      return null;
    } finally {
      if (mountedRef.current) setIdentityReferenceLoading(false);
    }
  }, [accessToken, assessmentId, interviewAssignmentId, interviewProfilePictureUrl, isInterview]);

  useEffect(() => {
    mountedRef.current = true;
    const loadTimer = window.setTimeout(() => {
      void loadExistingIdentityReference();
    }, 0);
    return () => {
      window.clearTimeout(loadTimer);
      mountedRef.current = false;
      stopBiometricMedia();
    };
  }, [loadExistingIdentityReference, stopBiometricMedia]);

  const captureImage = useCallback(() => {
    const video = modalVideoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
      throw new Error("The capture camera is not ready.");
    }
    const canvas =
      captureCanvasRef.current || (captureCanvasRef.current = document.createElement("canvas"));
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to read the camera image.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.92);
  }, []);

  const checkIdentityFrame = useCallback(async () => {
    const modalVideo = modalVideoRef.current;
    if (
      captureBusyRef.current ||
      !modalVideo ||
      modalVideo.readyState < 2 ||
      modalVideo.videoWidth <= 0 ||
      modalVideo.videoHeight <= 0
    ) {
      return;
    }

    captureBusyRef.current = true;
    try {
      const image = captureImage();
      const validation = await validateFaceReferenceFrame(image);
      const result = validation.data || {};

      if (!validation.ok) {
        const serverDetail = typeof result?.detail === "object" ? result.detail : result;
        throw new Error(
          serverDetail?.candidate_action ||
            serverDetail?.message ||
            (typeof result?.detail === "string" ? result.detail : null) ||
            `Reference validation failed with status ${validation.status}.`,
        );
      }

      const detail = String(result?.detail || "").toLowerCase();
      if (!(result?.accepted === true && detail === "reference_face_ok")) {
        stableRef.current = 0;
        setIdentityState("adjust");
        setIdentityMessage(
          result?.candidate_action ||
            result?.message ||
            "Place the complete face inside the oval and hold still.",
        );
        return;
      }

      stableRef.current += 1;
      setIdentityState("checking");
      setIdentityMessage(
        `Good position and image quality. Hold still (${stableRef.current}/${IDENTITY_STABLE_FRAMES}).`,
      );
      if (stableRef.current < IDENTITY_STABLE_FRAMES) return;

      if (captureTimerRef.current) {
        window.clearInterval(captureTimerRef.current);
        captureTimerRef.current = null;
      }

      setIdentityState("storing");
      setIdentityMessage("Photo is valid. Verifying and storing it...");

      const token = accessToken || readStoredToken();
      if (!token) throw new Error("Authenticated session token was not provided to PreCheck.");

      const capturedAt = new Date().toISOString();
      const { stored, referencePhoto } = await persistValidatedIdentityPhoto({
        assessmentId,
        token,
        image,
        capturedAt,
        validationResult: result,
        interviewAssignmentId,
        interviewProfilePictureUrl,
      });

      setIdentityReferenceReused(stored?.existing === true);
      setIdentityReference({
        referencePhoto,
        photoCapturedAt: stored.captured_at || capturedAt,
        referenceId: stored.reference_id || stored.referenceid,
        referenceObject: stored.evidence_object || stored.evidenceobject,
        referenceBucket: stored.evidence_bucket || stored.evidencebucket,
        status: "VALIDATED",
        validation: stored.validation || result,
      });
      setIdentityState("passed");
      setIdentityMessage(
        "Identity photo is valid and stored. Review it below or choose Retake photo.",
      );
      closeIdentityModal();
    } catch (error) {
      stableRef.current = 0;
      setIdentityState("error");
      setIdentityMessage(
        error?.message || "Photo validation failed. Close the window and retry.",
      );
      if (captureTimerRef.current) {
        window.clearInterval(captureTimerRef.current);
        captureTimerRef.current = null;
      }
    } finally {
      captureBusyRef.current = false;
    }
  }, [
    accessToken,
    assessmentId,
    captureImage,
    closeIdentityModal,
    interviewAssignmentId,
    interviewProfilePictureUrl,
  ]);

  const openIdentityModal = useCallback(async () => {
    if (identityReferenceReused) {
      setPrecheckError(
        isInterview
          ? "Identity photo is already captured for this interview and will be reused."
          : "Identity photo is already captured for this assessment and will be reused.",
      );
      return;
    }
    if (!allPassed) {
      setPrecheckError("Complete the camera, microphone, and connection checks first.");
      return;
    }

    const sourceTrack = streamRef.current?.getVideoTracks?.()[0];
    const primaryVideo = videoRef.current;
    if (!sourceTrack || sourceTrack.readyState !== "live") {
      setPrecheckError("The camera stream is unavailable. Retry the checks.");
      return;
    }
    if (
      !primaryVideo ||
      primaryVideo.readyState < 2 ||
      primaryVideo.videoWidth <= 0 ||
      primaryVideo.videoHeight <= 0
    ) {
      setPrecheckError(
        "Wait until the main live camera preview appears, then start automatic capture.",
      );
      return;
    }

    if (captureTimerRef.current) {
      window.clearInterval(captureTimerRef.current);
      captureTimerRef.current = null;
    }
    if (modalStreamRef.current) {
      modalStreamRef.current.getTracks().forEach((track) => track.stop());
      modalStreamRef.current = null;
    }

    setPrecheckError("");
    stableRef.current = 0;
    captureBusyRef.current = false;
    setIdentityReference(null);
    setIdentityState("checking");
    setIdentityMessage("Starting the camera preview...");
    setIdentityOpen(true);

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const modalVideo = modalVideoRef.current;
    if (!modalVideo) {
      setIdentityState("error");
      setIdentityMessage("The capture window could not initialize. Close and retry.");
      return;
    }

    const clonedTrack = sourceTrack.clone();
    const clonedStream = new MediaStream([clonedTrack]);
    modalStreamRef.current = clonedStream;
    modalVideo.srcObject = clonedStream;

    try {
      await waitForModalVideoReady(modalVideo);
      await modalVideo.play();
      setIdentityMessage("Move the complete face inside the oval and look directly at the camera.");
      window.setTimeout(() => void checkIdentityFrame(), 150);
      captureTimerRef.current = window.setInterval(() => void checkIdentityFrame(), 1100);
    } catch (error) {
      clonedTrack.stop();
      modalStreamRef.current = null;
      modalVideo.srcObject = null;
      setIdentityState("error");
      setIdentityMessage(error?.message || "The camera preview is unavailable. Close and retry.");
    }
  }, [
    allPassed,
    checkIdentityFrame,
    identityReferenceReused,
    isInterview,
    setPrecheckError,
    streamRef,
    videoRef,
  ]);

  return {
    modalVideoRef,
    identityOpen,
    identityState,
    identityMessage,
    identityReference,
    identityReferenceLoading,
    identityReferenceReused,
    openIdentityModal,
    closeIdentityModal,
    stopBiometricMedia,
    voiceEnabled: voice.voiceEnabled,
    voiceState: voice.voiceState,
    voiceSample: voice.voiceSample,
    toggleVoice: voice.toggleVoice,
    recordVoice: voice.recordVoice,
  };
}
