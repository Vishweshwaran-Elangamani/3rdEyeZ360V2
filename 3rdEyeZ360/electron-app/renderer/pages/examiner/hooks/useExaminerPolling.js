import { useEffect } from "react";
import {
  fetchExamAssessments,
  fetchExamAttendance,
  fetchExamById,
  fetchExaminerExams,
  fetchExaminerProjects,
  fetchMonitoringEvents,
  fetchPendingRequests,
} from "../../../services/api/examinerApi";

export function useExaminerPolling({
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
}) {
  useEffect(() => {
    if (!accessToken) return undefined;
    let cancelled = false;
    fetchExaminerProjects()
      .then((projects) => {
        if (!cancelled) setMappedProjects(projects);
      })
      .catch(() => {
        if (!cancelled) setMappedProjects([]);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, setMappedProjects]);

  useEffect(() => {
    if (view !== "list" || !accessToken) return undefined;
    let cancelled = false;
    fetchExaminerExams()
      .then((rows) => {
        if (!cancelled) setExams(rows);
      })
      .catch((error) => {
        console.error("loadExams:", error.message);
      })
      .finally(() => {
        if (!cancelled) setLoadingExams(false);
      });
    return () => {
      cancelled = true;
    };
  }, [view, accessToken, refreshTick, setExams, setLoadingExams]);

  useEffect(() => {
    if (view !== "list" || exams.length === 0) return undefined;
    let cancelled = false;
    Promise.all(
      exams
        .filter((exam) => exam?.examid)
        .map((exam) => fetchPendingRequests(exam.examid).catch(() => [])),
    )
      .then((responses) => {
        if (!cancelled) setReentryRequests(responses.flat().filter(Boolean));
      })
      .catch((error) => {
        console.error("loadListRequestBadges:", error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [view, exams, setReentryRequests]);

  useEffect(() => {
    if (view !== "monitor" || !selectedExamId) return undefined;
    let cancelled = false;
    Promise.allSettled([
      fetchExamById(selectedExamId),
      fetchExamAssessments(selectedExamId),
      fetchPendingRequests(selectedExamId),
      fetchExamAttendance(selectedExamId),
    ]).then(([examRes, candRes, reqRes, attRes]) => {
      if (cancelled) return;
      if (examRes.status === "fulfilled" && examRes.value) {
        setSelectedExam(examRes.value);
        setExams((prev) => prev.map((e) => (e.examid === selectedExamId ? examRes.value : e)));
      }
      if (candRes.status === "fulfilled") setCandidates(candRes.value);
      if (reqRes.status === "fulfilled") setReentryRequests(reqRes.value);
      if (attRes.status === "fulfilled") setAttendanceData(attRes.value);
    });
    return () => {
      cancelled = true;
    };
  }, [
    view,
    selectedExamId,
    setSelectedExam,
    setExams,
    setCandidates,
    setReentryRequests,
    setAttendanceData,
  ]);

  useEffect(() => {
    if (view !== "monitor" || monitorTab !== "attendance" || !selectedExamId) return undefined;
    let cancelled = false;
    const pollAttendance = () => {
      fetchExamAttendance(selectedExamId)
        .then((data) => {
          if (!cancelled) {
            setAttendanceData(data);
            setAttendanceError("");
          }
        })
        .catch((error) => {
          if (!cancelled) {
            setAttendanceError(
              error?.response?.data?.detail || error?.message || "Attendance could not be loaded.",
            );
          }
        });
    };
    pollAttendance();
    const timer = window.setInterval(pollAttendance, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [view, monitorTab, selectedExamId, setAttendanceData, setAttendanceError]);

  useEffect(() => {
    if (view !== "monitor" || monitorTab !== "grid" || !selectedExamId || !selectedCandidateId) {
      return undefined;
    }
    let cancelled = false;
    const syncEvents = () => {
      fetchMonitoringEvents(selectedExamId, selectedCandidateId)
        .then((data) => {
          if (!cancelled) applyMonitoringEventsPayload(selectedCandidateId, data);
        })
        .catch((error) => {
          console.error("syncMonitoringEvents:", error.message);
        });
    };
    syncEvents();
    const timer = window.setInterval(syncEvents, 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [view, monitorTab, selectedExamId, selectedCandidateId, applyMonitoringEventsPayload]);
}
