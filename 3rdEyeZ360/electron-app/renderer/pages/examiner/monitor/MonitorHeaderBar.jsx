import React from "react";
import {
  GhostButton,
  GradientButton,
  LogoutButton,
  StatusPill,
  ThemeToggle,
} from "../ui";
import { useExaminerMonitorContext } from "./ExaminerMonitorContext";
import { MonitorSessionControls } from "./MonitorSessionControls";

export function MonitorHeaderBar() {
  const {
    theme,
    toggleTheme,
    selectedExam,
    selectedExamId,
    setSelectedExam,
    setView,
    candidates,
    actionMsg,
    goBack,
    loadExamById,
    loadCandidates,
    loadReentryRequests,
    loadAttendance,
    thresholdError,
    isExamRunning,
    manualSessionEndAllowed,
    endingExam,
    setConfirmEndOpen,
    isMultiSessionExam,
    isExamStopped,
    stoppingExam,
    setConfirmStopOpen,
  } = useExaminerMonitorContext();

  return (
    <>
      <div className="ex-monitor__header">
        <GhostButton onClick={goBack} className="ex-monitor__back-btn">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Back
        </GhostButton>

        <div className="ex-monitor__exam-meta">
          <span className="ex-monitor__exam-name">{selectedExam?.name}</span>
          <span className="ex-monitor__exam-sub">
            <span>
              {candidates.length} candidate{candidates.length !== 1 ? "s" : ""}
            </span>
            <span aria-hidden="true" className="ex-monitor__sub-sep">
              •
            </span>
            <span className="ex-monitor__live-label">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
              </svg>
              Live monitor
            </span>
          </span>
        </div>

        <StatusPill status={selectedExam?.status} />
        {actionMsg ? <span className="ex-monitor__action-msg">{actionMsg}</span> : null}

        <div className="ex-monitor__header-controls">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <MonitorSessionControls />

          {isExamRunning && manualSessionEndAllowed ? (
            <GradientButton
              theme={theme}
              tone="warning"
              onClick={() => setConfirmEndOpen(true)}
              disabled={endingExam}
            >
              {endingExam ? "Ending..." : isMultiSessionExam ? "End Current Session" : "End Exam"}
            </GradientButton>
          ) : null}

          {isMultiSessionExam && !isExamStopped ? (
            <GradientButton
              theme={theme}
              tone="danger"
              onClick={() => setConfirmStopOpen(true)}
              disabled={stoppingExam}
            >
              {stoppingExam ? "Stopping..." : "Stop Exam"}
            </GradientButton>
          ) : null}

          <GhostButton
            onClick={() => {
              setSelectedExam(selectedExam);
              setView("assign");
            }}
          >
            Assign
          </GhostButton>

          <GhostButton
            onClick={() => {
              void loadExamById(selectedExamId);
              void loadCandidates(selectedExamId);
              void loadReentryRequests(selectedExamId);
              void loadAttendance(selectedExamId);
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refresh
          </GhostButton>

          <LogoutButton />
        </div>
      </div>

      {thresholdError ? <div className="ex-monitor__threshold-error">{thresholdError}</div> : null}
    </>
  );
}
