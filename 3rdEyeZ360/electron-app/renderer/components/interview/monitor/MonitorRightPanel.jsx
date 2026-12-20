import React from "react";
import ChatWindow from "../../common/chat/ChatWindow";
import { SessionTimerCard } from "./SessionTimerCard";

const pick = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const formatEventTitle = (value) =>
  String(value || "Monitoring event")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

export function MonitorRightPanel({
  t,
  chatOpen,
  onOpenChat,
  onCloseChat,
  chatReady,
  unreadChatCount,
  examId,
  assessmentId,
  candidateId,
  candidateName,
  examStatus,
  isRunning,
  isPaused,
  isLowTime,
  sessionTimerText,
  sessionRemainingMs,
  baseDurationMinutes,
  extensionMinutes,
  setData,
  setError,
  wcount,
  vcount,
  threshold,
  violations,
  warnings,
  onOpenAlerts,
}) {
  const recentActivity = [
    ...violations.slice(0, 3).map((v) => ({ kind: "violation", item: v })),
    ...warnings.slice(0, 3).map((w) => ({ kind: "warning", item: w })),
  ].slice(0, 5);

  const statTiles = [
    { label: "Warnings", value: wcount, tone: "warning", targetTab: "warnings" },
    {
      label: "Violations",
      value: `${vcount}/${threshold || "—"}`,
      tone: "danger",
      targetTab: "violations",
    },
    { label: "Evidence", value: violations.length, tone: "accent", targetTab: "violations" },
  ];

  return (
    <div className="iv-mon__side-panel">
      {chatOpen ? (
        <>
          <button type="button" onClick={onCloseChat} className="iv-mon__chat-toggle-top">
            <span className="iv-mon__chat-toggle-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Session Controls
            </span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          <div className="iv-mon__chat-body">
            {chatReady ? (
              <ChatWindow
                examId={examId}
                assessmentId={assessmentId}
                candidateId={candidateId}
                selectedUserName={candidateName}
                title={`Chat with ${candidateName || "candidate"}`}
                conversationType="PRIVATE"
                allowConversationSwitch={false}
                embedded
                theme={t}
              />
            ) : (
              <div className="iv-mon__chat-empty">
                <b className="iv-mon__chat-empty-title">Private Interview Chat</b>
                Chat connects automatically once the candidate enters the interview room.
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="iv-mon__controls-scroll">
            <SessionTimerCard
              examId={examId}
              examStatus={examStatus}
              isRunning={isRunning}
              isPaused={isPaused}
              isLowTime={isLowTime}
              sessionTimerText={sessionTimerText}
              sessionRemainingMs={sessionRemainingMs}
              baseDurationMinutes={baseDurationMinutes}
              extensionMinutes={extensionMinutes}
              setData={setData}
              setError={setError}
            />

            <div className="iv-mon__stats-grid">
              {statTiles.map((tile) => (
                <button
                  key={tile.label}
                  type="button"
                  onClick={() => onOpenAlerts?.(tile.targetTab)}
                  className={`iv-mon__stat-tile ${
                    onOpenAlerts ? "iv-mon__stat-tile--clickable" : ""
                  }`}
                >
                  <div className="iv-mon__stat-label">{tile.label}</div>
                  <div className={`iv-mon__stat-val iv-mon__stat-val--${tile.tone}`}>
                    {tile.value}
                  </div>
                </button>
              ))}
            </div>

            <div className="iv-mon__activity-box">
              <div className="iv-mon__row-between">
                <span className="iv-mon__activity-heading">Recent Activity</span>
                {onOpenAlerts ? (
                  <button
                    type="button"
                    onClick={() => onOpenAlerts("violations")}
                    className="iv-mon__review-all-btn"
                  >
                    Review all →
                  </button>
                ) : null}
              </div>

              {recentActivity.length === 0 ? (
                <div className="iv-mon__activity-empty">No warnings or violations recorded yet.</div>
              ) : (
                recentActivity.map(({ kind, item }, idx) => (
                  <div
                    key={`act-${kind}-${idx}`}
                    onClick={() =>
                      onOpenAlerts?.(kind === "violation" ? "violations" : "warnings")
                    }
                    className={`iv-mon__activity-item iv-mon__activity-item--${kind} ${
                      onOpenAlerts ? "iv-mon__activity-item--clickable" : ""
                    }`}
                  >
                    <div className={`iv-mon__activity-title iv-mon__activity-title--${kind}`}>
                      {formatEventTitle(
                        pick(item.issue, item.detail, item.detectiontype, item.detection_type),
                      )}
                    </div>
                    <div className="iv-mon__activity-msg">
                      {pick(
                        item.message,
                        item.detail,
                        kind === "violation" ? "Violation detected" : "Warning detected",
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <button type="button" onClick={onOpenChat} className="iv-mon__chat-toggle-bottom">
            <span className="iv-mon__chat-toggle-label">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              Chat
              {unreadChatCount > 0 ? (
                <span className="iv-mon__unread-badge">
                  {unreadChatCount > 99 ? "99+" : unreadChatCount}
                </span>
              ) : null}
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
