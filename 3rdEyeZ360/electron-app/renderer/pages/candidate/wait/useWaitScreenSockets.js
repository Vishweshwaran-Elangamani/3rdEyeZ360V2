import { useEffect } from "react";
import {
  APPROVED_ENTRY_STATUSES,
  REJECTED_ENTRY_STATUSES,
  TERMINAL_EXAM_STATUSES,
  getAssessmentStatus,
  getExamStatus,
  isFinalizedAssessment,
  isMultiSession,
  isPermanentlyClosedExam,
  normalizeAssessment,
  normalizeExam,
} from "./waitScreenUtils";

export function useWaitScreenSockets({
  socket,
  examId,
  assessmentId,
  user,
  isInterview,
  waitingSessionId,
  liveExam,
  liveAssessment,
  launchedRef,
  launchingRef,
  setLiveExam,
  setLiveAssessment,
  setActionMsg,
  finishWaitingFlow,
  returnToDashboardSafe,
  onExamStart,
  checkExamStatus,
}) {
  useEffect(() => {
    if (!socket || !examId) return undefined;

    const joinExamRoom = () => {
      if (!socket.connected) return;
      socket.emit("join_exam", {
        examid: examId,
        assessmentid: assessmentId,
        candidateid: user?.userid || user?.user_id,
        role: "Candidate",
      });
    };

    const handleReconnect = () => {
      joinExamRoom();
      void checkExamStatus();
    };

    const applyExam = (payload) => {
      const next = normalizeExam(payload?.exam || payload);
      if (!next?.examid || String(next.examid) !== String(examId)) return;
      setLiveExam((previous) => ({ ...(previous || {}), ...next }));
      const nextStatus = getExamStatus(next);
      const multiSession = isMultiSession(next, liveAssessment);
      const permanentlyClosed = isPermanentlyClosedExam(next, liveAssessment);
      if (permanentlyClosed || (!multiSession && TERMINAL_EXAM_STATUSES.has(nextStatus))) {
        void finishWaitingFlow();
        return;
      }
      if (
        nextStatus === "RUNNING" &&
        APPROVED_ENTRY_STATUSES.has(getAssessmentStatus(liveAssessment)) &&
        waitingSessionId &&
        !launchedRef.current &&
        !launchingRef.current
      ) {
        launchingRef.current = true;
        setActionMsg(
          isInterview
            ? "Interview started. Opening your interview workspace."
            : "Exam started. Opening your assessment workspace.",
        );
        launchedRef.current = true;
        launchingRef.current = false;
        onExamStart?.();
      }
    };

    const applyAssessment = async (payload) => {
      const next = normalizeAssessment(payload?.assessment || payload);
      if (!next?.assessmentid || String(next.assessmentid) !== String(assessmentId)) return;
      setLiveAssessment((previous) => ({ ...(previous || {}), ...next }));
      const status = getAssessmentStatus(next);
      if (isFinalizedAssessment(next)) {
        await finishWaitingFlow();
      } else if (REJECTED_ENTRY_STATUSES.has(status)) {
        setActionMsg(
          isInterview
            ? "Your permission request was declined by the interviewer."
            : "Your permission request was declined by the examiner.",
        );
        await returnToDashboardSafe();
      } else if (
        getExamStatus(liveExam) === "RUNNING" &&
        APPROVED_ENTRY_STATUSES.has(status) &&
        waitingSessionId &&
        !launchedRef.current
      ) {
        launchedRef.current = true;
        onExamStart?.();
      }
    };

    joinExamRoom();
    socket.on("connect", handleReconnect);
    socket.on("exam_updated", applyExam);
    socket.on("exam_started", applyExam);
    socket.on("assessment_updated", applyAssessment);
    socket.on("request_reviewed", applyAssessment);

    return () => {
      socket.off("connect", handleReconnect);
      socket.off("exam_updated", applyExam);
      socket.off("exam_started", applyExam);
      socket.off("assessment_updated", applyAssessment);
      socket.off("request_reviewed", applyAssessment);
    };
  }, [
    socket,
    examId,
    assessmentId,
    user,
    isInterview,
    waitingSessionId,
    liveExam,
    liveAssessment,
    launchedRef,
    launchingRef,
    setLiveExam,
    setLiveAssessment,
    setActionMsg,
    finishWaitingFlow,
    returnToDashboardSafe,
    onExamStart,
    checkExamStatus,
  ]);
}
