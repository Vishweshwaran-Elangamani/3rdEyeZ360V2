import { useCallback, useMemo, useState } from "react";
import {
  fetchExamAssessments,
  fetchExamAttendance,
  fetchExamById,
  fetchExaminerExams,
  fetchIdentityReference,
  fetchMonitoringEvents,
  fetchPendingRequests,
} from "../../../services/api/examinerApi";
import { useExaminerPolling } from "./useExaminerPolling";

export function useExaminerData({ accessToken, view, monitorTab, refreshTick }) {
  const [exams, setExams] = useState([]);
  const [mappedProjects, setMappedProjects] = useState([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [selectedExam, setSelectedExam] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [attendanceData, setAttendanceData] = useState(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  const [reentryRequests, setReentryRequests] = useState([]);
  const [candidateIdentityReference, setCandidateIdentityReference] = useState(null);
  const [candidateIdentityLoading, setCandidateIdentityLoading] = useState(false);
  const [candidateIdentityError, setCandidateIdentityError] = useState("");
  const [warningEvents, setWarningEvents] = useState([]);
  const [violationEvents, setViolationEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(false);

  const selectedExamId = selectedExam?.examid ?? selectedExam?.exam_id ?? null;
  const selectedCandidateId = selectedCandidate?.candidateid ?? null;

  const pendingRequestsCount = useMemo(
    () => reentryRequests.filter((r) => String(r.status).toUpperCase() === "PENDING").length,
    [reentryRequests],
  );

  const pendingRequestCountsByExam = useMemo(() => {
    const counts = {};
    for (const request of reentryRequests) {
      if (String(request.status).toUpperCase() !== "PENDING" || !request.examid) continue;
      const examId = String(request.examid);
      counts[examId] = Number(counts[examId] || 0) + 1;
    }
    return counts;
  }, [reentryRequests]);

  const applyMonitoringEventsPayload = useCallback((candidateId, data) => {
    const warnings = data.warnings || [];
    const violationsList = data.violations || [];
    setWarningEvents(warnings);
    setViolationEvents(violationsList);

    const mergeCounts = (item) => ({
      ...item,
      warningcount: data.warningcount ?? data.warning_count ?? warnings.length,
      violationcount: data.violationcount ?? data.violation_count ?? violationsList.length,
      credibilityscore: data.credibilityscore ?? data.credibility_score ?? item.credibilityscore,
    });

    setCandidates((previous) =>
      previous.map((candidate) =>
        String(candidate.candidateid) === String(candidateId) ? mergeCounts(candidate) : candidate,
      ),
    );
    setSelectedCandidate((previous) =>
      previous && String(previous.candidateid) === String(candidateId)
        ? mergeCounts(previous)
        : previous,
    );
  }, []);

  const loadExams = useCallback(async () => {
    setLoadingExams(true);
    try {
      const rows = await fetchExaminerExams();
      setExams(rows);
      if (view === "monitor" && selectedExamId) {
        const latest = rows.find((item) => item.examid === selectedExamId);
        if (latest) setSelectedExam(latest);
      }
    } catch (error) {
      console.error("loadExams:", error.message);
    } finally {
      setLoadingExams(false);
    }
  }, [selectedExamId, view]);

  const loadExamById = useCallback(async (examId) => {
    if (!examId) return null;
    try {
      const normalized = await fetchExamById(examId);
      setSelectedExam(normalized);
      setExams((prev) => prev.map((e) => (e.examid === examId ? normalized : e)));
      return normalized;
    } catch (error) {
      console.error("loadExamById:", error.message);
      return null;
    }
  }, []);

  const loadCandidates = useCallback(async (examId) => {
    if (!examId) return;
    try {
      const rows = await fetchExamAssessments(examId);
      setCandidates(rows);
    } catch (error) {
      console.error("loadCandidates:", error.message);
    }
  }, []);

  const loadAttendance = useCallback(async (examId) => {
    if (!examId) return;
    setAttendanceLoading(true);
    setAttendanceError("");
    try {
      const data = await fetchExamAttendance(examId);
      setAttendanceData(data);
    } catch (error) {
      setAttendanceError(
        error?.response?.data?.detail || error?.message || "Attendance could not be loaded.",
      );
    } finally {
      setAttendanceLoading(false);
    }
  }, []);

  const loadCandidateIdentityReference = useCallback(async (assessmentId) => {
    if (!assessmentId) return null;
    setCandidateIdentityLoading(true);
    setCandidateIdentityError("");
    setCandidateIdentityReference(null);
    try {
      const reference = await fetchIdentityReference(assessmentId);
      setCandidateIdentityReference(reference);
      return reference;
    } catch (error) {
      if (error?.response?.status !== 404) {
        setCandidateIdentityError(
          error?.response?.data?.detail ||
            error?.message ||
            "Identity reference could not be loaded.",
        );
      }
      return null;
    } finally {
      setCandidateIdentityLoading(false);
    }
  }, []);

  const loadMonitoringEvents = useCallback(
    async (candidateId, examId, { silent = false } = {}) => {
      if (!candidateId || !examId) return null;
      if (!silent) setEventsLoading(true);
      try {
        const data = await fetchMonitoringEvents(examId, candidateId);
        applyMonitoringEventsPayload(candidateId, data);
        return data;
      } catch (error) {
        console.error("loadMonitoringEvents:", error.message);
        setWarningEvents([]);
        setViolationEvents([]);
        return null;
      } finally {
        if (!silent) setEventsLoading(false);
      }
    },
    [applyMonitoringEventsPayload],
  );

  const loadReentryRequests = useCallback(
    async (examIdArg) => {
      const examId = examIdArg ?? selectedExamId;
      if (!examId) {
        setReentryRequests([]);
        return [];
      }
      try {
        const rows = await fetchPendingRequests(examId);
        setReentryRequests(rows);
        return rows;
      } catch (error) {
        console.error("loadReentryRequests:", error.message);
        setReentryRequests([]);
        return [];
      }
    },
    [selectedExamId],
  );

  useExaminerPolling({
    accessToken,
    view,
    monitorTab,
    refreshTick,
    exams,
    selectedExamId,
    selectedCandidateId,
    setExams,
    setMappedProjects,
    setLoadingExams,
    setSelectedExam,
    setCandidates,
    setReentryRequests,
    setAttendanceData,
    setAttendanceError,
    applyMonitoringEventsPayload,
  });

  return {
    exams,
    setExams,
    mappedProjects,
    loadingExams,
    setLoadingExams,
    selectedExam,
    setSelectedExam,
    selectedExamId,
    candidates,
    setCandidates,
    selectedCandidate,
    setSelectedCandidate,
    attendanceData,
    setAttendanceData,
    attendanceLoading,
    attendanceError,
    reentryRequests,
    setReentryRequests,
    pendingRequestsCount,
    pendingRequestCountsByExam,
    candidateIdentityReference,
    candidateIdentityLoading,
    candidateIdentityError,
    warningEvents,
    setWarningEvents,
    violationEvents,
    setViolationEvents,
    eventsLoading,
    loadExams,
    loadExamById,
    loadCandidates,
    loadAttendance,
    loadCandidateIdentityReference,
    loadMonitoringEvents,
    loadReentryRequests,
  };
}
