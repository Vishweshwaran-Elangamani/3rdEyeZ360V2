import { useCallback, useEffect, useRef, useState } from "react";
import { startCandidateWebRTC } from "../../../services/media/candidateWebRTC";
import {
  fetchAssignmentAdmission,
  requestInterviewEntry,
} from "../../../services/api/interviewerApi";

async function safeCleanupStep(label, fn) {
  try {
    await fn?.();
  } catch (error) {
    console.warn(`[INTERVIEW WAIT] ${label} failed:`, error);
  }
}

export function useInterviewWaitScreen({
  assignment,
  exam,
  assessment,
  user,
  accessToken,
  socket,
  onApproved,
  onReturnToDashboard,
}) {
  const assignmentId = assignment?.assignment_id;
  const examId =
    exam?.examid ||
    exam?.exam_id ||
    assessment?.examid ||
    assessment?.exam_id ||
    (assignmentId ? `INTEX-${assignmentId}` : "");
  const assessmentId =
    assessment?.assessmentid ||
    assessment?.assessment_id ||
    (assignmentId ? `INTASM-${assignmentId}` : "");
  const candidateId =
    user?.userid ||
    user?.user_id ||
    assignment?.candidate_id ||
    assessment?.candidateid ||
    assessment?.candidate_id;

  const [now, setNow] = useState(() => new Date());
  const [checking, setChecking] = useState(Boolean(assignmentId && accessToken));
  const [admissionStatus, setAdmissionStatus] = useState("WAITING_FOR_START");
  const [interviewStatus, setInterviewStatus] = useState(
    String(assignment?.interview_status || "SCHEDULED").toUpperCase(),
  );
  const [requestCount, setRequestCount] = useState(0);
  const [successfulReentries, setSuccessfulReentries] = useState(0);
  const [actionMsg, setActionMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [returning, setReturning] = useState(false);
  const [monitoringReady, setMonitoringReady] = useState(false);

  const enteringRef = useRef(false);
  const requestingRef = useRef(false);
  const approvedRef = useRef(onApproved);
  const monitoringStartedRef = useRef(false);

  useEffect(() => {
    approvedRef.current = onApproved;
  }, [onApproved]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!socket || !candidateId || !examId) return undefined;
    let cancelled = false;
    startCandidateWebRTC({
      socket,
      examid: examId,
      assessmentid: assessmentId,
      candidateid: candidateId,
    }).catch((err) => {
      if (!cancelled) console.warn("[INTERVIEW WAIT] WebRTC preview unavailable", err);
    });
    return () => {
      cancelled = true;
    };
  }, [socket, candidateId, examId, assessmentId]);

  useEffect(() => {
    if (monitoringStartedRef.current || !assessmentId || !candidateId || !examId || !accessToken) {
      return undefined;
    }
    if (!window.electronAPI?.startCapture) return undefined;

    let cancelled = false;
    monitoringStartedRef.current = true;
    window.electronAPI
      .startCapture({
        assessmentId,
        candidateId,
        examId,
        token: accessToken,
        monitoringMode: "basic",
        reason: "interview-waiting-screen",
      })
      .then(() => {
        if (cancelled) return;
        setMonitoringReady(true);
        setActionMsg(
          "Camera and microphone monitoring are active while you wait for the interview.",
        );
      })
      .catch((captureError) => {
        monitoringStartedRef.current = false;
        if (cancelled) return;
        setMonitoringReady(false);
        setActionMsg(
          captureError?.message || "Basic waiting-room monitoring could not be started.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, assessmentId, candidateId, examId]);

  const pollAdmission = useCallback(async () => {
    if (!assignmentId || !accessToken) return;
    try {
      const data = await fetchAssignmentAdmission(assignmentId);
      const nextAdmission = String(data?.admission_status || "WAITING_FOR_START").toUpperCase();
      const nextInterview = String(
        data?.interview_status || interviewStatus || "SCHEDULED",
      ).toUpperCase();

      setAdmissionStatus(nextAdmission);
      setInterviewStatus(nextInterview);
      setRequestCount(Number(data?.request_count || 0));
      setSuccessfulReentries(Number(data?.successful_reentries || 0));
      setErrorMsg("");

      if (
        ["APPROVED", "ADMITTED"].includes(nextAdmission) &&
        ["STARTED", "PAUSED"].includes(nextInterview) &&
        !enteringRef.current
      ) {
        enteringRef.current = true;
        setActionMsg("Entry approved. Opening your interview workspace...");
        try {
          await approvedRef.current?.();
        } catch (enterError) {
          setErrorMsg(enterError?.message || "Unable to enter the interview.");
        } finally {
          enteringRef.current = false;
        }
      } else if (
        ["STARTED", "PAUSED"].includes(nextInterview) &&
        ["DISCONNECTED", "REJECTED", "REJOIN_REQUIRED"].includes(nextAdmission) &&
        !requestingRef.current
      ) {
        requestingRef.current = true;
        try {
          await requestInterviewEntry(assignmentId);
          setAdmissionStatus("REJOIN_PENDING");
          setActionMsg("Re-entry request sent. Waiting for interviewer approval.");
        } catch (requestError) {
          setErrorMsg(
            requestError?.response?.data?.detail ||
              requestError?.message ||
              "Could not request entry.",
          );
        } finally {
          requestingRef.current = false;
        }
      }
    } catch (pollError) {
      setErrorMsg(
        pollError?.response?.data?.detail ||
          pollError?.message ||
          "Failed to check admission status.",
      );
    } finally {
      setChecking(false);
    }
  }, [assignmentId, accessToken, interviewStatus]);

  useEffect(() => {
    void window.electronAPI?.closeBrowser?.();
    const kickOff = window.setTimeout(() => void pollAdmission(), 0);
    const timer = window.setInterval(() => void pollAdmission(), 2500);
    return () => {
      window.clearTimeout(kickOff);
      window.clearInterval(timer);
    };
  }, [pollAdmission]);

  useEffect(() => {
    if (!socket || !assignmentId) return undefined;
    socket.emit("join_interview", { assignment_id: assignmentId });

    const onSocketChange = (payload) => {
      if (payload?.assignment_id && String(payload.assignment_id) !== String(assignmentId)) return;
      void pollAdmission();
    };

    socket.on("interview_started", onSocketChange);
    socket.on("interview_assignment_updated", onSocketChange);
    socket.on("interview_control_command", onSocketChange);
    socket.on("connect", onSocketChange);

    return () => {
      socket.off("interview_started", onSocketChange);
      socket.off("interview_assignment_updated", onSocketChange);
      socket.off("interview_control_command", onSocketChange);
      socket.off("connect", onSocketChange);
    };
  }, [socket, assignmentId, pollAdmission]);

  const handleReturnSafe = useCallback(async () => {
    if (returning) return;
    setReturning(true);
    try {
      await safeCleanupStep("stopCapture", () => window.electronAPI?.stopCapture?.());
      await safeCleanupStep("closeBrowser", () => window.electronAPI?.closeBrowser?.());
      await safeCleanupStep("disableLockdown", () => window.electronAPI?.disableLockdown?.());
      await safeCleanupStep("setClosable", () => window.electronAPI?.setClosable?.(true));
      await onReturnToDashboard?.();
    } finally {
      setReturning(false);
    }
  }, [returning, onReturnToDashboard]);

  return {
    assignmentId,
    examId,
    assessmentId,
    candidateId,
    now,
    checking,
    admissionStatus,
    interviewStatus,
    requestCount,
    successfulReentries,
    actionMsg,
    errorMsg,
    returning,
    monitoringReady,
    handleReturnSafe,
  };
}
