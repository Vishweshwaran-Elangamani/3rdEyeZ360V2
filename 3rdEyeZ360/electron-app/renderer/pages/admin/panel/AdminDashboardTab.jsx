import React from "react";
import { safeText } from "../utils/adminUtils";
import { GhostButton, RingProgress, StatOrb } from "../ui";

function SectionHeading({ children }) {
  return (
    <div className="adm-panel__section-heading">
      <span className="adm-panel__heading-bar" />
      {children}
    </div>
  );
}

export function AdminDashboardTab({
  t,
  stats,
  exams,
  auditLogs,
  onSelectTab,
}) {
  const totalUsers = (Number(stats.total_candidates) || 0) + (Number(stats.total_examiners) || 0);
  const candPct =
    totalUsers > 0 ? Math.round(((Number(stats.total_candidates) || 0) / totalUsers) * 100) : 0;
  const examPct = 100 - candPct;

  const examTotal = exams.length || Number(stats.total_exams) || 0;
  const completedExams = exams.filter((e) => String(e.status).toUpperCase() === "COMPLETED").length;
  const runningExams = exams.filter((e) => String(e.status).toUpperCase() === "RUNNING").length;
  const upcomingExams = exams.filter((e) => {
    const s = String(e.status).toUpperCase();
    return s === "PUBLISHED" || s === "DRAFT";
  }).length;

  const completedPct = examTotal ? (completedExams / examTotal) * 100 : 0;
  const upcomingPct = examTotal ? (upcomingExams / examTotal) * 100 : 0;
  const runningPct = examTotal ? (runningExams / examTotal) * 100 : 0;
  const recentLogs = auditLogs.slice(0, 6);

  return (
    <div className="adm-panel__dashboard">
      <div className="adm-panel__stats-row">
        <StatOrb
          label="Total Candidates"
          value={stats.total_candidates}
          color={t.accent}
          gradient={t.accentGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          }
        />
        <StatOrb
          label="Total Examiners"
          value={stats.total_examiners}
          color={t.success}
          gradient={t.successGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
          }
        />
        <StatOrb
          label="Total Exams"
          value={examTotal}
          color={t.warning}
          gradient={t.warningGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="4" y="4" width="16" height="16" rx="2" />
              <path d="M9 10h6M9 14h4" />
            </svg>
          }
        />
        <StatOrb
          label="Active Assessments"
          value={stats.active_assessments}
          color={t.danger}
          gradient={t.dangerGradient}
          icon={
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="3" fill="currentColor" />
            </svg>
          }
        />
      </div>

      <div className="adm-panel__overview-grid">
        <div className="adm-panel__card adm-panel__completion-card">
          <SectionHeading>Exam Completion</SectionHeading>
          <div className="adm-panel__completion-row">
            <RingProgress
              value={completedExams}
              total={Math.max(examTotal, 1)}
              color={t.success}
              size={104}
              stroke={9}
              showPct
            />
            <div className="adm-panel__stack-sm">
              <div>
                <div className="adm-panel__big-count">
                  {completedExams}
                  <span className="adm-panel__count-total"> / {examTotal}</span>
                </div>
                <div className="adm-panel__count-caption">exams completed</div>
              </div>
              <div className="adm-panel__legend-col">
                <span className="adm-panel__legend-item">
                  <span className="adm-panel__swatch adm-panel__swatch--success" /> Completed ·{" "}
                  {completedExams}
                </span>
                <span className="adm-panel__legend-item">
                  <span className="adm-panel__swatch adm-panel__swatch--info" /> Upcoming ·{" "}
                  {upcomingExams}
                </span>
                <span className="adm-panel__legend-item">
                  <span className="adm-panel__swatch adm-panel__swatch--warning" /> Running ·{" "}
                  {runningExams}
                </span>
              </div>
            </div>
          </div>

          <div className="adm-panel__seg-bar">
            <div
              className="adm-panel__seg adm-panel__seg--success"
              style={{ "--seg-w": `${completedPct}%` }}
            />
            <div
              className="adm-panel__seg adm-panel__seg--info"
              style={{ "--seg-w": `${upcomingPct}%` }}
            />
            <div
              className="adm-panel__seg adm-panel__seg--warning"
              style={{ "--seg-w": `${runningPct}%` }}
            />
          </div>

          <div className="adm-panel__card-footer">
            <GhostButton onClick={() => onSelectTab("Exams")} className="adm-panel__full-btn">
              View all exams
            </GhostButton>
          </div>
        </div>

        <div className="adm-panel__card adm-panel__card--padded">
          <SectionHeading>User Distribution</SectionHeading>
          <div className="adm-panel__dist-total">{totalUsers}</div>
          <div className="adm-panel__dist-sub">total users on the platform</div>
          <div className="adm-panel__dist-bar">
            <div
              className="adm-panel__seg adm-panel__seg--accent"
              style={{ "--seg-w": `${candPct}%` }}
            />
            <div
              className="adm-panel__seg adm-panel__seg--success"
              style={{ "--seg-w": `${examPct}%` }}
            />
          </div>
          <div className="adm-panel__stack-sm">
            <div className="adm-panel__dist-row">
              <span className="adm-panel__dist-label">
                <span className="adm-panel__swatch-lg adm-panel__swatch--accent" /> Candidates
              </span>
              <span className="adm-panel__dist-val">
                {stats.total_candidates ?? 0} · {candPct}%
              </span>
            </div>
            <div className="adm-panel__dist-row">
              <span className="adm-panel__dist-label">
                <span className="adm-panel__swatch-lg adm-panel__swatch--success" /> Examiners
              </span>
              <span className="adm-panel__dist-val">
                {stats.total_examiners ?? 0} · {examPct}%
              </span>
            </div>
          </div>
        </div>

        <div className="adm-panel__card adm-panel__card--padded">
          <div className="adm-panel__activity-head">
            <SectionHeading>Recent Activity</SectionHeading>
            <GhostButton
              onClick={() => onSelectTab("Audit Logs")}
              className="adm-panel__view-all-btn"
            >
              View all
            </GhostButton>
          </div>
          {recentLogs.length === 0 ? (
            <div className="adm-panel__activity-empty">No recent activity.</div>
          ) : (
            <div className="adm-panel__activity-list">
              {recentLogs.map((log, idx) => (
                <div key={log.log_id || log.audit_id || idx} className="adm-panel__activity-item">
                  <div className="adm-panel__activity-icon">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </div>
                  <div className="adm-panel__activity-copy">
                    <div className="adm-panel__activity-action">
                      {safeText(log.action) || "Action"}
                    </div>
                    <div className="adm-panel__activity-meta">
                      {safeText(log.user_id || log.userid || "System")}
                      {log.reason ? ` — ${safeText(log.reason)}` : ""}
                    </div>
                  </div>
                  <div className="adm-panel__activity-time">
                    {log.timestamp
                      ? new Date(log.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
