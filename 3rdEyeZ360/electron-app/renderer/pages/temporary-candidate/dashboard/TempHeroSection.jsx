import React from "react";
import { StatOrb } from "../ui";

function getGreeting(hour) {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

export function TempHeroSection({ candidateName, clock, counts, t }) {
  const greeting = getGreeting(clock.getHours());
  const timeText = clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateText = clock.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const readyCount = counts.ready + counts.live;

  return (
    <>
      <div className="tc-dash__hero-grid">
        <div className="tc-dash__hero-card">
          <div className="tc-dash__hero-glow" aria-hidden="true" />
          <div className="tc-dash__card-layer">
            <div className="tc-dash__date-kicker">
              <span className="tc-dash__date-line" />
              {dateText}
            </div>
            <h1 className="tc-dash__greeting">
              {greeting}
              {candidateName ? (
                <span className="gradient-text">, {candidateName.split(" ")[0]}</span>
              ) : null}
            </h1>
            <p className="tc-dash__subtitle">
              Complete your profile photo and choose an available interview session. Once setup is
              complete, enter your interview room when scheduled.
            </p>
            <div className="tc-dash__badges">
              <div className="tc-dash__badge">
                <span className="tc-dash__live-dot" aria-hidden="true" />
                <span className="tc-dash__badge-text">Auto-sync active</span>
              </div>
              <div className="tc-dash__badge">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="tc-dash__badge-icon">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span className="tc-dash__badge-text">End-to-end encrypted</span>
              </div>
            </div>
          </div>
        </div>

        <div className="tc-dash__clock-card">
          <div className="tc-dash__clock-tint" aria-hidden="true" />
          <div className="tc-dash__card-layer">
            <div className="tc-dash__clock-label">Local Time</div>
            <div className="clock-gradient tc-dash__clock-time">{timeText}</div>
            <div className="tc-dash__clock-date">
              {clock.toLocaleDateString(undefined, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="tc-dash__stats-grid">
        <StatOrb
          label="Total Assigned"
          value={counts.all}
          total={Math.max(counts.all, 1)}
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
          value={readyCount}
          total={Math.max(counts.all, 1)}
          color={t.success}
          gradient={t.successGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          }
        />
        <StatOrb
          label="Action Required"
          value={counts["action-required"]}
          total={Math.max(counts.all, 1)}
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
          value={counts.completed}
          total={Math.max(counts.all, 1)}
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
