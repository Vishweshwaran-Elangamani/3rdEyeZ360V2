import React from "react";
import ChatWindow from "../../../components/common/chat/ChatWindow";
import { THEMES } from "../../../utils/theme";
import { safeHost } from "./activeExamUtils";
import TimerPill from "./ExamTimerPill";
import "../../../styles/candidate/ExamSidebar.css";

export default function ExamSidebar({
  theme,
  isPaused,
  remainingMs,
  totalMs,
  allowedSitesOpen,
  setAllowedSitesOpen,
  isTemporaryInterview,
  allowedSites,
  activeTab,
  setActiveTab,
  merged,
  examId,
  assessmentId,
  candidateId,
  user,
}) {
  const t = THEMES[theme] || THEMES.dark;

  return (
    <div className="exam-sidebar">
      <div className="exam-sidebar__timer-panel">
        <div className="exam-sidebar__timer-label">
          {isPaused ? "Timer paused" : "Time remaining"}
        </div>

        <div className="exam-sidebar__timer-slot">
          <div className="exam-sidebar__timer-scale">
            <TimerPill remainingMs={remainingMs} totalMs={totalMs} theme={theme} />
          </div>
        </div>
      </div>

      <div className="exam-sidebar__pane">
        {allowedSitesOpen ? (
          <>
            <button
              type="button"
              onClick={() => setAllowedSitesOpen(false)}
              className="exam-sidebar__toggle-btn exam-sidebar__toggle-btn--top"
            >
              <span className="exam-sidebar__toggle-label">
                <span className="exam-sidebar__kicker-line" />
                {isTemporaryInterview ? "Chat with interviewer" : "Chat with examiner"}
              </span>

              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            <div className="exam-sidebar__sites-scroll">
              <div className="exam-sidebar__section-heading">
                <span className="exam-sidebar__kicker-line" />
                Allowed websites
              </div>

              {allowedSites.length === 0 ? (
                <div className="exam-sidebar__empty">
                  No allowed websites were configured for this session.
                </div>
              ) : (
                <div className="exam-sidebar__sites-list">
                  {allowedSites.map((site, index) => {
                    const isActive = index === activeTab;
                    return (
                      <button
                        key={`${site}-${index}`}
                        type="button"
                        onClick={() => {
                          setActiveTab(index);
                          setAllowedSitesOpen(false);
                        }}
                        disabled={isPaused}
                        title={site}
                        className={`exam-sidebar__site-btn ${
                          isActive ? "exam-sidebar__site-btn--active" : ""
                        }`}
                      >
                        <div
                          className={`exam-sidebar__site-icon ${
                            isActive ? "exam-sidebar__site-icon--active" : ""
                          }`}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="2" y1="12" x2="22" y2="12" />
                            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                          </svg>
                        </div>

                        <div className="exam-sidebar__site-meta">
                          <div className="exam-sidebar__site-host">{safeHost(site)}</div>
                          <div className="exam-sidebar__site-url">{site}</div>
                        </div>

                        {isActive ? <span className="exam-sidebar__active-tag">Active</span> : null}
                      </button>
                    );
                  })}
                </div>
              )}

              {merged.instructions ? (
                <>
                  <div className="exam-sidebar__instructions-heading">
                    <span className="exam-sidebar__kicker-line" />
                    Instructions
                  </div>
                  <div className="exam-sidebar__instructions-box">{merged.instructions}</div>
                </>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <div className="exam-sidebar__pane">
              {examId && candidateId ? (
                <ChatWindow
                  examId={examId}
                  assessmentId={assessmentId}
                  candidateId={candidateId}
                  currentUser={user}
                  conversationType="PRIVATE"
                  embedded
                  theme={t}
                />
              ) : (
                <div className="exam-sidebar__chat-placeholder">
                  Chat becomes available when the assessment session is identified.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setAllowedSitesOpen(true)}
              className="exam-sidebar__toggle-btn exam-sidebar__toggle-btn--bottom"
            >
              <span className="exam-sidebar__toggle-label">
                <span className="exam-sidebar__kicker-line" />
                Allowed websites
                <span className="exam-sidebar__site-count">{allowedSites.length}</span>
              </span>

              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="18 15 12 9 6 15" />
              </svg>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
