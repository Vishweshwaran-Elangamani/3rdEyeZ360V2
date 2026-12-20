import React, { useMemo } from "react";
import { THEMES } from "../../../utils/theme";
import { MonitorTabButton } from "../ui";
import {
  ConfirmModal,
  EvidenceModal,
  ReasonModal,
  RequestRejectionModal,
  TransitionOverlay,
} from "../modals";
import ExaminerAttendanceTab from "./ExaminerAttendanceTab";
import ExaminerRequestsTab from "./ExaminerRequestsTab";
import { useExaminerMonitorContext } from "./ExaminerMonitorContext";
import { MonitorHeaderBar } from "./MonitorHeaderBar";
import { MonitorGridPane } from "./MonitorGridPane";
import { MonitorDetailPanel } from "./MonitorDetailPanel";
import { getReasonMeta } from "./monitorUtils";
import "../../../styles/examiner/ExaminerLiveMonitor.css";

export default function ExaminerLiveMonitor() {
  const {
    theme,
    selectedExamId,
    candidates,
    onReviewRequestEvidence,
    monitorTab,
    setMonitorTab,
    attendanceData,
    attendanceLoading,
    attendanceError,
    attendanceSession,
    setAttendanceSession,
    attendanceSearch,
    setAttendanceSearch,
    reentryRequests,
    pendingRequestsCount,
    reviewingRequestId,
    handleReentryReview,
    clock,
    isMultiSessionExam,
    endingExam,
    confirmEndOpen,
    setConfirmEndOpen,
    performEndExam,
    stoppingExam,
    confirmStopOpen,
    setConfirmStopOpen,
    performStopExam,
    reasonModal,
    setReasonModal,
    reasonText,
    setReasonText,
    reasonWorking,
    performAction,
    requestRejectionModal,
    setRequestRejectionModal,
    requestRejectionReason,
    setRequestRejectionReason,
    dismissViolationModal,
    setDismissViolationModal,
    dismissViolationReason,
    setDismissViolationReason,
    dismissingViolationId,
    dismissViolation,
    evidenceModalOpen,
    selectedEvidence,
    evidenceLoading,
    evidenceError,
    closeEvidenceModal,
    transition,
  } = useExaminerMonitorContext();

  const t = THEMES[theme] || THEMES.dark;
  const reasonMeta = getReasonMeta(reasonModal?.action, t);

  const attendanceSessions = useMemo(
    () => attendanceData?.sessions || [],
    [attendanceData?.sessions],
  );
  const selectedAttendanceSession = useMemo(
    () =>
      attendanceSessions.find((item) => `SESSION_${item.session_number}` === attendanceSession) ||
      attendanceSessions[0],
    [attendanceSessions, attendanceSession],
  );
  const filteredAttendanceRows = useMemo(() => {
    const rows =
      attendanceSession === "NEVER_ATTENDED"
        ? attendanceData?.never_attended_candidates || []
        : selectedAttendanceSession?.attended_candidates || [];
    const query = attendanceSearch.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((item) =>
      [item.candidate_name, item.candidate_id, item.candidate_email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [attendanceSession, attendanceData, selectedAttendanceSession, attendanceSearch]);

  return (
    <div data-theme={theme} className="ex-monitor">
      <MonitorHeaderBar />

      <div className="ex-monitor__tab-bar">
        <MonitorTabButton
          active={monitorTab === "grid"}
          label="Live Grid"
          onClick={() => setMonitorTab("grid")}
          icon={
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
          }
        />
        <MonitorTabButton
          active={monitorTab === "attendance"}
          label="Attendance"
          count={attendanceData?.total_assigned ?? candidates.length}
          onClick={() => setMonitorTab("attendance")}
          icon={
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="9" cy="7" r="4" />
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <polyline points="16 11 18 13 22 9" />
            </svg>
          }
        />
        <MonitorTabButton
          active={monitorTab === "requests"}
          label="Requests"
          count={pendingRequestsCount}
          onClick={() => setMonitorTab("requests")}
          icon={
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          }
        />
      </div>

      {monitorTab === "attendance" ? (
        <ExaminerAttendanceTab
          attendanceLoading={attendanceLoading}
          attendanceData={attendanceData}
          attendanceError={attendanceError}
          candidates={candidates}
          attendanceSessions={attendanceSessions}
          attendanceSession={attendanceSession}
          setAttendanceSession={setAttendanceSession}
          selectedAttendanceSession={selectedAttendanceSession}
          attendanceSearch={attendanceSearch}
          setAttendanceSearch={setAttendanceSearch}
          filteredAttendanceRows={filteredAttendanceRows}
          clock={clock}
        />
      ) : monitorTab === "requests" ? (
        <ExaminerRequestsTab
          theme={theme}
          reentryRequests={reentryRequests}
          reviewingRequestId={reviewingRequestId}
          handleReentryReview={handleReentryReview}
          onReviewEvidence={(req) => onReviewRequestEvidence(req, selectedExamId)}
        />
      ) : (
        <div className="ex-monitor__workspace">
          <MonitorGridPane />
          <MonitorDetailPanel />
        </div>
      )}

      <ConfirmModal
        open={confirmEndOpen}
        danger
        title={isMultiSessionExam ? "End current session?" : "End this exam?"}
        message={
          isMultiSessionExam
            ? "Candidates who entered this session will be finalized. Candidates who did not enter can attend a later session."
            : "This will close the exam for every candidate. Any active or paused sessions will be ended and cannot be resumed."
        }
        confirmLabel={isMultiSessionExam ? "Yes, end session" : "Yes, end exam"}
        cancelLabel="No, keep running"
        working={endingExam}
        onCancel={() => setConfirmEndOpen(false)}
        onConfirm={performEndExam}
      />

      <ConfirmModal
        open={confirmStopOpen}
        danger
        title="Stop this multi-session exam permanently?"
        message="This permanently closes the exam. Candidates who have not attended will lose access, and the exam cannot be started again."
        confirmLabel="Yes, stop permanently"
        cancelLabel="Cancel"
        working={stoppingExam}
        onCancel={() => setConfirmStopOpen(false)}
        onConfirm={performStopExam}
      />

      <ReasonModal
        open={Boolean(reasonModal)}
        title={reasonMeta.title}
        actionLabel={reasonMeta.label}
        actionGradient={reasonMeta.gradient}
        actionGlow={reasonMeta.glow}
        reason={reasonText}
        onChange={setReasonText}
        onCancel={() => {
          if (!reasonWorking) {
            setReasonModal(null);
            setReasonText("");
          }
        }}
        onConfirm={performAction}
        working={reasonWorking}
      />

      <RequestRejectionModal
        open={Boolean(requestRejectionModal)}
        request={requestRejectionModal}
        reason={requestRejectionReason}
        onChange={setRequestRejectionReason}
        working={reviewingRequestId === requestRejectionModal?.requestid}
        onCancel={() => {
          if (!reviewingRequestId) {
            setRequestRejectionModal(null);
            setRequestRejectionReason("");
          }
        }}
        onConfirm={() =>
          handleReentryReview(requestRejectionModal, false, requestRejectionReason)
        }
      />

      <ReasonModal
        open={Boolean(dismissViolationModal)}
        title="Dismiss violation"
        actionLabel="Dismiss violation"
        actionGradient={t.successGradient}
        actionGlow={t.glowSuccess}
        reason={dismissViolationReason}
        onChange={setDismissViolationReason}
        onCancel={() => {
          if (!dismissingViolationId) {
            setDismissViolationModal(null);
            setDismissViolationReason("False positive");
          }
        }}
        onConfirm={dismissViolation}
        working={Boolean(dismissingViolationId)}
      />

      <EvidenceModal
        open={evidenceModalOpen}
        evidence={selectedEvidence}
        loading={evidenceLoading}
        error={evidenceError}
        onClose={closeEvidenceModal}
      />

      <TransitionOverlay
        open={Boolean(transition)}
        variant={transition?.variant}
        title={transition?.title}
        subtitle={transition?.subtitle}
      />
    </div>
  );
}
