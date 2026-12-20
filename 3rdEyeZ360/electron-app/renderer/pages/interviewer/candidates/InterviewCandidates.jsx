import React, { useState } from "react";
import useAuthStore from "../../../store/authStore";
import useSocket from "../../../hooks/useSocket";
import { useInterviewMonitor } from "../../../components/interview/monitor/InterviewLiveMonitor";
import InterviewReportView from "../../../components/interview/report/InterviewReportView";
import { useTheme } from "../../../utils/theme";
import { useInterviewCandidatesData } from "./useInterviewCandidatesData";
import { useInterviewSessionControl } from "./useInterviewSessionControl";
import { useCandidateResumePanel } from "./useCandidateResumePanel";
import { CandidateMonitorView } from "./CandidateMonitorView";
import { CandidateListView } from "./CandidateListView";
import "../../../styles/interviewer/InterviewCandidates.css";

export default function InterviewCandidates({ interview, onBack }) {
  const { theme, toggleTheme } = useTheme();
  const { accessToken } = useAuthStore();
  const socket = useSocket(accessToken);

  const [reportAssignmentId, setReportAssignmentId] = useState(null);
  const [showReport, setShowReport] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const data = useInterviewCandidatesData({ interview, socket });
  const monitor = useInterviewMonitor(data.opened?.assignment_id || null);
  const session = useInterviewSessionControl({
    opened: data.opened,
    setOpened: data.setOpened,
    setError: data.setError,
    load: data.load,
  });
  const panel = useCandidateResumePanel();

  if (showReport) {
    return (
      <InterviewReportView
        interview={interview}
        initialAssignmentId={reportAssignmentId}
        onBack={() => {
          setShowReport(false);
          setReportAssignmentId(null);
        }}
      />
    );
  }

  if (data.opened) {
    return (
      <CandidateMonitorView
        theme={theme}
        toggleTheme={toggleTheme}
        interview={interview}
        opened={data.opened}
        projectLabel={data.projectLabel}
        monitor={monitor}
        session={session}
        panel={panel}
        error={data.error}
        onBackToList={() => {
          data.setOpened(null);
          panel.closeRightPanel();
          data.setError("");
          session.setNotice("");
          void data.load({ silent: true });
        }}
        onRefresh={() => void data.load({ silent: true })}
      />
    );
  }

  return (
    <CandidateListView
      theme={theme}
      toggleTheme={toggleTheme}
      interview={interview}
      projectLabel={data.projectLabel}
      isProjectScoped={data.isProjectScoped}
      rows={data.rows}
      available={data.available}
      chosen={data.chosen}
      setChosen={data.setChosen}
      loading={data.loading}
      saving={data.saving}
      error={data.error}
      candidateSearch={candidateSearch}
      setCandidateSearch={setCandidateSearch}
      statusFilter={statusFilter}
      setStatusFilter={setStatusFilter}
      onBack={onBack}
      onRefresh={() => void data.load()}
      onAssign={() => void data.assign()}
      onOpenCandidate={(row) => {
        data.setOpened(row);
        data.setError("");
        session.setNotice("");
      }}
      onOpenReport={(assignmentId) => {
        setReportAssignmentId(assignmentId);
        setShowReport(true);
      }}
    />
  );
}
