import React from "react";
import { StatOrb } from "../ui";

function getGreeting(hour) {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

export function InterviewerHeroSection({
  user,
  clock,
  t,
  totalInterviews,
  assignedCount,
  completedCount,
  todayCount,
}) {
  const greeting = getGreeting(clock.getHours());
  const timeText = clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateText = clock.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <>
      <div className="iv-dash__hero-grid">
        <div className="iv-dash__hero-card">
          <div className="iv-dash__hero-glow" aria-hidden="true" />
          <div className="iv-dash__card-layer">
            <div className="iv-dash__date-kicker">
              <span className="iv-dash__date-line" />
              {dateText}
            </div>
            <h1 className="iv-dash__greeting">
              {greeting}
              {user?.name ? (
                <span className="gradient-text">, {user.name.split(" ")[0]}</span>
              ) : null}
            </h1>
            <p className="iv-dash__subtitle">
              Create and monitor your interviews, review candidate readiness, and manage live
              sessions — all from one place.
            </p>
            <div className="iv-dash__badges">
              <div className="iv-dash__badge">
                <span className="iv-dash__live-dot" />
                <span className="iv-dash__badge-text">Live monitoring active</span>
              </div>
              <div className="iv-dash__badge">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="iv-dash__badge-icon">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span className="iv-dash__badge-text">Secured proctoring</span>
              </div>
            </div>
          </div>
        </div>

        <div className="iv-dash__clock-card">
          <div className="iv-dash__clock-tint" aria-hidden="true" />
          <div className="iv-dash__card-layer">
            <div className="iv-dash__clock-label">Local Time</div>
            <div className="clock-gradient iv-dash__clock-time">{timeText}</div>
            <div className="iv-dash__clock-date">
              {clock.toLocaleDateString(undefined, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="iv-dash__stats-grid">
        <StatOrb
          label="Total Interviews"
          value={totalInterviews}
          total={Math.max(totalInterviews, 1)}
          color={t.accent}
          gradient={t.accentGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="4" y="4" width="16" height="16" rx="2" />
              <path d="M9 10h6M9 14h4" />
            </svg>
          }
        />
        <StatOrb
          label="Assigned Candidates"
          value={assignedCount}
          total={Math.max(assignedCount, 1)}
          color={t.info}
          gradient={`linear-gradient(135deg, ${t.info}, ${t.accent2})`}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          }
        />
        <StatOrb
          label="Profiles Ready"
          value={completedCount}
          total={Math.max(assignedCount, 1)}
          subtitle={`${completedCount} of ${assignedCount} ready`}
          color={t.success}
          gradient={t.successGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          }
        />
        <StatOrb
          label="Today's Schedule"
          value={todayCount}
          total={Math.max(assignedCount, 1)}
          subtitle={todayCount ? `${todayCount} scheduled today` : "No interviews today"}
          color={t.warning}
          gradient={t.warningGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          }
        />
      </div>
    </>
  );
}
