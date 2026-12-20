import { useEffect, useState } from "react";
import useExaminerWebRTC from "../../../hooks/useExaminerWebRTC";

const pick = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

function parseServerDateMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const text = String(value).trim();
  if (!text) return 0;
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const timestamp = new Date(hasTimezone ? text : `${text}Z`).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function useLiveMonitorControls({ mon }) {
  const {
    socket,
    data,
    exam,
    assignment,
    interview,
    examId,
    assessmentId,
    candidateId,
    interviewerId,
  } = mon;

  const [clock, setClock] = useState(() => Date.now());
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!socket || !examId || !candidateId) return undefined;
    const roomPayload = {
      examid: examId,
      assessmentid: assessmentId,
      candidateid: candidateId,
      conversationtype: "PRIVATE",
    };
    const joinRoom = () => {
      if (socket.connected) socket.emit("chat_join", roomPayload);
    };
    const onIncoming = (msg) => {
      const msgExamId = msg?.examid || msg?.exam_id;
      const msgCandId = msg?.candidateid || msg?.candidate_id;
      const role = String(msg?.senderrole || msg?.sender_role || "").toLowerCase();
      if (String(msgExamId) !== String(examId)) return;
      if (msgCandId && String(msgCandId) !== String(candidateId)) return;
      if (role !== "candidate" && role !== "temporarycandidate") return;
      if (!chatOpen) {
        setUnreadChatCount((count) => count + 1);
      }
    };
    joinRoom();
    socket.on("connect", joinRoom);
    socket.on("chat_message_created", onIncoming);
    return () => {
      socket.off("connect", joinRoom);
      socket.off("chat_message_created", onIncoming);
    };
  }, [socket, examId, assessmentId, candidateId, chatOpen]);

  const openChat = () => {
    setChatOpen(true);
    setUnreadChatCount(0);
  };

  const closeChat = () => {
    setChatOpen(false);
  };

  const examStatus = String(
    pick(exam.status, exam.examstatus, exam.exam_status, assignment.interview_status, "SCHEDULED"),
  ).toUpperCase();
  const isRunning = examStatus === "RUNNING" || examStatus === "STARTED";
  const isPaused = examStatus === "PAUSED";
  const isCompleted = examStatus === "COMPLETED" || examStatus === "TERMINATED";

  const baseDurationMinutes = Number(
    pick(exam.durationminutes, exam.duration_minutes, interview.duration_minutes, 60) || 60,
  );
  const extensionMinutes = Number(
    pick(
      exam.timeextensionminutes,
      exam.time_extension_minutes,
      assignment.time_extension_minutes,
      0,
    ) || 0,
  );
  const deadlineMs = parseServerDateMs(
    pick(exam.sessiondeadlineat, exam.session_deadline_at, assignment.session_deadline_at),
  );
  const startedMs = parseServerDateMs(pick(exam.startedat, exam.started_at, assignment.started_at));
  const fallbackDeadlineMs =
    startedMs > 0 ? startedMs + Math.max(0, baseDurationMinutes + extensionMinutes) * 60000 : 0;
  const effectiveDeadlineMs = deadlineMs > 0 ? deadlineMs : fallbackDeadlineMs;

  const pausedRemainingRaw = pick(
    exam.pausedremainingseconds,
    exam.paused_remaining_seconds,
    assignment.paused_remaining_seconds,
  );
  const hasPausedRemaining =
    pausedRemainingRaw !== undefined &&
    pausedRemainingRaw !== null &&
    pausedRemainingRaw !== "" &&
    Number.isFinite(Number(pausedRemainingRaw));

  const sessionRemainingMs = isCompleted
    ? 0
    : isPaused && hasPausedRemaining
      ? Math.max(0, Number(pausedRemainingRaw) * 1000)
      : isRunning && effectiveDeadlineMs > 0
        ? Math.max(0, effectiveDeadlineMs - clock)
        : Math.max(0, (baseDurationMinutes + extensionMinutes) * 60000);

  const sessionTimerText = formatCountdown(sessionRemainingMs);
  const isLowTime = isRunning && sessionRemainingMs > 0 && sessionRemainingMs <= 300000;

  const chatReady = Boolean(data?.exam && data?.assessment && examId && candidateId);
  const nativeLive =
    String(interview?.interview_mode || exam?.interview_mode || "").toUpperCase() === "NATIVE_LIVE";
  const rtc = useExaminerWebRTC(socket, examId, interviewerId);
  const live = {
    stream: candidateId ? rtc.streams[String(candidateId)] : null,
    status: candidateId ? rtc.states[String(candidateId)] || "waiting" : "waiting",
  };
  const showNativeCall = nativeLive && (isRunning || isPaused);
  const { requestStream } = rtc;

  useEffect(() => {
    if (!socket?.connected || !candidateId || !assessmentId || showNativeCall) {
      return undefined;
    }
    const requestIfNeeded = () => {
      const currentStatus = String(live.status || "waiting").toLowerCase();
      if (!live.stream && currentStatus !== "connecting") {
        requestStream(candidateId, assessmentId, true);
      }
    };
    requestIfNeeded();
    const timer = window.setInterval(requestIfNeeded, 4000);
    return () => window.clearInterval(timer);
  }, [
    socket,
    candidateId,
    assessmentId,
    examId,
    interviewerId,
    showNativeCall,
    live.stream,
    live.status,
    requestStream,
  ]);

  return {
    chatOpen,
    openChat,
    closeChat,
    unreadChatCount,
    chatReady,
    examStatus,
    isRunning,
    isPaused,
    isCompleted,
    baseDurationMinutes,
    extensionMinutes,
    sessionRemainingMs,
    sessionTimerText,
    isLowTime,
    nativeLive,
    showNativeCall,
    live,
  };
}
