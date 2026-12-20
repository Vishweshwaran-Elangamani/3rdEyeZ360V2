import React, { useCallback, useEffect, useRef, useState } from "react";
import useAuthStore from "../../store/authStore";
import { useSocket } from "../../hooks/useSocket";
import useExaminerWebRTC from "../../hooks/useExaminerWebRTC";
import { useTheme } from "../../utils/theme";
import { normalizeExam } from "./utils/examinerUtils";
import CreateExam from "./create-exam/CreateExam";
import AssignCandidates from "./assign/AssignCandidates";
import ExaminerCumulativeReport from "./report/ExaminerCumulativeReport";
import ExaminerDashboardListView from "./dashboard/ExaminerDashboardListView";
import ExaminerLiveMonitor from "./monitor/ExaminerLiveMonitor";
import { ExaminerMonitorProvider } from "./monitor/ExaminerMonitorContext";
import { useExaminerData } from "./hooks/useExaminerData";
import { useExaminerReport } from "./hooks/useExaminerReport";
import { useExaminerSockets } from "./hooks/useExaminerSockets";
import { useExaminerExamControls } from "./hooks/useExaminerExamControls";
import { useExaminerCandidateActions } from "./hooks/useExaminerCandidateActions";

export default function ExaminerDashboard() {
  const { theme, toggleTheme } = useTheme();
  const { user, accessToken } = useAuthStore();
  const socket = useSocket(accessToken);

  const [view, setView] = useState("list");
  const [monitorTab, setMonitorTab] = useState("grid");
  const [attendanceSession, setAttendanceSession] = useState("SESSION_1");
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [candidateSearch, setCandidateSearch] = useState("");
  const [liveCategoryFilter, setLiveCategoryFilter] = useState("ONLINE");
  const [candidateEventTab, setCandidateEventTab] = useState("warnings");
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadPrivateMessages, setUnreadPrivateMessages] = useState({});
  const [unreadCommonMessages, setUnreadCommonMessages] = useState(0);
  const [actionMsg, setActionMsg] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const [clock, setClock] = useState(() => new Date());
  const actionTimerRef = useRef(null);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(
    () => () => {
      if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
    },
    [],
  );

  const flashActionMsg = useCallback((message, durationMs = 4000) => {
    setActionMsg(message);
    if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
    if (message) {
      actionTimerRef.current = window.setTimeout(() => setActionMsg(""), durationMs);
    }
  }, []);

  const data = useExaminerData({ accessToken, view, monitorTab, refreshTick });
  const examinerId = user?.userid || user?.user_id;

  const {
    streams: candidateCameraStreams,
    states: candidateCameraStates,
    requestStream: requestCandidateCamera,
  } = useExaminerWebRTC(socket, data.selectedExamId, examinerId);

  const report = useExaminerReport({
    setSelectedExam: data.setSelectedExam,
    setView,
    flashActionMsg,
  });

  const examControls = useExaminerExamControls({
    accessToken,
    socket,
    view,
    clock,
    exams: data.exams,
    selectedExam: data.selectedExam,
    selectedExamId: data.selectedExamId,
    setExams: data.setExams,
    setSelectedExam: data.setSelectedExam,
    setRefreshTick,
    loadExams: data.loadExams,
    loadExamById: data.loadExamById,
    loadCandidates: data.loadCandidates,
    loadReentryRequests: data.loadReentryRequests,
    loadAttendance: data.loadAttendance,
    flashActionMsg,
  });

  const candidateActions = useExaminerCandidateActions({
    socket,
    selectedExamId: data.selectedExamId,
    selectedCandidate: data.selectedCandidate,
    setCandidates: data.setCandidates,
    setSelectedCandidate: data.setSelectedCandidate,
    loadExamById: data.loadExamById,
    loadCandidates: data.loadCandidates,
    loadReentryRequests: data.loadReentryRequests,
    loadMonitoringEvents: data.loadMonitoringEvents,
    flashActionMsg,
  });

  useExaminerSockets({
    socket,
    view,
    selectedExam: data.selectedExam,
    selectedExamId: data.selectedExamId,
    candidates: data.candidates,
    selectedCandidateId: data.selectedCandidate?.candidateid,
    chatOpen,
    candidateCameraStreams,
    candidateCameraStates,
    requestCandidateCamera,
    setExams: data.setExams,
    setSelectedExam: data.setSelectedExam,
    setCandidates: data.setCandidates,
    setSelectedCandidate: data.setSelectedCandidate,
    setReentryRequests: data.setReentryRequests,
    setUnreadPrivateMessages,
    setUnreadCommonMessages,
    loadExams: data.loadExams,
    loadExamById: data.loadExamById,
    loadCandidates: data.loadCandidates,
    loadReentryRequests: data.loadReentryRequests,
    loadMonitoringEvents: data.loadMonitoringEvents,
  });

  const clearCandidateUnread = useCallback((candidateId) => {
    if (!candidateId) return;
    const key = String(candidateId);
    setUnreadPrivateMessages((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setUnreadCommonMessages(0);
  }, []);

  const openMonitor = async (exam) => {
    const normalized = normalizeExam(exam);
    data.setSelectedExam(normalized);
    data.setSelectedCandidate(null);
    data.setWarningEvents([]);
    data.setViolationEvents([]);
    setCandidateEventTab("warnings");
    report.closeEvidenceModal();
    data.setAttendanceData(null);
    data.setReentryRequests([]);
    setCandidateSearch("");
    setLiveCategoryFilter("ONLINE");
    setChatOpen(false);
    setUnreadPrivateMessages({});
    setUnreadCommonMessages(0);
    examControls.resetControlMenus();
    setView("monitor");
    setMonitorTab("grid");

    const [requests] = await Promise.all([
      data.loadReentryRequests(normalized?.examid),
      data.loadExamById(normalized?.examid),
      data.loadCandidates(normalized?.examid),
      data.loadAttendance(normalized?.examid),
    ]);
    const hasPending =
      Array.isArray(requests) && requests.some((r) => String(r.status).toUpperCase() === "PENDING");
    setMonitorTab(hasPending ? "requests" : "grid");
  };

  const goBack = () => {
    setView("list");
    data.setSelectedExam(null);
    data.setSelectedCandidate(null);
    data.setCandidates([]);
    data.setWarningEvents([]);
    data.setViolationEvents([]);
    setCandidateEventTab("warnings");
    report.closeEvidenceModal();
    data.setAttendanceData(null);
    data.setReentryRequests([]);
    setMonitorTab("grid");
    setUnreadPrivateMessages({});
    setUnreadCommonMessages(0);
    examControls.resetControlMenus();
    void data.loadExams();
  };

  if (view === "create") {
    return (
      <CreateExam
        onBack={() => setView("list")}
        onCreated={(newExam) => {
          const normalized = normalizeExam(newExam);
          if (!normalized?.examid) return;
          data.setExams((previous) =>
            previous.some((item) => item.examid === normalized.examid)
              ? previous.map((item) => (item.examid === normalized.examid ? normalized : item))
              : [normalized, ...previous],
          );
          data.setSelectedExam(normalized);
          setView("assign");
        }}
      />
    );
  }

  if (view === "assign") {
    return (
      <AssignCandidates
        exam={data.selectedExam}
        onBack={() => {
          data.setSelectedExam(null);
          setView("list");
        }}
      />
    );
  }

  if (view === "report") {
    return (
      <ExaminerCumulativeReport
        {...report}
        theme={theme}
        toggleTheme={toggleTheme}
        selectedExam={data.selectedExam}
        actionMsg={actionMsg}
        onBack={() => {
          setView("list");
          report.setReportData(null);
          data.setSelectedExam(null);
        }}
        onRefresh={() => report.openCumulativeReport(report.reportData?.exam || data.selectedExam)}
        onCloseEvidence={report.closeEvidenceModal}
      />
    );
  }

  if (view === "list") {
    return (
      <ExaminerDashboardListView
        theme={theme}
        toggleTheme={toggleTheme}
        user={user}
        clock={clock}
        exams={data.exams}
        mappedProjects={data.mappedProjects}
        loadingExams={data.loadingExams}
        pendingRequestCountsByExam={data.pendingRequestCountsByExam}
        actions={{
          onRefresh: () => {
            data.setLoadingExams(true);
            setRefreshTick((value) => value + 1);
          },
          onCreate: () => setView("create"),
          onMonitor: openMonitor,
          onReport: report.openCumulativeReport,
          onOpenRequests: (requestedExam) => {
            void openMonitor(requestedExam).then(() => setMonitorTab("requests"));
          },
          onAssign: (exam) => {
            data.setSelectedExam(exam);
            setView("assign");
          },
        }}
      />
    );
  }

  if (view === "monitor") {
    const monitorContextValue = {
      theme,
      toggleTheme,
      user,
      clock,
      actionMsg,
      setView,
      goBack,
      monitorTab,
      setMonitorTab,
      attendanceSession,
      setAttendanceSession,
      attendanceSearch,
      setAttendanceSearch,
      candidateSearch,
      setCandidateSearch,
      liveCategoryFilter,
      setLiveCategoryFilter,
      candidateEventTab,
      setCandidateEventTab,
      chatOpen,
      openChat: () => {
        setChatOpen(true);
        clearCandidateUnread(data.selectedCandidate?.candidateid);
      },
      closeChat: () => setChatOpen(false),
      unreadPrivateMessages,
      unreadCommonMessages,
      candidateCameraStreams,
      candidateCameraStates,
      requestCandidateCamera,
      onSelectCandidate: (candidate, examId) => {
        data.setSelectedCandidate(candidate);
        if (chatOpen) clearCandidateUnread(candidate?.candidateid);
        void data.loadCandidateIdentityReference(candidate.assessmentid);
        void data.loadMonitoringEvents(candidate.candidateid, examId);
      },
      onReviewRequestEvidence: (req, examId) => {
        const candidate = data.candidates.find(
          (item) => String(item.candidateid) === String(req.candidateid),
        );
        if (candidate) {
          data.setSelectedCandidate(candidate);
          void data.loadCandidateIdentityReference(candidate.assessmentid);
          setCandidateEventTab("violations");
          setMonitorTab("grid");
          void data.loadMonitoringEvents(candidate.candidateid, examId);
        }
      },
      ...data,
      ...examControls,
      ...candidateActions,
      ...report,
    };

    return (
      <ExaminerMonitorProvider value={monitorContextValue}>
        <ExaminerLiveMonitor />
      </ExaminerMonitorProvider>
    );
  }

  return null;
}
