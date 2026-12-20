import React from "react";
import CandidateVideoTile from "../../../components/common/CandidateVideoTile";
import { THEMES } from "../../../utils/theme";
import "../../../styles/examiner/ExaminerUI.css";

const CATEGORY_META = {
  ONLINE: { label: "Online", modifier: "online" },
  CRITICAL: { label: "Critical", modifier: "critical" },
  COMPLETED: { label: "Completed", modifier: "completed" },
  DISQUALIFIED: { label: "Disqualified", modifier: "disqualified" },
  OFFLINE: { label: "Offline", modifier: "offline" },
};

export function CandidateTile({
  c,
  stream,
  connectionState,
  isActive,
  onClick,
  theme,
  unreadCount = 0,
  category = "OFFLINE",
}) {
  const t = THEMES[theme] || THEMES.dark;
  const meta = CATEGORY_META[category] || CATEGORY_META.OFFLINE;
  const isTerminalState = category === "COMPLETED" || category === "DISQUALIFIED";
  const unreadLabel = `${unreadCount} unread private message${unreadCount === 1 ? "" : "s"}`;

  return (
    <div
      className={`ex-candidate-tile ex-candidate-tile--${meta.modifier} ${
        unreadCount > 0 ? "ex-candidate-tile--unread" : ""
      }`}
    >
      <div className="ex-candidate-tile__status">
        <span className="ex-candidate-tile__status-dot" aria-hidden="true" />
        {meta.label}
      </div>

      {isTerminalState ? (
        <button
          type="button"
          onClick={onClick}
          className={`ex-candidate-tile__fallback ${
            isActive ? "ex-candidate-tile__fallback--active" : ""
          }`}
        >
          <div className="ex-candidate-tile__fallback-body">
            <div className="ex-candidate-tile__avatar">
              {String(c?.candidatename || "C").charAt(0).toUpperCase()}
            </div>
            <div className="ex-candidate-tile__reason">
              {category === "COMPLETED" ? "Assessment completed" : "Removed due to violations"}
            </div>
          </div>
          <div className="ex-candidate-tile__footer">
            <span className="ex-candidate-tile__name">
              {c?.candidatename || c?.candidateid || "Candidate"}
            </span>
            <span className="ex-candidate-tile__category">{meta.label.toUpperCase()}</span>
          </div>
        </button>
      ) : (
        <CandidateVideoTile
          candidate={c}
          stream={stream}
          connectionState={connectionState}
          selected={isActive}
          onClick={onClick}
          theme={t}
        />
      )}

      {unreadCount > 0 ? (
        <div
          title={unreadLabel}
          aria-label={unreadLabel}
          className="ex-candidate-tile__unread"
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
          </svg>
          <span>{unreadCount > 9 ? "9+" : unreadCount}</span>
        </div>
      ) : null}
    </div>
  );
}
