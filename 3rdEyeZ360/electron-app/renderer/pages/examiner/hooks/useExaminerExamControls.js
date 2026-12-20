import { useCallback, useEffect, useRef, useState } from "react";
import {
  extendExamTime,
  reduceExamTime,
  updateExamStopMode,
  updateExamViolationThreshold,
} from "../../../services/api/examinerApi";
import {
  computeEffectiveDeadlineMs,
  useExaminerSessionLifecycle,
} from "./useExaminerSessionLifecycle";

export function useExaminerExamControls({
  accessToken,
  socket,
  view,
  clock,
  exams,
  selectedExam,
  selectedExamId,
  setExams,
  setSelectedExam,
  setRefreshTick,
  loadExams,
  loadExamById,
  loadCandidates,
  loadReentryRequests,
  loadAttendance,
  flashActionMsg,
}) {
  const [thresholdEditing, setThresholdEditing] = useState(false);
  const [thresholdInput, setThresholdInput] = useState("10");
  const [thresholdSaving, setThresholdSaving] = useState(false);
  const [thresholdError, setThresholdError] = useState("");

  const [stopModeSaving, setStopModeSaving] = useState(false);
  const [stopModeOpen, setStopModeOpen] = useState(false);
  const stopModeMenuRef = useRef(null);

  const [extendTimeOpen, setExtendTimeOpen] = useState(false);
  const [extendTimeInput, setExtendTimeInput] = useState("");
  const [extendTimeSaving, setExtendTimeSaving] = useState(false);
  const [reduceTimeInput, setReduceTimeInput] = useState("");
  const [reduceTimeSaving, setReduceTimeSaving] = useState(false);
  const extendTimeMenuRef = useRef(null);

  const normalizedExamStatus = String(selectedExam?.status || "").toUpperCase();
  const isExamRunning = normalizedExamStatus === "RUNNING";
  const isExamCompleted = normalizedExamStatus === "COMPLETED";
  const isExamStopped = normalizedExamStatus === "STOPPED";
  const isMultiSessionExam = selectedExam?.examtype === "MULTI_SESSION";
  const isExamEnded =
    isExamStopped ||
    normalizedExamStatus === "TERMINATED" ||
    (isExamCompleted && !isMultiSessionExam);

  const stopMode = String(selectedExam?.stopmode ?? selectedExam?.stop_mode ?? "BOTH").toUpperCase();
  const manualSessionEndAllowed = stopMode !== "AUTOMATIC";
  const sessionExtensionMinutes = Number(selectedExam?.timeextensionminutes ?? 0) || 0;
  const effectiveDeadlineMs = computeEffectiveDeadlineMs(selectedExam);
  const sessionDeadlineExpired =
    isExamRunning && effectiveDeadlineMs > 0 && clock.getTime() >= effectiveDeadlineMs;
  const sessionModeLocked = !isExamRunning || sessionDeadlineExpired;
  const sessionRemainingMs =
    isExamRunning && effectiveDeadlineMs > 0
      ? Math.max(0, effectiveDeadlineMs - clock.getTime())
      : 0;
  const sessionSeconds = Math.ceil(sessionRemainingMs / 1000);
  const sessionTimerText = [
    Math.floor(sessionSeconds / 3600),
    Math.floor((sessionSeconds % 3600) / 60),
    sessionSeconds % 60,
  ]
    .map((unit) => String(unit).padStart(2, "0"))
    .join(":");
  const automaticSessionEndEnabled = stopMode === "AUTOMATIC" || stopMode === "BOTH";
  const canStartExam = !isExamRunning && !isExamStopped && (!isExamCompleted || isMultiSessionExam);

  useEffect(() => {
    if (!stopModeOpen && !extendTimeOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (!stopModeMenuRef.current?.contains(event.target)) setStopModeOpen(false);
      if (!extendTimeMenuRef.current?.contains(event.target)) setExtendTimeOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [stopModeOpen, extendTimeOpen]);

  const applyUpdatedExam = useCallback(
    (updated) => {
      if (!updated?.examid) return;
      setSelectedExam((previous) => ({ ...(previous || {}), ...updated }));
      setExams((previous) =>
        previous.map((item) => (item.examid === updated.examid ? { ...item, ...updated } : item)),
      );
    },
    [setExams, setSelectedExam],
  );

  const refreshMonitorSnapshots = useCallback(
    (examId) =>
      Promise.all([
        loadExamById(examId),
        loadCandidates(examId),
        loadReentryRequests(examId),
        loadAttendance(examId),
      ]),
    [loadAttendance, loadCandidates, loadExamById, loadReentryRequests],
  );

  const lifecycle = useExaminerSessionLifecycle({
    accessToken,
    socket,
    view,
    clock,
    exams,
    selectedExam,
    selectedExamId,
    isExamRunning,
    isExamCompleted,
    isExamStopped,
    isMultiSessionExam,
    canStartExam,
    automaticSessionEndEnabled,
    sessionDeadlineExpired,
    effectiveDeadlineMs,
    setRefreshTick,
    loadExams,
    refreshMonitorSnapshots,
    flashActionMsg,
  });

  const extendSessionTime = async (minutes) => {
    if (!isExamRunning) {
      setExtendTimeOpen(false);
      flashActionMsg("The session is no longer running. Time can no longer be extended.", 4500);
      return;
    }
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1) {
      flashActionMsg("Enter a positive whole number of minutes.", 3500);
      return;
    }
    setExtendTimeSaving(true);
    try {
      const updated = await extendExamTime(selectedExamId, value);
      applyUpdatedExam(updated);
      flashActionMsg(`${value} minute${value === 1 ? "" : "s"} added to the current session`, 3500);
      setExtendTimeInput("");
      setExtendTimeOpen(false);
    } catch (error) {
      const message = error?.response?.data?.detail || error?.message || "Time extension failed.";
      flashActionMsg(`Time extension failed: ${message}`, 4500);
    } finally {
      setExtendTimeSaving(false);
    }
  };

  const reduceSessionTime = async (minutes) => {
    if (!isExamRunning) {
      setExtendTimeOpen(false);
      flashActionMsg("The session is no longer running. Time can no longer be reduced.", 4500);
      return;
    }
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1) {
      flashActionMsg("Enter a positive whole number of minutes.", 3500);
      return;
    }
    if (value * 60000 >= sessionRemainingMs) {
      flashActionMsg("Cannot reduce more time than the session currently has remaining.", 4500);
      return;
    }
    setReduceTimeSaving(true);
    try {
      const updated = await reduceExamTime(selectedExamId, value);
      applyUpdatedExam(updated);
      flashActionMsg(
        `${value} minute${value === 1 ? "" : "s"} reduced from the current session`,
        3500,
      );
      setReduceTimeInput("");
      setExtendTimeOpen(false);
    } catch (error) {
      const message = error?.response?.data?.detail || error?.message || "Time reduction failed.";
      flashActionMsg(`Time reduction failed: ${message}`, 4500);
    } finally {
      setReduceTimeSaving(false);
    }
  };

  const showStopModeLockedMessage = () => {
    setStopModeOpen(false);
    flashActionMsg(
      sessionDeadlineExpired
        ? "Session time has ended. The ending mode can no longer be changed."
        : "The session is no longer running. The ending mode cannot be changed.",
      4500,
    );
  };

  const updateStopMode = async (nextMode) => {
    if (sessionModeLocked) {
      showStopModeLockedMessage();
      return;
    }
    if (!selectedExamId || stopModeSaving || nextMode === stopMode) return;
    setStopModeSaving(true);
    try {
      const updatedExam = await updateExamStopMode(selectedExamId, nextMode);
      applyUpdatedExam(updatedExam);
      const label =
        nextMode === "BOTH"
          ? "Manual or Automatic"
          : nextMode.charAt(0) + nextMode.slice(1).toLowerCase();
      flashActionMsg(`Session ending changed to ${label}`, 3000);
      setStopModeOpen(false);
    } catch (error) {
      const message = error?.response?.data?.detail || error?.message || "Stop mode update failed.";
      flashActionMsg(`Stop mode update failed: ${message}`, 4000);
    } finally {
      setStopModeSaving(false);
    }
  };

  const saveViolationThreshold = async () => {
    if (!selectedExamId || thresholdSaving || isExamEnded) return;
    const value = Number(thresholdInput);
    if (!Number.isInteger(value) || value < 1) {
      setThresholdError("Violation threshold must be a whole number of at least 1.");
      return;
    }
    setThresholdSaving(true);
    setThresholdError("");
    try {
      const updatedExam = await updateExamViolationThreshold(selectedExamId, value);
      if (updatedExam?.examid) {
        applyUpdatedExam(updatedExam);
      } else {
        await loadExamById(selectedExamId);
      }
      setThresholdInput(String(value));
      setThresholdEditing(false);
      flashActionMsg(`Violation threshold updated to ${value}`, 3000);
    } catch (error) {
      const message = error?.response?.data?.detail || error?.message || "Threshold update failed.";
      setThresholdError(message);
      flashActionMsg(`Threshold update failed: ${message}`, 4000);
    } finally {
      setThresholdSaving(false);
    }
  };

  const resetControlMenus = useCallback(() => {
    setThresholdEditing(false);
    setThresholdError("");
    setStopModeOpen(false);
    setExtendTimeOpen(false);
  }, []);

  return {
    isExamRunning,
    isExamCompleted,
    isExamStopped,
    isMultiSessionExam,
    isExamEnded,
    canStartExam,
    stopMode,
    manualSessionEndAllowed,
    sessionExtensionMinutes,
    sessionModeLocked,
    sessionRemainingMs,
    sessionTimerText,
    ...lifecycle,
    thresholdEditing: thresholdEditing && !isExamEnded,
    setThresholdEditing,
    thresholdInput,
    setThresholdInput,
    thresholdSaving,
    thresholdError,
    setThresholdError,
    saveViolationThreshold,
    stopModeSaving,
    stopModeOpen: stopModeOpen && !sessionModeLocked,
    setStopModeOpen,
    stopModeMenuRef,
    showStopModeLockedMessage,
    updateStopMode,
    extendTimeOpen: extendTimeOpen && isExamRunning,
    setExtendTimeOpen,
    extendTimeInput,
    setExtendTimeInput,
    extendTimeSaving,
    reduceTimeInput,
    setReduceTimeInput,
    reduceTimeSaving,
    extendTimeMenuRef,
    extendSessionTime,
    reduceSessionTime,
    resetControlMenus,
  };
}
