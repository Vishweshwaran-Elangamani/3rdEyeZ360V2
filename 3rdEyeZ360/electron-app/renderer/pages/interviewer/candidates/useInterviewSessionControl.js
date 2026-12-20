import { useEffect, useState } from "react";
import { getSocket } from "../../../hooks/useSocket";
import {
  fetchAssignmentAdmission,
  fetchAssignmentLocation,
  saveAssignmentReentryReason,
  submitAdmissionDecision,
  updateAssignmentStatus,
} from "../../../services/api/interviewerApi";

export function useInterviewSessionControl({ opened, setOpened, setError, load }) {
  const [admission, setAdmission] = useState(null);
  const [locationInfo, setLocationInfo] = useState(null);
  const [reasonDrafts, setReasonDrafts] = useState({});
  const [reasonBusy, setReasonBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const [controlBusy, setControlBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const assignmentId = opened?.assignment_id;

  useEffect(() => {
    if (!assignmentId) return undefined;
    let live = true;
    const loadLocation = async () => {
      try {
        const data = await fetchAssignmentLocation(assignmentId);
        if (live) setLocationInfo(data);
      } catch (locationError) {
        console.warn("Location unavailable:", locationError);
      }
    };
    void loadLocation();
    const timer = window.setInterval(loadLocation, 5000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [assignmentId]);

  useEffect(() => {
    if (!assignmentId) return undefined;
    let alive = true;
    const poll = async () => {
      try {
        const data = await fetchAssignmentAdmission(assignmentId);
        if (alive) setAdmission(data);
      } catch (pollError) {
        if (alive) console.error("Admission polling failed:", pollError);
      }
    };
    void poll();
    const timer = window.setInterval(poll, 2500);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [assignmentId]);

  const decideAdmission = async (decision) => {
    if (!assignmentId) return;
    setControlBusy(true);
    try {
      await submitAdmissionDecision(assignmentId, decision);
      setAdmission((prev) => ({
        ...(prev || {}),
        admission_status: decision === "APPROVE" ? "APPROVED" : "REJECTED",
      }));
      setNotice(decision === "APPROVE" ? "Candidate entry approved." : "Candidate entry declined.");
    } catch (decisionError) {
      setError(decisionError.response?.data?.detail || decisionError.message);
    } finally {
      setControlBusy(false);
    }
  };

  const saveReentryReason = async (requestNumber) => {
    const reason = String(reasonDrafts[requestNumber] || "").trim();
    if (reason.length < 5) {
      setError("Enter the candidate's explanation (at least 5 characters).");
      return;
    }
    if (!assignmentId) return;
    setReasonBusy(true);
    setError("");
    try {
      await saveAssignmentReentryReason(assignmentId, requestNumber, reason);
      const updatedAdmission = await fetchAssignmentAdmission(assignmentId);
      setAdmission(updatedAdmission);
      setNotice(`Reason saved for re-entry #${requestNumber}.`);
    } catch (saveError) {
      setError(saveError.response?.data?.detail || saveError.message);
    } finally {
      setReasonBusy(false);
    }
  };

  const start = async () => {
    if (!assignmentId) return;
    setStarting(true);
    setError("");
    setNotice("");

    try {
      const sock = getSocket();
      if (!sock) {
        throw new Error("Interview socket is unavailable. Reload the dashboard.");
      }

      if (!sock.connected) {
        await new Promise((resolve, reject) => {
          const timer = window.setTimeout(
            () => reject(new Error("Interview socket connection timed out.")),
            10000,
          );
          sock.once("connect", () => {
            window.clearTimeout(timer);
            resolve();
          });
          sock.connect();
        });
      }

      await updateAssignmentStatus(assignmentId, "STARTED");

      await new Promise((resolve, reject) => {
        sock
          .timeout(12000)
          .emit("start_interview", { assignment_id: assignmentId }, (ackError, ack) => {
            if (ackError) {
              reject(new Error("Interview server did not acknowledge the start request."));
              return;
            }
            if (!ack?.success) {
              reject(new Error(ack?.error || "Interview start was rejected by the server."));
              return;
            }
            resolve(ack);
          });
      });

      setOpened((current) => ({ ...current, interview_status: "STARTED" }));
      setNotice("Interview started. Candidate is being moved into the live interview.");
      window.setTimeout(() => void load({ silent: true }), 700);
    } catch (startError) {
      setError(startError.response?.data?.detail || startError.message || "Unable to start the interview.");
    } finally {
      setStarting(false);
    }
  };

  const control = async (action) => {
    if (!assignmentId) return;
    setControlBusy(true);
    setError("");
    setNotice("");
    try {
      const sock = getSocket();
      if (!sock?.connected) {
        throw new Error("Interview socket is disconnected. Reopen the dashboard.");
      }
      const nextStatus =
        action === "pause" ? "PAUSED" : action === "resume" ? "STARTED" : "COMPLETED";

      await updateAssignmentStatus(assignmentId, nextStatus);
      sock.emit("interview_control", { assignment_id: assignmentId, action });

      setOpened((current) => ({ ...current, interview_status: nextStatus }));
      setNotice(
        action === "terminate" ? "Interview terminated." : `Interview ${action} command sent.`,
      );
      if (action === "terminate") window.setTimeout(() => setOpened(null), 900);
    } catch (controlError) {
      setError(controlError.message || "Interview control failed.");
    } finally {
      setControlBusy(false);
    }
  };

  return {
    admission,
    locationInfo,
    reasonDrafts,
    setReasonDrafts,
    reasonBusy,
    starting,
    controlBusy,
    notice,
    setNotice,
    decideAdmission,
    saveReentryReason,
    start,
    control,
  };
}
