import React from "react";
import { StatOrb } from "../ui";

function getGreeting(hour) {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

export function CandidateHeroSection({
  user,
  clock,
  t,
  allottedCount,
  activeCount,
  pendingCount,
  completedCount,
}) {
  const greeting = getGreeting(clock.getHours());
  const timeText = clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateText = clock.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const orbTotal = Math.max(allottedCount, 1);

  return (
    <>
      <div className="cd-dash__hero-grid">
        <div className="cd-dash__hero-card">
          <div className="cd-dash__hero-glow" aria-hidden="true" />
          <div className="cd-dash__card-layer">
            <div className="cd-dash__date-kicker">
              <span className="cd-dash__date-line" />
              {dateText}
            </div>
            <h1 className="cd-dash__greeting">
              {greeting}
              {user?.name ? (
                <span className="gradient-text">, {user.name.split(" ")[0]}</span>
              ) : null}
            </h1>
            <p className="cd-dash__subtitle">
              Enter your assessment early to complete the precheck and settle in. If the exam is
              already running, request permission from your examiner.
            </p>
            <div className="cd-dash__badges">
              <div className="cd-dash__badge">
                <span className="cd-dash__live-dot" />
                <span className="cd-dash__badge-text">Auto-sync active</span>
              </div>
              <div className="cd-dash__badge">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  className="cd-dash__badge-icon"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span className="cd-dash__badge-text">End-to-end encrypted</span>
              </div>
            </div>
          </div>
        </div>

        <div className="cd-dash__clock-card">
          <div className="cd-dash__clock-tint" aria-hidden="true" />
          <div className="cd-dash__card-layer">
            <div className="cd-dash__clock-label">Local Time</div>
            <div className="clock-gradient cd-dash__clock-time">{timeText}</div>
            <div className="cd-dash__clock-date">
              {clock.toLocaleDateString(undefined, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="cd-dash__stats-grid">
        <StatOrb
          label="Total Allotted"
          value={allottedCount}
          total={orbTotal}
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
          label="Ready to Enter"
          value={activeCount}
          total={orbTotal}
          color={t.success}
          gradient={t.successGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          }
        />
        <StatOrb
          label="In Review"
          value={pendingCount}
          total={orbTotal}
          color={t.warning}
          gradient={t.warningGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          }
        />
        <StatOrb
          label="Completed"
          value={completedCount}
          total={orbTotal}
          color={t.textSecondary}
          gradient={`linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          }
        />
      </div>
    </>
  );
}
