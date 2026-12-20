import React from "react";
import ChatWindow from "../../../components/common/chat/ChatWindow";
import { THEMES } from "../../../utils/theme";
import { formatStatus, formatSystemDateTime, normalizeStatusKey } from "../utils/examinerUtils";
import { GhostButton, GradientButton } from "../ui";
import { useExaminerMonitorContext } from "./ExaminerMonitorContext";
import { MonitorEventCard } from "./MonitorEventCard";
import { getCandidateStatusModifier } from "./monitorUtils";

export function MonitorDetailPanel() {
  const {
    theme,
    user,
    selectedExamId,
    selectedCandidate,
    candidateEventTab,
    setCandidateEventTab,
    warningEvents,
    violationEvents,
    eventsLoading,
    candidateIdentityReference,
    candidateIdentityLoading,
    candidateIdentityError,
    chatOpen,
    openChat,
    closeChat,
    unreadPrivateMessages,
    unreadCommonMessages,
    requestAction,
    setDismissViolationModal,
    setDismissViolationReason,
    dismissingViolationId,
    openViolationEvidence,
  } = useExaminerMonitorContext();

  const t = THEMES[theme] || THEMES.dark;

  if (!selectedCandidate) {
    return (
      <div className="ex-monitor__detail-panel">
        <div className="ex-monitor__common-chat">
          <ChatWindow
            examId={selectedExamId}
            currentUser={user}
            conversationType="GENERAL"
            allowConversationSwitch={false}
            title="Common chat"
            embedded
            theme={t}
          />
        </div>
      </div>
    );
  }

  if (chatOpen) {
    return (
      <div className="ex-monitor__detail-panel">
        <button type="button" onClick={closeChat} className="ex-monitor__chat-collapse">
          <span className="ex-monitor__chat-bar-label">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Candidate details
          </span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        <div className="ex-monitor__private-chat">
          <ChatWindow
            examId={selectedExamId}
            assessmentId={selectedCandidate.assessmentid}
            candidateId={selectedCandidate.candidateid}
            currentUser={user}
            selectedUserName={selectedCandidate.candidatename}
            conversationType="PRIVATE"
            embedded
            theme={t}
            initialUnreadCounts={{
              PRIVATE: Number(unreadPrivateMessages[String(selectedCandidate.candidateid)] || 0),
              GENERAL: Number(unreadCommonMessages || 0),
            }}
          />
        </div>
      </div>
    );
  }

  const statusKey = normalizeStatusKey(selectedCandidate.status);
  const isFinalized = ["TERMINATED", "COMPLETED", "LOCKED"].includes(statusKey);
  const canPause = statusKey === "ACTIVE";
  const canResume = statusKey === "PAUSED";
  const canTerminate = !isFinalized;
  const statusModifier = getCandidateStatusModifier(selectedCandidate.status);

  const selectedEvents = candidateEventTab === "warnings" ? warningEvents : violationEvents;
  const selectedEventCount =
    candidateEventTab === "warnings"
      ? Number(selectedCandidate.warningcount || warningEvents.length || 0)
      : Number(selectedCandidate.violationcount || violationEvents.length || 0);

  const totalUnread =
    Number(unreadPrivateMessages[String(selectedCandidate.candidateid || "")] || 0) +
    Number(unreadCommonMessages || 0);

  const summaryStats = [
    { label: "Warnings", value: selectedCandidate.warningcount, tone: "warning" },
    { label: "Violations", value: selectedCandidate.violationcount, tone: "danger" },
    { label: "Credibility", value: `${selectedCandidate.credibilityscore}%`, tone: "accent" },
  ];

  return (
    <div className="ex-monitor__detail-panel">
      <div className="ex-monitor__detail-header">
        <div className="ex-monitor__candidate-row">
          <div className="avatar-gradient ex-monitor__candidate-avatar">
            {String(selectedCandidate.candidatename || "C").charAt(0).toUpperCase()}
          </div>
          <div className="ex-monitor__candidate-info">
            <div className="ex-monitor__candidate-name">{selectedCandidate.candidatename}</div>
            <div className="ex-monitor__candidate-id">{selectedCandidate.candidateid}</div>
          </div>
          <span
            className={`ex-monitor__candidate-status ex-monitor__candidate-status--${statusModifier}`}
          >
            {formatStatus(selectedCandidate.status)}
          </span>
        </div>

        <div className="ex-monitor__stat-grid">
          {summaryStats.map((stat) => (
            <div key={stat.label} className="ex-monitor__stat-box">
              <div className="ex-monitor__stat-label">{stat.label}</div>
              <div className={`ex-monitor__stat-val ex-monitor__stat-val--${stat.tone}`}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        <div className="ex-monitor__action-grid">
          <GhostButton
            disabled={!canPause}
            onClick={() => requestAction(selectedCandidate.assessmentid, "pause")}
            className="ex-monitor__action-btn"
          >
            Pause
          </GhostButton>
          <GradientButton
            theme={theme}
            tone="success"
            disabled={!canResume}
            onClick={() => requestAction(selectedCandidate.assessmentid, "resume")}
            className="ex-monitor__action-btn"
          >
            Resume
          </GradientButton>
          <GradientButton
            theme={theme}
            tone="danger"
            disabled={!canTerminate}
            onClick={() => requestAction(selectedCandidate.assessmentid, "terminate")}
            className="ex-monitor__action-btn"
          >
            Terminate
          </GradientButton>
        </div>
      </div>

      <div className="ex-monitor__detail-scroll">
        <div className="ex-monitor__identity-card">
          <div className="ex-monitor__identity-head">
            <span className="ex-monitor__identity-title">PreCheck Reference Photo</span>
            {candidateIdentityReference?.capturedAt ? (
              <span className="ex-monitor__identity-time">
                {formatSystemDateTime(candidateIdentityReference.capturedAt)}
              </span>
            ) : null}
          </div>
          {candidateIdentityLoading ? (
            <div className="ex-monitor__identity-loading">Loading captured photo...</div>
          ) : candidateIdentityReference?.imageUrl ? (
            <img
              src={candidateIdentityReference.imageUrl}
              alt="Candidate PreCheck identity reference"
              className="ex-monitor__identity-photo"
            />
          ) : (
            <div
              className={`ex-monitor__identity-empty ${
                candidateIdentityError ? "ex-monitor__identity-empty--error" : ""
              }`}
            >
              {candidateIdentityError ||
                "No validated PreCheck photo is available for this candidate."}
            </div>
          )}
        </div>

        <div className="ex-monitor__events-sticky">
          <div className="ex-monitor__events-tabs">
            <button
              type="button"
              onClick={() => setCandidateEventTab("warnings")}
              className={`ex-monitor__events-tab ${
                candidateEventTab === "warnings" ? "ex-monitor__events-tab--warning" : ""
              }`}
            >
              Warnings {selectedCandidate.warningcount ?? warningEvents.length}
            </button>
            <button
              type="button"
              onClick={() => setCandidateEventTab("violations")}
              className={`ex-monitor__events-tab ${
                candidateEventTab === "violations" ? "ex-monitor__events-tab--danger" : ""
              }`}
            >
              Violations {selectedCandidate.violationcount ?? violationEvents.length}
            </button>
          </div>
          <span className="ex-monitor__events-count">{selectedEventCount}</span>
        </div>

        {eventsLoading ? (
          <div className="ex-monitor__events-empty">Loading monitoring events...</div>
        ) : selectedEvents.length === 0 ? (
          <div className="ex-monitor__events-empty">
            No {candidateEventTab === "warnings" ? "warnings" : "violations"} recorded.
          </div>
        ) : (
          <div className="ex-monitor__events-list">
            {selectedEvents.map((event, index) => (
              <MonitorEventCard
                key={
                  event.violationid ??
                  event.violation_id ??
                  event.eventid ??
                  event.event_id ??
                  `${event.eventType}-${event.timestamp}-${index}`
                }
                event={event}
                isWarning={candidateEventTab === "warnings"}
                dismissingViolationId={dismissingViolationId}
                onOpenEvidence={openViolationEvidence}
                onRequestDismiss={(target) => {
                  setDismissViolationReason("False positive");
                  setDismissViolationModal(target);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <button type="button" onClick={openChat} className="ex-monitor__chat-expand">
        <span className="ex-monitor__chat-bar-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
          Chat
          {totalUnread > 0 ? (
            <span aria-label={`${totalUnread} unread chat messages`} className="ex-monitor__unread-badge">
              {totalUnread > 99 ? "99+" : totalUnread}
            </span>
          ) : null}
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="18 15 12 9 6 15" />
        </svg>
      </button>
    </div>
  );
}
