import { useCallback, useEffect, useRef, useState } from "react";
import {
  autoEndExamSession,
  endExamSession,
  startExamSession,
  stopExamSession,
} from "../../../services/api/examinerApi";
import { parseServerDateMs } from "../utils/examinerUtils";

export function computeEffectiveDeadlineMs(exam) {
  const extMin = Number(exam?.timeextensionminutes ?? 0) || 0;
  const deadlineMs = parseServerDateMs(exam?.sessiondeadlineat ?? exam?.session_deadline_at);
  if (Number.isFinite(deadlineMs) && deadlineMs > 0) return deadlineMs;
  const startMs = parseServerDateMs(exam?.startedat ?? exam?.started_at);
  return startMs > 0 ? startMs + (Number(exam?.durationminutes || 0) + extMin) * 60000 : 0;
}

export function useExaminerSessionLifecycle({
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
}) {
  const [startingExam, setStartingExam] = useState(false);
  const [endingExam, setEndingExam] = useState(false);
  const [stoppingExam, setStoppingExam] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [confirmStopOpen, setConfirmStopOpen] = useState(false);
  const [transition, setTransition] = useState(null);
  const autoEndTriggeredRef = useRef(new Set());

  const startExam = async () => {
    if (!selectedExamId || startingExam || !canStartExam) return;
    setStartingExam(true);
    setTransition({
      variant: "start",
      title:
        isMultiSessionExam && isExamCompleted ? "Starting the next session" : "Starting the exam",
      subtitle: "Going live for eligible candidates...",
    });
    try {
      await startExamSession(selectedExamId);
      if (socket) socket.emit("start_exam", { exam_id: selectedExamId });
      await refreshMonitorSnapshots(selectedExamId);
      setRefreshTick((v) => v + 1);
      await new Promise((resolve) => setTimeout(resolve, 900));
      flashActionMsg(
        isMultiSessionExam ? "Multi-session exam is now running" : "Exam is now running",
        5000,
      );
    } catch (error) {
      flashActionMsg(
        `Could not start the exam: ${error.response?.data?.detail || error.message}`,
        5000,
      );
    } finally {
      setTransition(null);
      setStartingExam(false);
    }
  };

  const performEndExam = async () => {
    if (!selectedExamId || endingExam || isExamCompleted) return;
    setEndingExam(true);
    setConfirmEndOpen(false);
    setTransition({
      variant: "end",
      title: isMultiSessionExam ? "Ending the current session" : "Ending the exam",
      subtitle: "Closing all active candidate sessions...",
    });
    try {
      await endExamSession(selectedExamId);
      await refreshMonitorSnapshots(selectedExamId);
      setRefreshTick((v) => v + 1);
      await new Promise((resolve) => setTimeout(resolve, 900));
      flashActionMsg(
        isMultiSessionExam ? "Current session ended successfully" : "Exam ended successfully",
        5000,
      );
    } catch (error) {
      flashActionMsg(
        `Could not end the exam: ${error.response?.data?.detail || error.message}`,
        5000,
      );
    } finally {
      setTransition(null);
      setEndingExam(false);
    }
  };

  const performStopExam = async () => {
    if (!selectedExamId || stoppingExam || !isMultiSessionExam || isExamStopped) return;
    setStoppingExam(true);
    setConfirmStopOpen(false);
    setTransition({
      variant: "end",
      title: "Stopping the exam",
      subtitle: "Permanently closing this multi-session exam...",
    });
    try {
      await stopExamSession(selectedExamId);
      await refreshMonitorSnapshots(selectedExamId);
      setRefreshTick((v) => v + 1);
      flashActionMsg("Multi-session exam permanently stopped", 5000);
    } catch (error) {
      flashActionMsg(
        `Could not stop the exam: ${error.response?.data?.detail || error.message}`,
        5000,
      );
    } finally {
      setTransition(null);
      setStoppingExam(false);
    }
  };

  const triggerAutomaticExamEnd = useCallback(
    async (targetExam, deadlineKey) => {
      const targetExamId = targetExam?.examid ?? targetExam?.exam_id;
      if (!targetExamId || !accessToken) return;
      const key = `${targetExamId}:${deadlineKey || "expired"}`;
      if (autoEndTriggeredRef.current.has(key)) return;
      autoEndTriggeredRef.current.add(key);

      const targetIsMulti =
        String(targetExam?.examtype ?? targetExam?.exam_type ?? "").toUpperCase() ===
        "MULTI_SESSION";

      try {
        await autoEndExamSession(targetExamId);
        if (view === "monitor" && String(targetExamId) === String(selectedExamId)) {
          await refreshMonitorSnapshots(selectedExamId);
          flashActionMsg(
            targetIsMulti
              ? "Session time expired — current session ended automatically"
              : "Time expired — assessment completed automatically",
            5000,
          );
        } else {
          await loadExams();
        }
        setRefreshTick((v) => v + 1);
      } catch (error) {
        autoEndTriggeredRef.current.delete(key);
        console.error("Automatic session end failed:", error);
      }
    },
    [
      accessToken,
      view,
      selectedExamId,
      refreshMonitorSnapshots,
      flashActionMsg,
      loadExams,
      setRefreshTick,
    ],
  );

  useEffect(() => {
    if (
      view !== "monitor" ||
      !selectedExamId ||
      !isExamRunning ||
      !automaticSessionEndEnabled ||
      !sessionDeadlineExpired ||
      endingExam
    ) {
      return;
    }
    void triggerAutomaticExamEnd(selectedExam, effectiveDeadlineMs);
  }, [
    view,
    selectedExamId,
    selectedExam,
    isExamRunning,
    automaticSessionEndEnabled,
    sessionDeadlineExpired,
    endingExam,
    effectiveDeadlineMs,
    triggerAutomaticExamEnd,
  ]);

  useEffect(() => {
    if (view !== "list" || !exams.length || !accessToken) return;
    const nowMs = clock.getTime();
    for (const examItem of exams) {
      if (String(examItem?.status || "").toUpperCase() !== "RUNNING") continue;
      const mode = String(examItem?.stopmode ?? examItem?.stop_mode ?? "BOTH").toUpperCase();
      if (mode !== "AUTOMATIC" && mode !== "BOTH") continue;
      const effDeadline = computeEffectiveDeadlineMs(examItem);
      if (effDeadline > 0 && nowMs >= effDeadline) {
        void triggerAutomaticExamEnd(examItem, effDeadline);
      }
    }
  }, [view, exams, clock, accessToken, triggerAutomaticExamEnd]);

  return {
    startingExam,
    endingExam,
    stoppingExam,
    confirmEndOpen,
    setConfirmEndOpen,
    confirmStopOpen,
    setConfirmStopOpen,
    transition,
    startExam,
    performEndExam,
    performStopExam,
  };
}
