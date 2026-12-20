import { useEffect } from "react";
import {
  TERMINAL_ASSESSMENT_STATUSES,
  TERMINAL_EXAM_STATUSES,
  canonicalStatus,
  getAssessmentStatus,
  getExamStatus,
  getFinalStatus,
  normalizeAssessment,
  normalizeExam,
  pick,
  toUpper,
} from "./activeExamUtils";

export function useActiveExamSockets({
  socket,
  examId,
  assessmentId,
  candidateId,
  browserOpenedRef,
  browserVisibleRef,
  setLiveExam,
  setLiveAssessment,
  setPauseLocked,
  setBrowserError,
  finishExam,
  hideBrowserForPause,
  showBrowserForActiveState,
  presentViolationRemoval,
  loadCandidateViolations,
}) {
  useEffect(() => {
    if (!socket || !examId) return undefined;

    const joinExamRoom = () => {
      if (!socket.connected) return;
      socket.emit("join_exam", {
        examid: examId,
        assessmentid: assessmentId,
        candidateid: candidateId,
        role: "Candidate",
      });
    };

    const onControlCommand = async (payload) => {
      const payloadExamId = pick(payload?.examid, payload?.examId);
      const payloadAssessmentId = pick(payload?.assessmentid, payload?.assessmentId);
      const payloadCandidateId = pick(payload?.candidateid, payload?.candidateId);

      const examMatch = !payloadExamId || String(payloadExamId) === String(examId);
      const assessmentMatch =
        !payloadAssessmentId || String(payloadAssessmentId) === String(assessmentId);
      const candidateMatch =
        !payloadCandidateId || String(payloadCandidateId) === String(candidateId);
      if (!examMatch || !assessmentMatch || !candidateMatch) return;

      const action = toUpper(payload?.action ?? payload);
      const status = canonicalStatus(pick(payload?.status, payload?.assessment?.status));
      const isUnlockedActive = ["ACTIVE", "RUNNING", "REENTRYAPPROVED"].includes(status);
      const thresholdReached =
        !isUnlockedActive &&
        (action === "THRESHOLD_REACHED" ||
          action === "THRESHOLDREACHED" ||
          action === "LOCK" ||
          status === "LOCKED" ||
          payload?.thresholdreached === true ||
          payload?.threshold_reached === true ||
          payload?.assessment?.thresholdreached === true ||
          payload?.assessment?.threshold_reached === true);

      if (thresholdReached) {
        presentViolationRemoval(payload);
        return;
      }
      if (action === "TERMINATE" || status === "TERMINATED") {
        await finishExam();
        return;
      }
      if (action === "PAUSE") {
        setPauseLocked(true);
        setLiveAssessment((prev) => ({
          ...(prev || {}),
          status: "PAUSED",
          assessmentstatus: "PAUSED",
        }));
        setBrowserError("");
        await hideBrowserForPause();
        return;
      }
      if (action === "RESUME") {
        setPauseLocked(false);
        setLiveAssessment((prev) => ({
          ...(prev || {}),
          status: "ACTIVE",
          assessmentstatus: "ACTIVE",
        }));
        setBrowserError("");
        await showBrowserForActiveState();
      }
    };

    joinExamRoom();
    socket.on("connect", joinExamRoom);
    socket.on("control_command", onControlCommand);
    socket.on("threshold_reached", onControlCommand);
    socket.on("assessment_locked", onControlCommand);

    return () => {
      socket.off("connect", joinExamRoom);
      socket.off("control_command", onControlCommand);
      socket.off("threshold_reached", onControlCommand);
      socket.off("assessment_locked", onControlCommand);
    };
  }, [
    socket,
    examId,
    assessmentId,
    candidateId,
    setLiveAssessment,
    setPauseLocked,
    setBrowserError,
    finishExam,
    hideBrowserForPause,
    showBrowserForActiveState,
    presentViolationRemoval,
  ]);

  useEffect(() => {
    if (!socket || !examId || !assessmentId) return undefined;

    const onExamUpdated = async (payload) => {
      const next = normalizeExam(payload?.exam || payload);
      if (!next?.examid || String(next.examid) !== String(examId)) return;
      setLiveExam((previous) => ({ ...(previous || {}), ...next }));
      if (TERMINAL_EXAM_STATUSES.has(getExamStatus(next))) await finishExam();
    };

    const onAssessmentUpdated = async (payload) => {
      const next = normalizeAssessment(payload?.assessment || payload);
      if (!next?.assessmentid || String(next.assessmentid) !== String(assessmentId)) return;
      setLiveAssessment((previous) => ({ ...(previous || {}), ...next }));
      const status = getAssessmentStatus(next);
      const finalStatus = getFinalStatus(next);
      if (status === "LOCKED" || finalStatus === "LOCKED") {
        presentViolationRemoval(payload?.assessment || payload);
      } else if (
        TERMINAL_ASSESSMENT_STATUSES.has(status) ||
        TERMINAL_ASSESSMENT_STATUSES.has(finalStatus)
      ) {
        await finishExam();
      } else if (status === "PAUSED") {
        setPauseLocked(true);
        await hideBrowserForPause();
      } else if (status === "ACTIVE") {
        setPauseLocked(false);
        if (browserOpenedRef.current && !browserVisibleRef.current) {
          await showBrowserForActiveState();
        }
      }
    };

    const onViolationDismissed = async (payload) => {
      const payloadAssessmentId = pick(
        payload?.assessmentid,
        payload?.assessment_id,
        payload?.assessment?.assessmentid,
        payload?.assessment?.assessment_id,
      );
      if (payloadAssessmentId && String(payloadAssessmentId) !== String(assessmentId)) return;
      await loadCandidateViolations({ silent: true });
      if (payload?.assessment) await onAssessmentUpdated(payload.assessment);
    };

    socket.on("exam_updated", onExamUpdated);
    socket.on("assessment_updated", onAssessmentUpdated);
    socket.on("violation_dismissed", onViolationDismissed);
    socket.on("request_reviewed", onAssessmentUpdated);

    return () => {
      socket.off("exam_updated", onExamUpdated);
      socket.off("assessment_updated", onAssessmentUpdated);
      socket.off("violation_dismissed", onViolationDismissed);
      socket.off("request_reviewed", onAssessmentUpdated);
    };
  }, [
    socket,
    examId,
    assessmentId,
    browserOpenedRef,
    browserVisibleRef,
    setLiveExam,
    setLiveAssessment,
    setPauseLocked,
    finishExam,
    hideBrowserForPause,
    showBrowserForActiveState,
    presentViolationRemoval,
    loadCandidateViolations,
  ]);
}
