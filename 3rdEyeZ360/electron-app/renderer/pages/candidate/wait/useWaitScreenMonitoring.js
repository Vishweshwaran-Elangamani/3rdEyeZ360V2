import { useCallback, useEffect, useRef, useState } from "react";
import { startCandidateWebRTC } from "../../../services/media/candidateWebRTC";

async function safeInvokeElectron(name, fn) {
  try {
    await fn?.();
  } catch (error) {
    console.warn(`${name} failed:`, error);
  }
}

export function useWaitScreenMonitoring({
  exam,
  assessment,
  user,
  accessToken,
  socket,
  examId,
  assessmentId,
  candidateId,
  waitingSessionId,
  isInterview,
  launchedRef,
  finishedRef,
  returningRef,
  setActionMsg,
  onComplete,
  onReturnToDashboard,
}) {
  const [returning, setReturning] = useState(false);
  const [monitoringReady, setMonitoringReady] = useState(false);
  const monitoringStartedRef = useRef(false);

  useEffect(() => {
    const resolvedCandidateId = user?.userid || user?.user_id;
    const resolvedExamId =
      exam?.examid || exam?.exam_id || assessment?.examid || assessment?.exam_id;
    const resolvedAssessmentId = assessment?.assessmentid || assessment?.assessment_id;
    if (!socket || !resolvedCandidateId || !resolvedExamId) return undefined;

    let cancelled = false;
    startCandidateWebRTC({
      socket,
      examid: resolvedExamId,
      assessmentid: resolvedAssessmentId,
      candidateid: resolvedCandidateId,
    }).catch((error) => {
      if (!cancelled) {
        console.error("Unable to start live examiner camera stream", error);
        setActionMsg(error?.message || "Camera live stream could not be started.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [socket, user, exam, assessment, setActionMsg]);

  useEffect(() => {
    if (monitoringStartedRef.current || !assessmentId || !candidateId || !examId || !accessToken) {
      return undefined;
    }

    let cancelled = false;
    if (!window.electronAPI?.startCapture) {
      const timer = window.setTimeout(() => {
        if (!cancelled) {
          setMonitoringReady(false);
          setActionMsg("Basic waiting-room monitoring is unavailable in this application session.");
        }
      }, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(timer);
      };
    }

    monitoringStartedRef.current = true;
    window.electronAPI
      .startCapture({
        assessmentId,
        candidateId,
        examId,
        token: accessToken,
        sessionId: waitingSessionId,
        monitoringMode: "basic",
        reason: "waiting-screen",
      })
      .then(() => {
        if (cancelled) return;
        setMonitoringReady(true);
        setActionMsg(
          isInterview
            ? "Camera and microphone monitoring are active while you wait for the interview."
            : "Camera and microphone monitoring are active while you wait for the exam.",
        );
      })
      .catch((error) => {
        monitoringStartedRef.current = false;
        if (cancelled) return;
        setMonitoringReady(false);
        setActionMsg(error?.message || "Basic waiting-room monitoring could not be started.");
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, assessmentId, candidateId, examId, waitingSessionId, isInterview, setActionMsg]);

  useEffect(() => {
    if (!window.electronAPI?.onDetectionResult) return undefined;
    const unsubscribe = window.electronAPI.onDetectionResult((payload) => {
      const results = Array.isArray(payload?.results)
        ? payload.results
        : payload?.result
          ? [payload.result]
          : [];
      const active = results.find((item) => item?.detected === true);
      if (!active) return;

      const detail = String(active.detail || "").toLowerCase();
      if (detail === "camera_unavailable") {
        setActionMsg("Camera is switched off or unavailable. Turn on the camera while waiting.");
      } else if (detail === "mic_silent") {
        setActionMsg("Microphone is switched off or unavailable. Check the microphone.");
      }
    });
    return typeof unsubscribe === "function" ? unsubscribe : undefined;
  }, [setActionMsg]);

  useEffect(
    () => () => {
      if (!launchedRef.current) window.electronAPI?.closeBrowser?.();
    },
    [launchedRef],
  );

  const finishWaitingFlow = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    await safeInvokeElectron("stopCapture", () => window.electronAPI?.stopCapture?.());
    monitoringStartedRef.current = false;
    await safeInvokeElectron("closeBrowser", () => window.electronAPI?.closeBrowser?.());
    await safeInvokeElectron("disableLockdown", () => window.electronAPI?.disableLockdown?.());
    await safeInvokeElectron("setClosable", () => window.electronAPI?.setClosable?.(true));
    onComplete?.();
  }, [finishedRef, onComplete]);

  const returnToDashboardSafe = useCallback(async () => {
    if (returningRef.current) return;
    returningRef.current = true;
    setReturning(true);
    try {
      await safeInvokeElectron("closeBrowser", () => window.electronAPI?.closeBrowser?.());
      await safeInvokeElectron("disableLockdown", () => window.electronAPI?.disableLockdown?.());
      await safeInvokeElectron("setClosable", () => window.electronAPI?.setClosable?.(true));
      await onReturnToDashboard?.();
    } finally {
      setReturning(false);
    }
  }, [returningRef, onReturnToDashboard]);

  return {
    returning,
    monitoringReady,
    finishWaitingFlow,
    returnToDashboardSafe,
  };
}
