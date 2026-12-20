import { useEffect } from "react";
import {
  normalizeCandidate,
  normalizeExam,
  normalizeRequest,
  normalizeStatusKey,
} from "../utils/examinerUtils";

export function useExaminerSockets({
  socket,
  view,
  selectedExam,
  selectedExamId,
  candidates,
  selectedCandidateId,
  chatOpen,
  candidateCameraStreams,
  candidateCameraStates,
  requestCandidateCamera,
  setExams,
  setSelectedExam,
  setCandidates,
  setSelectedCandidate,
  setReentryRequests,
  setUnreadPrivateMessages,
  setUnreadCommonMessages,
  loadExams,
  loadExamById,
  loadCandidates,
  loadReentryRequests,
  loadMonitoringEvents,
}) {
  useEffect(() => {
    if (!socket) return undefined;

    const onExamCreated = (payload) => {
      const next = normalizeExam(payload?.exam || payload);
      if (!next?.examid) return;
      setExams((previous) =>
        previous.some((item) => item.examid === next.examid)
          ? previous.map((item) => (item.examid === next.examid ? { ...item, ...next } : item))
          : [next, ...previous],
      );
    };

    const onExamUpdated = (payload) => {
      const next = normalizeExam(payload?.exam || payload);
      if (!next?.examid) return;
      setExams((previous) =>
        previous.map((item) => (item.examid === next.examid ? { ...item, ...next } : item)),
      );
      if (view === "monitor" && next.examid === selectedExamId) {
        setSelectedExam((previous) => ({ ...(previous || {}), ...next }));
      }
    };

    const onAssessmentUpdated = (payload) => {
      const next = normalizeCandidate(payload?.assessment || payload);
      const payloadExamId = payload?.examid ?? payload?.exam_id ?? next?.examid;
      if (selectedExamId && payloadExamId && String(payloadExamId) !== String(selectedExamId)) {
        return;
      }
      if (!next?.assessmentid) return;
      setCandidates((previous) => {
        const exists = previous.some((item) => item.assessmentid === next.assessmentid);
        if (!exists) return [...previous, next];
        return previous.map((item) =>
          item.assessmentid === next.assessmentid
            ? {
                ...item,
                ...next,
                candidatename: next.candidatename || item.candidatename,
                candidateemail: next.candidateemail || item.candidateemail,
              }
            : item,
        );
      });
      setSelectedCandidate((previous) => {
        if (!previous || previous.assessmentid !== next.assessmentid) return previous;
        return {
          ...previous,
          ...next,
          candidatename: next.candidatename || previous.candidatename,
          candidateemail: next.candidateemail || previous.candidateemail,
        };
      });
    };

    const onAssessmentRemoved = (payload) => {
      const assessmentId = payload?.assessmentid ?? payload?.assessment_id;
      setCandidates((previous) => previous.filter((item) => item.assessmentid !== assessmentId));
    };

    const onRequestCreated = (payload) => {
      const next = normalizeRequest(payload?.request || payload);
      if (!next?.requestid || (selectedExamId && next.examid !== selectedExamId)) return;
      setReentryRequests((previous) =>
        previous.some((item) => item.requestid === next.requestid)
          ? previous
          : [next, ...previous],
      );
    };

    const onRequestReviewed = (payload) => {
      const requestId = payload?.requestid ?? payload?.request_id;
      setReentryRequests((previous) => previous.filter((item) => item.requestid !== requestId));
      if (payload?.assessment) onAssessmentUpdated(payload.assessment);
    };

    const onViolationAlert = ({ candidate_id, candidateid, violation }) => {
      const candidateId = candidate_id ?? candidateid;
      if (!candidateId || !violation) return;
      if (selectedExamId) void loadCandidates(selectedExamId);
      if (String(selectedCandidateId || "") === String(candidateId)) {
        void loadMonitoringEvents(candidateId, selectedExamId);
      }
    };

    const onViolationDismissed = (payload) => {
      const candidateId = payload?.candidateid ?? payload?.candidate_id;
      if (payload?.assessment) onAssessmentUpdated(payload.assessment);
      if (candidateId && String(selectedCandidateId || "") === String(candidateId)) {
        void loadMonitoringEvents(candidateId, selectedExamId);
      }
    };

    const joinSelectedExamRoom = () => {
      if (!socket.connected || view !== "monitor" || !selectedExamId) return;
      socket.emit("join_exam", { examid: selectedExamId, role: "Examiner" });
    };

    const handleReconnect = () => {
      joinSelectedExamRoom();
      if (view === "monitor" && selectedExamId) {
        void Promise.all([
          loadCandidates(selectedExamId),
          loadExamById(selectedExamId),
          loadReentryRequests(selectedExamId),
        ]);
      } else {
        void loadExams();
      }
    };

    joinSelectedExamRoom();
    socket.on("connect", handleReconnect);
    socket.on("exam_created", onExamCreated);
    socket.on("exam_updated", onExamUpdated);
    socket.on("assessment_created", onAssessmentUpdated);
    socket.on("assessment_updated", onAssessmentUpdated);
    socket.on("assessment_removed", onAssessmentRemoved);
    socket.on("request_created", onRequestCreated);
    socket.on("request_reviewed", onRequestReviewed);
    socket.on("violation_alert", onViolationAlert);
    socket.on("violationalert", onViolationAlert);
    socket.on("violation_dismissed", onViolationDismissed);

    return () => {
      socket.off("connect", handleReconnect);
      socket.off("exam_created", onExamCreated);
      socket.off("exam_updated", onExamUpdated);
      socket.off("assessment_created", onAssessmentUpdated);
      socket.off("assessment_updated", onAssessmentUpdated);
      socket.off("assessment_removed", onAssessmentRemoved);
      socket.off("request_created", onRequestCreated);
      socket.off("request_reviewed", onRequestReviewed);
      socket.off("violation_alert", onViolationAlert);
      socket.off("violationalert", onViolationAlert);
      socket.off("violation_dismissed", onViolationDismissed);
    };
  }, [
    socket,
    view,
    selectedExamId,
    selectedCandidateId,
    setExams,
    setSelectedExam,
    setCandidates,
    setSelectedCandidate,
    setReentryRequests,
    loadCandidates,
    loadExamById,
    loadReentryRequests,
    loadExams,
    loadMonitoringEvents,
  ]);

  useEffect(() => {
    if (!socket || view !== "monitor" || !selectedExamId || candidates.length === 0) {
      return undefined;
    }

    const privateRoomPayloads = candidates
      .filter((candidate) => candidate?.candidateid)
      .map((candidate) => ({
        examid: selectedExamId,
        assessmentid: candidate.assessmentid || undefined,
        candidateid: candidate.candidateid,
        conversationtype: "PRIVATE",
      }));

    const generalRoomPayload = { examid: selectedExamId, conversationtype: "GENERAL" };

    const joinChatRooms = () => {
      socket.emit("chat_join", generalRoomPayload);
      privateRoomPayloads.forEach((payload) => socket.emit("chat_join", payload));
    };

    const onMessageCreated = (incoming) => {
      const conversationType = String(
        incoming?.conversationtype || incoming?.conversation_type || "",
      ).toUpperCase();
      const messageExamId = incoming?.examid || incoming?.exam_id;
      const candidateId = incoming?.candidateid || incoming?.candidate_id;
      const senderRole = String(
        incoming?.senderrole || incoming?.sender_role || "",
      ).toLowerCase();

      if (String(messageExamId) !== String(selectedExamId)) return;
      if (senderRole !== "candidate") return;

      if (conversationType === "GENERAL") {
        if (!chatOpen) setUnreadCommonMessages((current) => Number(current || 0) + 1);
        return;
      }

      if (conversationType !== "PRIVATE" || !candidateId) return;
      const currentlyReading =
        chatOpen && String(selectedCandidateId || "") === String(candidateId);
      if (currentlyReading) return;

      setUnreadPrivateMessages((current) => ({
        ...current,
        [String(candidateId)]: Number(current[String(candidateId)] || 0) + 1,
      }));
    };

    if (socket.connected) joinChatRooms();
    socket.on("connect", joinChatRooms);
    socket.on("chat_message_created", onMessageCreated);

    return () => {
      socket.off("connect", joinChatRooms);
      socket.off("chat_message_created", onMessageCreated);
      if (socket.connected) {
        privateRoomPayloads.forEach((payload) => socket.emit("chat_leave", payload));
      }
    };
  }, [
    socket,
    view,
    selectedExamId,
    candidates,
    chatOpen,
    selectedCandidateId,
    setUnreadCommonMessages,
    setUnreadPrivateMessages,
  ]);

  useEffect(() => {
    if (!socket || !selectedExamId || candidates.length === 0) return undefined;

    const violationLimit = Math.max(
      1,
      Number(selectedExam?.violationthreshold ?? selectedExam?.violation_threshold ?? 10) || 10,
    );

    const requestMissingStreams = (force = false) => {
      if (!socket.connected) return;
      candidates.forEach((candidate) => {
        const candidateId = candidate?.candidateid;
        if (!candidateId) return;
        const status = normalizeStatusKey(candidate?.status);
        const finalStatus = normalizeStatusKey(candidate?.finalstatus ?? candidate?.final_status);
        const finalizedReason = normalizeStatusKey(
          candidate?.finalizedreason ?? candidate?.finalized_reason,
        );
        const violationCount =
          Number(candidate?.violationcount ?? candidate?.violation_count ?? 0) || 0;
        const activeAfterReentry =
          ["ACTIVE", "RUNNING", "REENTRYAPPROVED", "REENTRY_APPROVED"].includes(status) ||
          ["ACTIVE", "RUNNING", "REENTRYAPPROVED", "REENTRY_APPROVED"].includes(finalStatus);
        const isTerminal =
          !activeAfterReentry &&
          (Boolean(candidate?.thresholdreached ?? candidate?.threshold_reached) ||
            status === "LOCKED" ||
            finalStatus === "LOCKED" ||
            ["VIOLATIONTHRESHOLD", "VIOLATIONTHRESHOLDREACHED", "THRESHOLDREACHED"].includes(
              finalizedReason,
            ) ||
            violationCount >= violationLimit ||
            Boolean(candidate?.isfinalized ?? candidate?.is_finalized) ||
            ["COMPLETED", "TERMINATED"].includes(status) ||
            ["COMPLETED", "TERMINATED"].includes(finalStatus));
        if (isTerminal) return;

        const key = String(candidateId);
        const stream = candidateCameraStreams[key];
        const connectionState = candidateCameraStates[key];
        const hasLiveVideo = Boolean(
          stream?.getVideoTracks?.().some((track) => track.readyState === "live"),
        );
        const isConnecting = ["requesting", "connecting", "connected", "completed"].includes(
          connectionState,
        );

        if (!hasLiveVideo && (!isConnecting || force)) {
          requestCandidateCamera(candidateId, candidate.assessmentid, force);
        }
      });
    };

    const initialTimer = window.setTimeout(() => requestMissingStreams(false), 300);
    const recoveryTimer = window.setTimeout(() => requestMissingStreams(true), 2200);
    const handleSocketConnect = () => {
      window.setTimeout(() => requestMissingStreams(true), 300);
    };

    socket.on("connect", handleSocketConnect);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearTimeout(recoveryTimer);
      socket.off("connect", handleSocketConnect);
    };
  }, [
    socket,
    selectedExamId,
    candidates,
    candidateCameraStreams,
    candidateCameraStates,
    requestCandidateCamera,
    selectedExam?.violationthreshold,
    selectedExam?.violation_threshold,
  ]);
}
