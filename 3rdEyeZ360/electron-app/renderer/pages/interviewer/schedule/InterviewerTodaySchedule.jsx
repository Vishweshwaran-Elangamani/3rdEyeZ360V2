import React from "react";
import { GhostButton } from "../ui";
import "../../../styles/interviewer/InterviewerTodaySchedule.css";

function getStatusModifier(status) {
  if (status === "STARTED") return "success";
  if (status === "PAUSED") return "warning";
  if (status === "COMPLETED") return "muted";
  return "accent";
}

export default function InterviewerTodaySchedule({
  today,
  scheduleView,
  setScheduleView,
  loadToday,
}) {
  return (
    <section className="iv-today">
      <div className="iv-today__header">
        <div>
          <h2 className="iv-today__title">Today&apos;s Schedule</h2>
          <span className="iv-today__subtitle">Candidates scheduled for interviews today.</span>
        </div>
        <div className="iv-today__controls">
          {["list", "calendar"].map((mode) => {
            const isActive = scheduleView === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setScheduleView(mode)}
                className={`iv-today__mode-btn ${isActive ? "iv-today__mode-btn--active" : ""}`}
              >
                {mode === "list" ? "List" : "Timeline"}
              </button>
            );
          })}
          <GhostButton onClick={loadToday}>Refresh</GhostButton>
        </div>
      </div>

      {today.length === 0 ? (
        <div className="iv-today__empty">No interviews scheduled for today.</div>
      ) : (
        <div className="iv-today__list">
          {today.map((entry, index) => {
            const candName = entry.candidate?.name || "Candidate";
            const status = String(entry.interview_status || "SCHEDULED").toUpperCase();
            const modifier = getStatusModifier(status);
            return (
              <div key={entry.assignment_id || index} className="iv-today__row">
                {entry.profile_picture_url ? (
                  <img src={entry.profile_picture_url} alt={candName} className="iv-today__photo" />
                ) : (
                  <div className="avatar-gradient iv-today__avatar">
                    {candName.slice(0, 1).toUpperCase()}
                  </div>
                )}

                <div className="iv-today__info">
                  <div className="iv-today__name">{candName}</div>
                  <div className="iv-today__interview">{entry.interview?.name || "Interview"}</div>
                </div>

                <div className="iv-today__time">
                  {entry.scheduled_start_at
                    ? scheduleView === "list"
                      ? new Date(entry.scheduled_start_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : new Date(entry.scheduled_start_at).toLocaleString()
                    : "Time pending"}
                </div>

                <span className={`iv-today__pill iv-today__pill--${modifier}`}>{status}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
