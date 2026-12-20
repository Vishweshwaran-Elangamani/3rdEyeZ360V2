import React from "react";
import "../../../styles/examiner/ExaminerUI.css";

const EXAM_STATUS_LABEL = {
  RUNNING: "Running",
  DRAFT: "Draft",
  PUBLISHED: "Published",
  COMPLETED: "Completed",
  STOPPED: "Stopped",
  TERMINATED: "Terminated",
};

const EXAM_STATUS_MODIFIER = {
  RUNNING: "running",
  DRAFT: "draft",
  PUBLISHED: "published",
  COMPLETED: "completed",
  STOPPED: "stopped",
  TERMINATED: "terminated",
};

export function RingProgress({ value, total, color, size = 76, stroke = 6 }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(1, value / total) : 0;
  const offset = circumference - pct * circumference;

  return (
    <div
      className="ex-ring"
      style={{ "--ring-size": `${size}px`, "--ring-color": color || "var(--t-accent)" }}
    >
      <svg width={size} height={size} className="ex-ring__svg" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          className="ex-ring__track"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="ex-ring__progress"
        />
      </svg>
      <div className="ex-ring__center">
        <div className="ex-ring__value">{value}</div>
      </div>
    </div>
  );
}

export function StatOrb({ label, value, total, color, gradient, icon }) {
  return (
    <div
      className="ex-stat-orb"
      style={{
        "--orb-color": color || "var(--t-accent)",
        "--orb-gradient": gradient || "var(--t-accent-gradient)",
      }}
    >
      <div className="ex-stat-orb__glow" aria-hidden="true" />
      <RingProgress value={value} total={total} color={color} />
      <div className="ex-stat-orb__body">
        <div className="ex-stat-orb__label">
          <span className="ex-stat-orb__icon">{icon}</span>
          {label}
        </div>
        <div className="ex-stat-orb__meta">
          {total > 0 ? `${value} of ${total}` : "No data"}
        </div>
      </div>
    </div>
  );
}

export function StatusPill({ status }) {
  const statusKey = String(status || "").toUpperCase();
  const isRunning = statusKey === "RUNNING";
  const modifier = EXAM_STATUS_MODIFIER[statusKey] || "completed";
  const label = EXAM_STATUS_LABEL[statusKey] || status || "Unknown";

  return (
    <span className={`ex-status-pill ex-status-pill--${modifier}`}>
      {isRunning ? <span className="ex-status-pill__dot" aria-hidden="true" /> : null}
      {label}
    </span>
  );
}

export function StatCard({ label, value, color, icon }) {
  return (
    <div className="ex-stat-card" style={{ "--stat-color": color || "var(--t-accent)" }}>
      <div className="ex-stat-card__icon">{icon}</div>
      <div className="ex-stat-card__body">
        <div className="ex-stat-card__value">{value}</div>
        <div className="ex-stat-card__label">{label}</div>
      </div>
    </div>
  );
}

export function MonitorTabButton({ active, label, count, onClick, icon }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`ex-monitor-tab ${active ? "ex-monitor-tab--active" : ""}`}
    >
      {icon}
      <span>{label}</span>
      {typeof count === "number" ? (
        <span
          className={`ex-monitor-tab__count ${count > 0 ? "ex-monitor-tab__count--alert" : ""}`}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
