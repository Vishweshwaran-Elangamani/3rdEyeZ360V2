import React from "react";
import { examStatusTone } from "../utils/adminUtils";
import { GhostButton } from "./AdminButtons";
import "../../../styles/admin/AdminUI.css";

export function RingProgress({ value, total, color, size = 76, stroke = 6, showPct }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(1, value / total) : 0;
  const offset = circumference - pct * circumference;

  return (
    <div
      className="adm-ring"
      style={{ "--ring-size": `${size}px`, "--ring-color": color || "var(--t-accent)" }}
    >
      <svg width={size} height={size} className="adm-ring__svg" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} className="adm-ring__track" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="adm-ring__progress"
        />
      </svg>
      <div className="adm-ring__center">
        <div className={`adm-ring__value ${showPct ? "adm-ring__value--pct" : ""}`}>
          {showPct ? `${Math.round(pct * 100)}%` : value}
        </div>
      </div>
    </div>
  );
}

export function StatOrb({ label, value, color, gradient, icon }) {
  const numeric = Number(value) || 0;

  return (
    <div
      className="adm-stat-orb"
      style={{
        "--orb-color": color || "var(--t-accent)",
        "--orb-gradient": gradient || "var(--t-accent-gradient)",
      }}
    >
      <div className="adm-stat-orb__glow" aria-hidden="true" />
      <RingProgress value={numeric} total={Math.max(numeric, 1)} color={color} />
      <div className="adm-stat-orb__body">
        <div className="adm-stat-orb__label">
          <span className="adm-stat-orb__icon">{icon}</span>
          {label}
        </div>
        <div className="adm-stat-orb__meta">{value ?? "—"} total</div>
      </div>
    </div>
  );
}

export function StatusBadge({ status }) {
  const active = status === "Active";
  return (
    <span
      className={`adm-status-badge ${
        active ? "adm-status-badge--active" : "adm-status-badge--inactive"
      }`}
    >
      <span className="adm-status-badge__dot" aria-hidden="true" />
      {status}
    </span>
  );
}

export const UserCard = React.memo(function UserCard({
  u,
  onToggleStatus,
  onResendEmail,
  sendingEmailFor,
}) {
  const active = u.status === "Active";
  const id = u.user_id || u.userid;
  const saving = sendingEmailFor === id;

  return (
    <div className="adm-user-card">
      <div className="adm-user-card__head">
        <div className="brand-gradient adm-user-card__avatar">
          {(u.name || "?").charAt(0).toUpperCase()}
        </div>
        <div className="adm-user-card__meta">
          <div className="adm-user-card__name">{u.name || "Unnamed"}</div>
          <div className="adm-user-card__email">{u.email || "No email"}</div>
        </div>
        <StatusBadge status={u.status} />
      </div>

      <div className="adm-user-card__joined">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        Joined {(u.created_at || u.createdat)?.toString().split("T")[0] || "—"}
      </div>

      <div className="adm-user-card__actions">
        <GhostButton
          onClick={() => onToggleStatus(id, u.status)}
          className="adm-user-card__toggle-btn"
        >
          {active ? "Disable" : "Enable"}
        </GhostButton>
        <button
          type="button"
          onClick={() => onResendEmail(id)}
          disabled={saving}
          className="adm-user-card__email-btn"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
          {saving ? "Sending..." : "Email"}
        </button>
      </div>
    </div>
  );
});

export const UserListRow = React.memo(function UserListRow({
  u,
  onToggleStatus,
  onResendEmail,
  sendingEmailFor,
}) {
  const active = u.status === "Active";
  const id = u.user_id || u.userid;
  const saving = sendingEmailFor === id;

  return (
    <div className="row-hover adm-user-row">
      <div className="adm-user-row__identity">
        <div className="brand-gradient adm-user-row__avatar">
          {(u.name || "?").charAt(0).toUpperCase()}
        </div>
        <div className="adm-user-row__meta">
          <div className="adm-user-row__name">{u.name || "Unnamed"}</div>
          <div className="adm-user-row__email">{u.email || "No email"}</div>
        </div>
      </div>
      <div className="adm-user-row__date">
        {(u.created_at || u.createdat)?.toString().split("T")[0] || "—"}
      </div>
      <StatusBadge status={u.status} />
      <div className="adm-user-row__actions">
        <GhostButton
          onClick={() => onToggleStatus(id, u.status)}
          className="adm-user-row__btn"
        >
          {active ? "Disable" : "Enable"}
        </GhostButton>
        <GhostButton
          onClick={() => onResendEmail(id)}
          disabled={saving}
          className="adm-user-row__btn adm-user-row__btn--invite"
        >
          {saving ? "Sending..." : "Invite"}
        </GhostButton>
      </div>
    </div>
  );
});

export const ExamCard = React.memo(function ExamCard({ exam }) {
  const meta = examStatusTone(exam.status);
  const running = String(exam.status).toUpperCase() === "RUNNING";

  return (
    <div className={`adm-exam-card adm-exam-card--${meta.tone}`}>
      <div className="adm-exam-card__bar" aria-hidden="true" />
      <div className="adm-exam-card__head">
        <div className="adm-exam-card__title">{exam.name}</div>
        <span className="adm-exam-card__pill">
          {running ? <span className="adm-exam-card__dot" aria-hidden="true" /> : null}
          {meta.label}
        </span>
      </div>
      <div className="adm-exam-card__schedule">
        <span className="adm-exam-card__schedule-item">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          {exam.date}
        </span>
        <span className="adm-exam-card__schedule-item">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          {exam.starttime} — {exam.endtime}
        </span>
      </div>
      <div className="adm-exam-card__metrics">
        <div className="adm-exam-card__metric-box">
          <div className="adm-exam-card__metric-label">Duration</div>
          <div className="adm-exam-card__metric-val">
            {exam.durationminutes}
            <span className="adm-exam-card__metric-unit">min</span>
          </div>
        </div>
        <div className="adm-exam-card__metric-box">
          <div className="adm-exam-card__metric-label">Status</div>
          <div className="adm-exam-card__status-val">{meta.label}</div>
        </div>
      </div>
    </div>
  );
});

export const ExamListRow = React.memo(function ExamListRow({ exam }) {
  const meta = examStatusTone(exam.status);
  const running = String(exam.status || "").toUpperCase() === "RUNNING";

  return (
    <div className={`row-hover adm-exam-row adm-exam-row--${meta.tone}`}>
      <div className="adm-exam-row__meta">
        <div className="adm-exam-row__name">{exam.name}</div>
        <div className="adm-exam-row__id">{exam.examid || "No exam ID"}</div>
      </div>
      <div className="adm-exam-row__date">{exam.date}</div>
      <div className="adm-exam-row__window">
        {exam.starttime} - {exam.endtime}
      </div>
      <div className="adm-exam-row__dur">
        {exam.durationminutes}
        <span className="adm-exam-row__unit">min</span>
      </div>
      <div className="adm-exam-row__status-wrap">
        <span className="adm-exam-row__pill">
          {running ? <span className="adm-exam-card__dot" aria-hidden="true" /> : null}
          {meta.label}
        </span>
      </div>
    </div>
  );
});
