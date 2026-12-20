import React from "react";
import "../../../styles/interviewer/InterviewerUI.css";

export function interviewStatusMeta(item, t) {
  const total = Number(item.candidate_count) || 0;
  const done = Number(item.setup_completed_count) || 0;
  const rawStatus = String(item.status || "PUBLISHED").toUpperCase();
  if (rawStatus === "RUNNING" || rawStatus === "STARTED") {
    return {
      label: "Running",
      tone: "success",
      color: t?.success,
      gradient: t?.successGradient,
      key: "running",
    };
  }
  if (rawStatus === "COMPLETED" || rawStatus === "TERMINATED") {
    return {
      label: "Completed",
      tone: "completed",
      color: t?.textSecondary,
      gradient: t ? `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})` : undefined,
      key: "completed",
    };
  }
  if (total > 0 && done >= total) {
    return {
      label: "Ready",
      tone: "success",
      color: t?.success,
      gradient: t?.successGradient,
      key: "ready",
    };
  }
  if (total > 0 && done < total) {
    return {
      label: "Pending Setup",
      tone: "warning",
      color: t?.warning,
      gradient: t?.warningGradient,
      key: "pending",
    };
  }
  return {
    label: "Published",
    tone: "accent",
    color: t?.accent,
    gradient: t?.accentGradient,
    key: "published",
  };
}

export function statusPillMeta(status, t) {
  const s = String(status || "ASSIGNED").toUpperCase();
  if (s === "STARTED" || s === "RUNNING") {
    return {
      label: "Live",
      tone: "success",
      color: t?.success,
      gradient: t?.successGradient,
      live: true,
    };
  }
  if (s === "PAUSED") {
    return {
      label: "Paused",
      tone: "warning",
      color: t?.warning,
      gradient: t?.warningGradient,
      live: false,
    };
  }
  if (s === "COMPLETED") {
    return {
      label: "Completed",
      tone: "completed",
      color: t?.textSecondary,
      gradient: t ? `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})` : undefined,
      live: false,
    };
  }
  if (s === "TERMINATED") {
    return {
      label: "Terminated",
      tone: "danger",
      color: t?.danger,
      gradient: t?.dangerGradient,
      live: false,
    };
  }
  if (s === "SCHEDULED") {
    return {
      label: "Scheduled",
      tone: "accent",
      color: t?.accent,
      gradient: t?.accentGradient,
      live: false,
    };
  }
  return {
    label: s === "ASSIGNED" ? "Assigned" : s,
    tone: "info",
    color: t?.info,
    gradient: t ? `linear-gradient(135deg, ${t.info}, ${t.accent2})` : undefined,
    live: false,
  };
}

export function RingProgress({ value, total, color, size = 76, stroke = 6 }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(1, value / total) : 0;
  const offset = circumference - pct * circumference;

  return (
    <div
      className="iv-ring"
      style={{ "--ring-size": `${size}px`, "--ring-color": color || "var(--t-accent)" }}
    >
      <svg width={size} height={size} className="iv-ring__svg" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} className="iv-ring__track" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="iv-ring__progress"
        />
      </svg>
      <div className="iv-ring__center">
        <div className="iv-ring__value">{value}</div>
      </div>
    </div>
  );
}

export function StatOrb({ label, value, total, subtitle, color, gradient, icon }) {
  return (
    <div
      className="iv-stat-orb"
      style={{
        "--orb-color": color || "var(--t-accent)",
        "--orb-gradient": gradient || "var(--t-accent-gradient)",
      }}
    >
      <div className="iv-stat-orb__glow" aria-hidden="true" />
      <RingProgress value={value} total={total} color={color} />
      <div className="iv-stat-orb__body">
        <div className="iv-stat-orb__label">
          <span className="iv-stat-orb__icon">{icon}</span>
          {label}
        </div>
        <div className="iv-stat-orb__meta">
          {subtitle ?? (total > 0 ? `${value} of ${total}` : "No data")}
        </div>
      </div>
    </div>
  );
}

export function StatusPill({ status }) {
  const meta = statusPillMeta(status);
  return (
    <span className={`iv-status-pill iv-status-pill--${meta.tone}`}>
      {meta.live ? <span className="iv-status-pill__dot" aria-hidden="true" /> : null}
      {meta.label}
    </span>
  );
}
