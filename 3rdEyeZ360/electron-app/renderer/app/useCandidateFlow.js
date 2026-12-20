import { useCallback, useEffect, useRef, useState } from "react";
import useExamStore from "../store/examStore";
import {
  enterCandidateAssessment,
  fetchExamById,
  fetchRawAssessmentById,
  fetchRawUpcomingAssessments,
} from "../services/api/candidateApi";
import {
  DIRECT_EXAM_STATUSES,
  RETRY_APPROVED_STATUSES,
  canGoDirectToExam,
  choosePrimaryAssessment,
  cleanupElectronSession,
  firstValue,
  getAssessmentStatus,
  getExamStatus,
  mergeExamAssessment,
  normalizeAssessment,
  normalizeExam,
  routeFromLiveState,
  shouldWait,
  toUpper,
} from "./appFlowUtils";

export function useCandidateFlow({
  user,
  accessToken,
  socket,
  screen,
  isLoggingOut,
  navigateTo,
}) {
  const {
    currentExam,
    currentAssessment,
    setExam,
    setAssessment,
    waitingSessionId,
    setWaitingSessionId,
    clearWaitingSession,
  } = useExamStore();

  const [precheckArtifacts, setPrecheckArtifacts] = useState(null);

  const screenRef = useRef(screen);
  const isLoggingOutRef = useRef(isLoggingOut);
  const examRef = useRef(currentExam);
  const assessmentRef = useRef(currentAssessment);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    isLoggingOutRef.current = isLoggingOut;
  }, [isLoggingOut]);

  useEffect(() => {
    examRef.current = currentExam;
  }, [currentExam]);

  useEffect(() => {
    assessmentRef.current = currentAssessment;
  }, [currentAssessment]);

  const fetchCandidateUpcoming = useCallback(async () => {
    if (!accessToken) return [];
    try {
      return await fetchRawUpcomingAssessments();
    } catch (error) {
      console.warn("Failed to load candidate upcoming exams:", error);
      return [];
    }
  }, [accessToken]);

  const fetchLiveAssessment = useCallback(
    async (assessmentId) => {
      if (!assessmentId || !accessToken) return null;
      try {
        return normalizeAssessment(await fetchRawAssessmentById(assessmentId));
      } catch (error) {
        console.warn("Failed to fetch live assessment:", error);
        return null;
      }
    },
    [accessToken],
  );

  const fetchLiveExam = useCallback(
    async (examId) => {
      if (!examId || !accessToken) return null;
      try {
        return normalizeExam(await fetchExamById(examId));
      } catch (error) {
        console.warn("Failed to fetch live exam:", error);
        return null;
      }
    },
    [accessToken],
  );

  const loadPrimaryCandidateState = useCallback(async () => {
    const rows = await fetchCandidateUpcoming();
    const primaryAssessment = choosePrimaryAssessment(rows);

    if (!primaryAssessment) {
      setAssessment(null);
      setExam(null);
      return { assessment: null, exam: null, merged: null };
    }

    const liveAssessment = primaryAssessment.assessmentid
      ? await fetchLiveAssessment(primaryAssessment.assessmentid)
      : primaryAssessment;

    const baseAssessment = liveAssessment || primaryAssessment;
    const liveExam = baseAssessment?.examid ? await fetchLiveExam(baseAssessment.examid) : null;
    const merged = mergeExamAssessment(liveExam, baseAssessment);

    setAssessment(baseAssessment);
    setExam(merged);
    return { assessment: baseAssessment, exam: liveExam, merged };
  }, [fetchCandidateUpcoming, fetchLiveAssessment, fetchLiveExam, setAssessment, setExam]);

  const refreshCurrentCandidateState = useCallback(async () => {
    const currentAssessmentId = firstValue(
      assessmentRef.current?.assessmentid,
      examRef.current?.assessmentid,
    );
    const currentExamId = firstValue(assessmentRef.current?.examid, examRef.current?.examid);

    if (!currentAssessmentId && !currentExamId) {
      return { assessment: null, exam: null, merged: null };
    }

    const [liveAssessment, liveExam] = await Promise.all([
      fetchLiveAssessment(currentAssessmentId),
      fetchLiveExam(currentExamId),
    ]);
    const merged = mergeExamAssessment(liveExam, liveAssessment);

    if (liveAssessment) setAssessment(liveAssessment);
    if (merged) setExam(merged);
    return { assessment: liveAssessment, exam: liveExam, merged };
  }, [fetchLiveAssessment, fetchLiveExam, setAssessment, setExam]);

  const handleEnterExam = useCallback(
    async (examLike) => {
      if (isLoggingOutRef.current) return;

      const rawAssessment = normalizeAssessment(examLike);
      const liveAssessment = rawAssessment?.assessmentid
        ? await fetchLiveAssessment(rawAssessment.assessmentid)
        : rawAssessment;
      const baseAssessment = liveAssessment || rawAssessment;
      const liveExam = baseAssessment?.examid
        ? await fetchLiveExam(baseAssessment.examid)
        : normalizeExam(examLike);
      const merged = mergeExamAssessment(liveExam, baseAssessment);

      setAssessment(baseAssessment);
      setExam(merged);
      setPrecheckArtifacts(null);
      navigateTo("precheck");
    },
    [fetchLiveAssessment, fetchLiveExam, navigateTo, setAssessment, setExam],
  );

  const handlePreCheckPass = useCallback(
    (artifacts) => {
      if (isLoggingOutRef.current) return;
      setPrecheckArtifacts(artifacts || null);
      navigateTo("instructions");
    },
    [navigateTo],
  );

  const handleStartMonitoring = useCallback(async () => {
    if (isLoggingOutRef.current) return;

    const merged = mergeExamAssessment(examRef.current, assessmentRef.current);
    const assessmentId = merged?.assessmentid;
    const examStatus = getExamStatus(merged);
    const assessmentStatus = getAssessmentStatus(merged);
    if (!assessmentId || !accessToken) return;

    if (socket && merged && user) {
      socket.emit("join_exam", {
        examid: merged.examid,
        assessmentid: assessmentId,
        candidateid: user?.userid || user?.user_id,
        role: "Candidate",
      });
    }

    if (examStatus !== "RUNNING") {
      try {
        const waitingId =
          waitingSessionId ||
          globalThis.crypto?.randomUUID?.() ||
          `WAIT-${Date.now()}-${Math.random().toString(16).slice(2)}`;

        const data = await enterCandidateAssessment(assessmentId, {
          sessionId: waitingId,
          fromWaitingRoom: true,
        });

        if (data?.waiting !== true) {
          throw new Error("The backend did not register the waiting session.");
        }

        const registeredId = data?.sessionid || data?.session_id || waitingId;
        setWaitingSessionId(registeredId);

        if (data?.assessment) {
          const nextAssessment = normalizeAssessment(data.assessment);
          setAssessment(nextAssessment);
          setExam(mergeExamAssessment(examRef.current, nextAssessment));
        }

        navigateTo("wait");
        return;
      } catch (error) {
        console.error("Waiting-room registration failed", error);
        clearWaitingSession();
        await loadPrimaryCandidateState();
        navigateTo("candidate-dashboard");
        return;
      }
    }

    if (RETRY_APPROVED_STATUSES.has(assessmentStatus)) {
      clearWaitingSession();
      navigateTo("exam");
      return;
    }

    await loadPrimaryCandidateState();
    navigateTo("candidate-dashboard");
  }, [
    accessToken,
    clearWaitingSession,
    loadPrimaryCandidateState,
    navigateTo,
    setAssessment,
    setExam,
    setWaitingSessionId,
    socket,
    user,
    waitingSessionId,
  ]);

  const handleReturnToDashboard = useCallback(async () => {
    setPrecheckArtifacts(null);
    await cleanupElectronSession();
    await loadPrimaryCandidateState();
    if (!isLoggingOutRef.current) navigateTo("candidate-dashboard");
  }, [loadPrimaryCandidateState, navigateTo]);

  useEffect(() => {
    if (!socket || isLoggingOut) return undefined;

    const onExamStarted = async () => {
      if (isLoggingOutRef.current) return;
      if (!["wait", "candidate-dashboard"].includes(screenRef.current)) return;

      const latest = await refreshCurrentCandidateState();
      const merged = latest.merged;
      if (!merged) return;

      const status = getAssessmentStatus(merged);
      if (status === "PAUSED") {
        navigateTo("exam");
      } else if (
        canGoDirectToExam(merged) &&
        (useExamStore.getState().waitingSessionId || DIRECT_EXAM_STATUSES.has(status))
      ) {
        navigateTo("exam");
      } else if (shouldWait(merged)) {
        navigateTo("wait");
      }
    };

    const onControlCommand = async (payload) => {
      if (isLoggingOutRef.current) return;

      const action = toUpper(payload?.action ?? payload);
      if (action === "TERMINATE") {
        if (screenRef.current === "wait" || screenRef.current === "exam") {
          navigateTo("complete");
        }
        return;
      }

      if (screenRef.current === "wait" || screenRef.current === "exam") {
        const latest = await refreshCurrentCandidateState();
        const next = routeFromLiveState(
          latest.merged,
          screenRef.current,
          useExamStore.getState().waitingSessionId,
        );
        navigateTo(next);
      }
    };

    socket.on("exam_started", onExamStarted);
    socket.on("control_command", onControlCommand);
    return () => {
      socket.off("exam_started", onExamStarted);
      socket.off("control_command", onControlCommand);
    };
  }, [socket, isLoggingOut, navigateTo, refreshCurrentCandidateState]);

  const handleExamComplete = useCallback(() => {
    navigateTo("complete");
  }, [navigateTo]);

  const clearPrecheckArtifacts = useCallback(() => {
    setPrecheckArtifacts(null);
  }, []);

  return {
    currentExam,
    currentAssessment,
    precheckArtifacts,
    clearPrecheckArtifacts,
    handleEnterExam,
    handlePreCheckPass,
    handleStartMonitoring,
    handleReturnToDashboard,
    handleExamComplete,
  };
}
