import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  canonicalStatus,
  normalizeAssessment,
  normalizeExam,
  normalizeSites,
  pick,
} from "./activeExamUtils";

export function useActiveExamState({ exam, assessment, user, waitingSessionId }) {
  const normalizedExam = useMemo(() => normalizeExam(exam), [exam]);
  const normalizedAssessment = useMemo(() => normalizeAssessment(assessment), [assessment]);

  const initialSessionId = assessment?.activesessionid || assessment?.active_session_id || null;
  const initialStatus = String(
    assessment?.assessmentstatus || assessment?.assessment_status || assessment?.status || "",
  )
    .trim()
    .toUpperCase();

  const completedRef = useRef(false);
  const returningRef = useRef(false);
  const sessionIdRef = useRef(initialSessionId);
  const entryGrantedRef = useRef(
    Boolean(initialSessionId) && ["ACTIVE", "PAUSED"].includes(initialStatus),
  );
  const intentionalExitRef = useRef(false);
  const monitoringStartedRef = useRef(false);
  const thresholdExitRef = useRef(false);
  const removalNoticeRef = useRef(false);

  const sharedRefs = useMemo(
    () => ({
      completedRef,
      returningRef,
      sessionIdRef,
      entryGrantedRef,
      intentionalExitRef,
      monitoringStartedRef,
      thresholdExitRef,
      removalNoticeRef,
    }),
    [],
  );

  const [examOverride, setExamOverride] = useState({ source: normalizedExam, value: null });
  const [assessmentOverride, setAssessmentOverride] = useState({
    source: normalizedAssessment,
    value: null,
  });
  const [activeTab, setActiveTab] = useState(0);
  const [returning, setReturning] = useState(false);
  const [allowedSitesOpen, setAllowedSitesOpen] = useState(false);
  const [violationsOpen, setViolationsOpen] = useState(false);
  const [progressiveWarning, setProgressiveWarning] = useState(null);
  const [identityBlocked, setIdentityBlocked] = useState(false);
  const [identityBlockDetails, setIdentityBlockDetails] = useState(null);
  const [pauseLocked, setPauseLocked] = useState(
    canonicalStatus(normalizedAssessment?.status) === "PAUSED",
  );

  const liveExam = useMemo(
    () =>
      examOverride.source === normalizedExam && examOverride.value
        ? examOverride.value
        : normalizedExam,
    [normalizedExam, examOverride],
  );
  const liveAssessment = useMemo(
    () =>
      assessmentOverride.source === normalizedAssessment && assessmentOverride.value
        ? assessmentOverride.value
        : normalizedAssessment,
    [normalizedAssessment, assessmentOverride],
  );

  const setLiveExam = useCallback(
    (updater) => {
      setExamOverride((prev) => {
        const base = prev.source === normalizedExam && prev.value ? prev.value : normalizedExam;
        const nextVal = typeof updater === "function" ? updater(base) : updater;
        return { source: normalizedExam, value: nextVal };
      });
    },
    [normalizedExam],
  );

  const setLiveAssessment = useCallback(
    (updater) => {
      setAssessmentOverride((prev) => {
        const base =
          prev.source === normalizedAssessment && prev.value ? prev.value : normalizedAssessment;
        const nextVal = typeof updater === "function" ? updater(base) : updater;
        return { source: normalizedAssessment, value: nextVal };
      });
    },
    [normalizedAssessment],
  );

  useEffect(() => {
    if (waitingSessionId && !sessionIdRef.current) {
      sessionIdRef.current = waitingSessionId;
    }
  }, [waitingSessionId]);

  const examId = pick(
    liveAssessment?.examid,
    normalizedAssessment?.examid,
    liveExam?.examid,
    normalizedExam?.examid,
  );
  const assessmentId = pick(
    liveAssessment?.assessmentid,
    normalizedAssessment?.assessmentid,
    liveExam?.assessmentid,
    normalizedExam?.assessmentid,
  );
  const candidateId = pick(
    liveAssessment?.candidateid,
    normalizedAssessment?.candidateid,
    liveExam?.candidateid,
    normalizedExam?.candidateid,
    user?.userid,
    user?.user_id,
  );

  const isTemporaryInterview = String(assessmentId || "").startsWith("INTASM-IASN-");
  const isInterviewSession = Boolean(
    isTemporaryInterview ||
      String(
        exam?.source_type ||
          assessment?.source_type ||
          liveExam?.source_type ||
          liveAssessment?.source_type ||
          "",
      ).toUpperCase() === "INTERVIEW" ||
      String(examId || "").toUpperCase().startsWith("INTEX-") ||
      String(assessmentId || "").toUpperCase().startsWith("INTASM-"),
  );
  const nativeLive =
    String(
      normalizedExam?.interview_mode || liveExam?.interview_mode || exam?.interview_mode || "",
    ).toUpperCase() === "NATIVE_LIVE";
  const nativeAssignmentId = String(assessmentId || "").replace(/^INTASM-/, "");

  const allowedSitesKey = normalizeSites(
    normalizedAssessment?.allowedwebsites,
    normalizedExam?.allowedwebsites,
    liveAssessment?.allowedwebsites,
    liveExam?.allowedwebsites,
  ).join("|");
  const allowedSites = useMemo(
    () => (allowedSitesKey ? allowedSitesKey.split("|") : []),
    [allowedSitesKey],
  );
  const safeActiveTab = activeTab > allowedSites.length - 1 ? 0 : activeTab;

  const merged = useMemo(
    () => ({
      ...(normalizedExam || {}),
      ...(normalizedAssessment || {}),
      ...(liveExam || {}),
      ...(liveAssessment || {}),
    }),
    [normalizedExam, normalizedAssessment, liveExam, liveAssessment],
  );

  const activeUrl = allowedSites[safeActiveTab] || allowedSites[0] || null;
  const assessmentStatus =
    liveAssessment?.status || normalizedAssessment?.status || merged.status || "—";
  const examStatus = liveExam?.examstatus || liveExam?.status || merged.examstatus || "—";
  const isExamRunning = canonicalStatus(examStatus) === "RUNNING";
  const isPaused =
    pauseLocked ||
    canonicalStatus(assessmentStatus) === "PAUSED" ||
    canonicalStatus(examStatus) === "PAUSED";

  const markExamCompleted = useCallback(() => {
    if (completedRef.current) return false;
    completedRef.current = true;
    intentionalExitRef.current = true;
    entryGrantedRef.current = false;
    sessionIdRef.current = null;
    monitoringStartedRef.current = false;
    return true;
  }, []);

  const beginReturning = useCallback(() => {
    if (completedRef.current || returningRef.current) return false;
    returningRef.current = true;
    setReturning(true);
    return true;
  }, []);

  const endReturning = useCallback(() => {
    setReturning(false);
    returningRef.current = false;
  }, []);

  return {
    normalizedExam,
    liveExam,
    setLiveExam,
    liveAssessment,
    setLiveAssessment,
    sharedRefs,
    markExamCompleted,
    beginReturning,
    endReturning,
    examId,
    assessmentId,
    candidateId,
    isTemporaryInterview,
    isInterviewSession,
    nativeLive,
    nativeAssignmentId,
    allowedSites,
    activeTab: safeActiveTab,
    setActiveTab,
    activeUrl,
    merged,
    examName: merged.name || normalizedExam?.name || "Exam",
    assessmentStatus,
    examStatus,
    isExamRunning,
    isPaused,
    setPauseLocked,
    returning,
    setReturning,
    allowedSitesOpen,
    setAllowedSitesOpen,
    violationsOpen,
    setViolationsOpen,
    progressiveWarning,
    setProgressiveWarning,
    identityBlocked,
    setIdentityBlocked,
    identityBlockDetails,
    setIdentityBlockDetails,
  };
}
