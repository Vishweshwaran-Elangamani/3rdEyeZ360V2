import { useCallback, useState } from "react";
import {
  fetchCandidateInterviewAssignments,
  selectTempCandidateSession,
  submitTempCandidateProfile,
  uploadTempCandidateResume,
} from "../../../services/api/temporaryCandidateApi";
import { useTempProfileCamera } from "./useTempProfileCamera";

export function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function useTempProfileSetup({ videoRef, canvasRef, onReloadAssignments }) {
  const [active, setActive] = useState(null);
  const [session, setSession] = useState("");
  const [setupLocation, setSetupLocation] = useState(null);
  const [bypassLocation, setBypassLocation] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeError, setResumeError] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [dobError, setDobError] = useState("");
  const [saving, setSaving] = useState(false);

  const camera = useTempProfileCamera({ videoRef, canvasRef, setSaving });
  const { resetCameraState, setPhotoError, setCapturedImage, stopCamera } = camera;

  const todayIso = new Date().toISOString().split("T")[0];

  const openSetup = useCallback(
    async (assignment) => {
      setActive(assignment);
      try {
        const refreshed = await fetchCandidateInterviewAssignments();
        const latest = refreshed.find((item) => item.assignment_id === assignment.assignment_id);
        if (latest) setActive(latest);
      } catch (error) {
        console.error("Unable to refresh available sessions:", error);
      }
      setSession(assignment.selected_session_id || "");
      setSetupLocation(assignment.setup_location || null);
      setBypassLocation(false);
      setResumeFile(null);
      setResumeError("");
      setDateOfBirth(assignment.date_of_birth || assignment.candidate?.date_of_birth || "");
      setDobError("");
      resetCameraState();
    },
    [resetCameraState],
  );

  const closeSetup = useCallback(() => {
    resetCameraState();
    setActive(null);
    setResumeFile(null);
    setResumeError("");
    setDateOfBirth("");
    setDobError("");
  }, [resetCameraState]);

  const handleResumeChange = useCallback((event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const ext = file.name.includes(".") ? `.${file.name.split(".").pop().toLowerCase()}` : "";
    const isPdfMime = !file.type || file.type.toLowerCase() === "application/pdf";
    if (ext !== ".pdf" || !isPdfMime) {
      setResumeError("Only PDF files (.pdf) are allowed.");
      setResumeFile(null);
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setResumeError("Resume is too large. Maximum allowed size is 5 MB.");
      setResumeFile(null);
      event.target.value = "";
      return;
    }
    setResumeError("");
    setResumeFile(file);
  }, []);

  const completeSetup = useCallback(async () => {
    if (
      !active ||
      !camera.capturedImage ||
      (!resumeFile && !active.has_resume) ||
      !dateOfBirth ||
      !session ||
      (!setupLocation && !bypassLocation)
    ) {
      if (!resumeFile && !active?.has_resume) {
        setResumeError("Please upload your resume in PDF format.");
      }
      if (!dateOfBirth) {
        setDobError("Date of birth is required.");
      }
      return;
    }
    if (dateOfBirth >= todayIso) {
      setDobError("Please enter a valid date of birth in the past.");
      return;
    }

    setSaving(true);
    setPhotoError("");
    setResumeError("");
    setDobError("");
    try {
      await submitTempCandidateProfile(active.assignment_id, {
        image_url: camera.capturedImage,
        valid: true,
        face_count: 1,
        issues: [],
        suggestions: [],
        date_of_birth: dateOfBirth,
      });

      if (resumeFile) {
        await uploadTempCandidateResume(active.assignment_id, resumeFile);
      }

      await selectTempCandidateSession(active.assignment_id, session);
      stopCamera();
      setActive(null);
      setCapturedImage("");
      setResumeFile(null);
      setDateOfBirth("");
      await onReloadAssignments(true);
    } catch (error) {
      setPhotoError(
        error.response?.data?.detail || error.message || "Could not save your profile and session.",
      );
    } finally {
      setSaving(false);
    }
  }, [
    active,
    bypassLocation,
    camera.capturedImage,
    dateOfBirth,
    onReloadAssignments,
    resumeFile,
    session,
    setCapturedImage,
    setPhotoError,
    setupLocation,
    stopCamera,
    todayIso,
  ]);

  return {
    active,
    session,
    setSession,
    setupLocation,
    setSetupLocation,
    bypassLocation,
    setBypassLocation,
    resumeFile,
    setResumeFile,
    resumeError,
    setResumeError,
    dateOfBirth,
    setDateOfBirth,
    dobError,
    setDobError,
    todayIso,
    saving,
    openSetup,
    closeSetup,
    handleResumeChange,
    completeSetup,
    ...camera,
  };
}
