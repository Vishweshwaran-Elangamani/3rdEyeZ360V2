import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchExamById, fetchRawAssessmentById } from "../../../services/api/candidateApi";
import {
  APPROVED_ENTRY_STATUSES,
  PENDING_ENTRY_STATUSES,
  REJECTED_ENTRY_STATUSES,
  TERMINAL_EXAM_STATUSES,
  getAssessmentStatus,
  getExamStatus,
  getFinalStatus,
  isFinalizedAssessment,
  isMultiSession,
  isPermanentlyClosedExam,
  normalizeAssessment,
  normalizeExam,
  normalizeSites,
  pick,
} from "./waitScreenUtils";
import { useWaitScreenMonitoring } from "./useWaitScreenMonitoring";
import { useWaitScreenSockets } from "./useWaitScreenSockets";

export function useWaitScreen({
  exam,
  assessment,
  user,
  accessToken,
  socket,
  waitingSessionId,
  onExamStart,
  onComplete,
  onReturnToDashboard,
}) {
  const [now, setNow] = useState(() => new Date());
  const [checking, setChecking] = useState(true);
  const [examOverride, setExamOverride] = useState({ source: exam, value: null });
  const [assessmentOverride, setAssessmentOverride] = useState({
    source: assessment,
    value: null,
  });
  const [actionMsg, setActionMsg] = useState("");

  const launchingRef = useRef(false);
  const launchedRef = useRef(false);
  const finishedRef = useRef(false);
  const returningRef = useRef(false);

  const liveExam = useMemo(
    () =>
      examOverride.source === exam && examOverride.value ? examOverride.value : normalizeExam(exam),
    [exam, examOverride],
  );
  const liveAssessment = useMemo(
    () =>
      assessmentOverride.source === assessment && assessmentOverride.value
        ? assessmentOverride.value
        : normalizeAssessment(assessment),
    [assessment, assessmentOverride],
  );

  const setLiveExam = useCallback(
    (updater) => {
      setExamOverride((prev) => {
        const base = prev.source === exam && prev.value ? prev.value : normalizeExam(exam);
        const nextVal = typeof updater === "function" ? updater(base) : updater;
        return { source: exam, value: nextVal };
      });
    },
    [exam],
  );

  const setLiveAssessment = useCallback(
    (updater) => {
      setAssessmentOverride((prev) => {
        const base =
          prev.source === assessment && prev.value ? prev.value : normalizeAssessment(assessment);
        const nextVal = typeof updater === "function" ? updater(base) : updater;
        return { source: assessment, value: nextVal };
      });
    },
    [assessment],
  );

  const examId = pick(liveAssessment?.examid, assessment?.examid, liveExam?.examid, exam?.examid);
  const assessmentId = pick(
    liveAssessment?.assessmentid,
    assessment?.assessmentid,
    liveExam?.assessmentid,
    exam?.assessmentid,
  );
  const candidateId = pick(
    liveAssessment?.candidateid,
    assessment?.candidateid,
    liveExam?.candidateid,
    exam?.candidateid,
    user?.userid,
    user?.user_id,
  );

  const isInterview = useMemo(
    () =>
      Boolean(
        user?.role === "TemporaryCandidate" ||
          String(
            liveExam?.source_type ||
              liveAssessment?.source_type ||
              exam?.source_type ||
              assessment?.source_type ||
              "",
          ).toUpperCase() === "INTERVIEW" ||
          String(examId || "").toUpperCase().startsWith("INTEX-") ||
          String(assessmentId || "").toUpperCase().startsWith("INTASM-"),
      ),
    [
      user?.role,
      liveExam?.source_type,
      liveAssessment?.source_type,
      exam?.source_type,
      assessment?.source_type,
      examId,
      assessmentId,
    ],
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const monitoring = useWaitScreenMonitoring({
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
  });

  const { finishWaitingFlow, returnToDashboardSafe } = monitoring;

  const checkExamStatus = useCallback(async () => {
    if (finishedRef.current || returningRef.current || !examId || !accessToken) {
      setChecking(false);
      return;
    }

    try {
      const [examRaw, assessmentRaw] = await Promise.all([
        fetchExamById(examId),
        assessmentId ? fetchRawAssessmentById(assessmentId) : Promise.resolve(null),
      ]);

      const latestExam = normalizeExam(examRaw);
      const latestAssessment = normalizeAssessment(assessmentRaw);
      if (latestExam) setLiveExam(latestExam);
      if (latestAssessment) setLiveAssessment(latestAssessment);

      const examStatus = getExamStatus(latestExam);
      const assessmentStatus = getAssessmentStatus(latestAssessment);
      const multiSession = isMultiSession(latestExam, latestAssessment);
      const assessmentTerminal = isFinalizedAssessment(latestAssessment);
      const examTerminal =
        isPermanentlyClosedExam(latestExam, latestAssessment) ||
        (!multiSession && TERMINAL_EXAM_STATUSES.has(examStatus));
      const examRunning = examStatus === "RUNNING";
      const approvedToEnter = APPROVED_ENTRY_STATUSES.has(assessmentStatus);
      const pendingApproval = PENDING_ENTRY_STATUSES.has(assessmentStatus);
      const rejectedRequest = REJECTED_ENTRY_STATUSES.has(assessmentStatus);

      if (assessmentTerminal || examTerminal) {
        await finishWaitingFlow();
        return;
      }
      if (rejectedRequest) {
        setActionMsg(
          isInterview
            ? "Your permission request was declined by the interviewer."
            : "Your permission request was declined by the examiner.",
        );
        await returnToDashboardSafe();
        return;
      }
      if (
        examRunning &&
        approvedToEnter &&
        waitingSessionId &&
        !launchedRef.current &&
        !launchingRef.current
      ) {
        launchingRef.current = true;
        setActionMsg(
          isInterview
            ? "Interview started. Verifying your waiting session."
            : "Exam started. Verifying your waiting session.",
        );
        launchedRef.current = true;
        launchingRef.current = false;
        onExamStart?.();
        return;
      }
      if (examRunning && approvedToEnter && !waitingSessionId) {
        setActionMsg(
          "The waiting session is unavailable. Return to the dashboard and request late-entry permission.",
        );
        return;
      }
      if (examRunning && pendingApproval) {
        setActionMsg(
          isInterview
            ? "Your request is pending interviewer approval."
            : "Your request is pending examiner approval.",
        );
        return;
      }
      if (examRunning && !approvedToEnter && !pendingApproval) {
        setActionMsg(
          isInterview
            ? "The interview is running, but your entry is not approved yet."
            : "The exam is running, but your entry is not approved yet.",
        );
        return;
      }
      if (!examRunning && approvedToEnter) {
        setActionMsg(
          isInterview
            ? "Permission approved. The interview has not started yet."
            : "Permission approved. The assessment has not started yet.",
        );
        return;
      }
      setActionMsg(
        isInterview
          ? "Keep the camera and microphone enabled while waiting for the interview to go live."
          : "Keep the camera and microphone enabled while waiting for the exam to go live.",
      );
    } catch (error) {
      console.warn("Wait screen status check failed:", error);
      setActionMsg(
        error?.response?.data?.detail ||
          error?.message ||
          (isInterview ? "Failed to check interview status." : "Failed to check exam status."),
      );
    } finally {
      setChecking(false);
    }
  }, [
    examId,
    assessmentId,
    accessToken,
    isInterview,
    finishWaitingFlow,
    returnToDashboardSafe,
    onExamStart,
    waitingSessionId,
    setLiveExam,
    setLiveAssessment,
  ]);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void checkExamStatus();
    }, 0);
    return () => window.clearTimeout(initialTimer);
  }, [checkExamStatus]);

  useWaitScreenSockets({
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
  });

  const allowedSites = useMemo(
    () =>
      normalizeSites(
        liveAssessment?.allowedwebsites,
        liveExam?.allowedwebsites,
        assessment?.allowedwebsites,
        exam?.allowedwebsites,
      ),
    [assessment, exam, liveAssessment, liveExam],
  );

  return {
    now,
    checking,
    liveExam,
    liveAssessment,
    returning: monitoring.returning,
    actionMsg,
    monitoringReady: monitoring.monitoringReady,
    examId,
    assessmentId,
    candidateId,
    isInterview,
    allowedSites,
    currentExamStatus: getExamStatus(liveExam || exam),
    currentAssessmentStatus: getAssessmentStatus(liveAssessment || assessment),
    currentFinalStatus: getFinalStatus(liveAssessment || assessment),
    returnToDashboardSafe,
  };
}
