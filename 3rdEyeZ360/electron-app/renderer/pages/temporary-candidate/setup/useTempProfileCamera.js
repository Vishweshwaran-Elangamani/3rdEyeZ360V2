import { useCallback, useEffect, useRef, useState } from "react";
import { validateTempFaceReferenceFrame } from "../../../services/api/temporaryCandidateApi";

export function useTempProfileCamera({ videoRef, canvasRef, setSaving }) {
  const streamRef = useRef(null);
  const validationTimerRef = useRef(null);
  const validationBusyRef = useRef(false);
  const stableFramesRef = useRef(0);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [liveValidation, setLiveValidation] = useState("Move your complete face inside the oval.");
  const [canAccept, setCanAccept] = useState(false);
  const [capturedImage, setCapturedImage] = useState("");
  const [photoStatus, setPhotoStatus] = useState("");
  const [photoError, setPhotoError] = useState("");

  const stopCamera = useCallback(() => {
    if (validationTimerRef.current) {
      window.clearInterval(validationTimerRef.current);
      validationTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, [videoRef]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCamera = useCallback(async () => {
    setPhotoError("");
    setPhotoStatus("Requesting camera permission...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch (error) {
      setPhotoStatus("");
      setPhotoError(
        error.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in Windows and try again."
          : "Unable to access the camera. Check that it is connected and not being used by another app.",
      );
    }
  }, []);

  useEffect(() => {
    if (!cameraOpen || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    video
      .play()
      .then(() => {
        setCameraReady(true);
        setPhotoStatus("Center your face and look directly at the camera.");
      })
      .catch(() => setPhotoError("Could not start the camera preview. Please retry."));
  }, [cameraOpen, videoRef]);

  const validateLiveFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (
      validationBusyRef.current ||
      !cameraReady ||
      !video ||
      !canvas ||
      video.readyState < 2 ||
      !video.videoWidth
    ) {
      return;
    }

    validationBusyRef.current = true;
    try {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Unable to inspect camera frame.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = canvas.toDataURL("image/jpeg", 0.78);

      const validation = await validateTempFaceReferenceFrame(frame);
      const result = validation.data || {};
      if (!validation.ok) {
        throw new Error(
          result?.candidate_action || result?.message || "Face validation service unavailable.",
        );
      }

      const accepted =
        result?.accepted === true &&
        String(result?.detail || "").toLowerCase() === "reference_face_ok";

      if (!accepted) {
        stableFramesRef.current = 0;
        setCanAccept(false);
        setLiveValidation(
          result?.candidate_action ||
            result?.message ||
            "Move your complete face inside the oval. Check your lighting.",
        );
      } else {
        stableFramesRef.current += 1;
        if (stableFramesRef.current >= 3) {
          setCanAccept(true);
          setLiveValidation("✓ Face position and lighting are good. You can accept your photo.");
        } else {
          setCanAccept(false);
          setLiveValidation(`Face detected. Hold still... (${stableFramesRef.current}/3)`);
        }
      }
    } catch (error) {
      stableFramesRef.current = 0;
      setCanAccept(false);
      setLiveValidation(error.message || "Unable to validate your face. Please try again.");
    } finally {
      validationBusyRef.current = false;
    }
  }, [cameraReady, canvasRef, videoRef]);

  useEffect(() => {
    if (!cameraOpen || !cameraReady) return undefined;
    stableFramesRef.current = 0;
    const initTimer = window.setTimeout(() => {
      setCanAccept(false);
      setLiveValidation("Move your complete face inside the oval.");
      void validateLiveFrame();
    }, 0);
    validationTimerRef.current = window.setInterval(() => void validateLiveFrame(), 1100);

    return () => {
      window.clearTimeout(initTimer);
      if (validationTimerRef.current) {
        window.clearInterval(validationTimerRef.current);
        validationTimerRef.current = null;
      }
    };
  }, [cameraOpen, cameraReady, validateLiveFrame]);

  const captureAndValidate = useCallback(async () => {
    if (!canAccept) {
      setPhotoError(
        "Please position your face inside the oval and wait until live validation passes.",
      );
      return;
    }
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth) {
      setPhotoError("Camera is not ready yet. Wait for the preview and try again.");
      return;
    }

    setSaving(true);
    setPhotoError("");
    setPhotoStatus("Capturing and checking your photo...");
    try {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not capture the camera image.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = canvas.toDataURL("image/jpeg", 0.92);

      const validation = await validateTempFaceReferenceFrame(imageData);
      const result = validation.data || {};
      if (!validation.ok) {
        const detail = typeof result.detail === "object" ? result.detail : result;
        throw new Error(
          detail?.candidate_action ||
            detail?.message ||
            (typeof result.detail === "string"
              ? result.detail
              : "Face validation service failed."),
        );
      }
      if (
        result.accepted !== true ||
        String(result.detail || "").toLowerCase() !== "reference_face_ok"
      ) {
        throw new Error(
          result.candidate_action ||
            result.message ||
            "Photo not accepted. Make sure only your face is visible, well lit, and clearly inside the frame.",
        );
      }

      setCapturedImage(imageData);
      setPhotoStatus("Photo accepted. Select an available session, then complete setup.");
      stopCamera();
      setCameraOpen(false);
    } catch (error) {
      setPhotoStatus("");
      setPhotoError(error.message || "Photo validation failed. Please try again.");
    } finally {
      setSaving(false);
    }
  }, [canAccept, canvasRef, setSaving, stopCamera, videoRef]);

  const resetCameraState = useCallback(() => {
    stopCamera();
    setCapturedImage("");
    setCameraOpen(false);
    setPhotoStatus("");
    setPhotoError("");
  }, [stopCamera]);

  return {
    cameraOpen,
    setCameraOpen,
    cameraReady,
    liveValidation,
    canAccept,
    capturedImage,
    setCapturedImage,
    photoStatus,
    setPhotoStatus,
    photoError,
    setPhotoError,
    startCamera,
    stopCamera,
    captureAndValidate,
    resetCameraState,
  };
}
