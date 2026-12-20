import React, { useState } from "react";
import { useTheme } from "../../../utils/theme";
import {
  exportCsv,
  exportExcel,
  formatDateTime,
  formatDuration,
  formatStatusLabel,
  statusToneKey,
} from "./interviewReportUtils";
import { useInterviewReport } from "./useInterviewReport";
import { ReportEvidenceModal } from "./ReportEvidenceModal";
import { ReportExpandedRow } from "./ReportExpandedRow";
import "../../../styles/interview/InterviewReportView.css";

const TABLE_HEADERS = [
  "Candidate",
  "Joined At",
  "Left At",
  "Duration",
  "Re-entries",
  "Status",
  "Credibility",
  "Violations",
  "Details",
];

function getCredibilityTone(score) {
  if (score >= 70) return "success";
  if (score >= 40) return "warning";
  return "danger";
}

export default function InterviewReportView({ interview, initialAssignmentId = null, onBack }) {
  const { theme, toggleTheme } = useTheme();
  const interviewId = interview?.interview_id;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const report = useInterviewReport({ interviewId, initialAssignmentId });
  const summary = report.reportData?.summary || {};
  const rows = Array.isArray(report.reportData?.candidates) ? report.reportData.candidates : [];

  const statusOptions = [
    "ALL",
    ...Array.from(new Set(rows.map((r) => String(r.status || "ASSIGNED").toUpperCase()))),
  ];

  const query = search.trim().toLowerCase();
  const filteredRows = rows.filter((row) => {
    if (statusFilter !== "ALL" && String(row.status || "ASSIGNED").toUpperCase() !== statusFilter) {
      return false;
    }
    if (!query) return true;
    return [row.candidate_name, row.candidate_id, row.candidate_email, row.status]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  const statCards = [
    { label: "Candidates", value: summary.total_candidates ?? rows.length, tone: "accent" },
    { label: "Active Violations", value: summary.total_violations ?? 0, tone: "danger" },
    { label: "Re-entry Requests", value: summary.total_reentries ?? 0, tone: "warning" },
    {
      label: "Avg Credibility",
      value: `${summary.average_credibility ?? 100}%`,
      tone: "success",
    },
    {
      label: "Interview Window",
      value: `${formatDateTime(summary.started_at, "Not started")} → ${formatDateTime(
        summary.ended_at,
        "In progress",
      )}`,
      tone: "info",
      compact: true,
    },
  ];

  const exportDisabled = report.loading || !report.reportData;

  return (
    <div data-theme={theme} className="iv-report">
      <header className="iv-report__header">
        <button type="button" onClick={onBack} className="iv-report__ghost-btn">
          ← Back
        </button>

        <div className="iv-report__header-titles">
          <div className="iv-report__title">Interview Report</div>
          <div className="iv-report__subtitle">
            {report.reportData?.interview?.name || interview?.name || "Interview"} • {interviewId}
          </div>
        </div>

        <button
          type="button"
          disabled={exportDisabled}
          onClick={() => exportCsv(report.reportData)}
          className="iv-report__ghost-btn"
        >
          Download CSV
        </button>

        <button
          type="button"
          disabled={exportDisabled}
          onClick={() => exportExcel(report.reportData)}
          className="iv-report__excel-btn"
        >
          Download Excel
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          className="iv-report__ghost-btn"
        >
          {theme === "dark" ? "Light" : "Dark"}
        </button>

        <button
          type="button"
          disabled={report.loading}
          onClick={() => void report.loadReport()}
          className="iv-report__ghost-btn"
        >
          Refresh
        </button>
      </header>

      <main className="iv-report__main">
        {report.loading ? (
          <div className="iv-report__loading">Loading interview report...</div>
        ) : report.error ? (
          <div className="iv-report__error" role="alert">
            {report.error}
          </div>
        ) : (
          <>
            <div className="iv-report__kpi-grid">
              {statCards.map((card) => (
                <div key={card.label} className="iv-report__kpi-card">
                  <div className="iv-report__kpi-label">{card.label}</div>
                  <div
                    className={`iv-report__kpi-value iv-report__kpi-value--${card.tone} ${
                      card.compact ? "iv-report__kpi-value--compact" : ""
                    }`}
                  >
                    {card.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="iv-report__filters">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search candidate, ID, email or status..."
                className="iv-report__search-input"
              />
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="iv-report__status-select"
              >
                {statusOptions.map((st) => (
                  <option key={st} value={st}>
                    {st === "ALL" ? "All statuses" : formatStatusLabel(st)}
                  </option>
                ))}
              </select>
            </div>

            <div className="iv-report__table-wrap">
              <table className="iv-report__table">
                <thead>
                  <tr>
                    {TABLE_HEADERS.map((label) => (
                      <th key={label} className="iv-report__th">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="iv-report__empty-cell">
                        No candidates match this report filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const isOpen = Boolean(report.expanded[row.assignment_id]);
                      const statusTone = statusToneKey(row.status);
                      const credTone = getCredibilityTone(row.credibility_score);

                      return (
                        <React.Fragment key={row.assignment_id}>
                          <tr>
                            <td className="iv-report__td">
                              <div className="iv-report__cand-name">{row.candidate_name}</div>
                              <div className="iv-report__cand-sub">
                                {row.candidate_id}
                                {row.candidate_email ? ` • ${row.candidate_email}` : ""}
                              </div>
                            </td>
                            <td className="iv-report__td iv-report__td--sm">
                              {formatDateTime(row.joined_at, "Not joined")}
                            </td>
                            <td className="iv-report__td iv-report__td--sm">
                              {row.left_at
                                ? formatDateTime(row.left_at)
                                : row.joined_at
                                  ? "In progress"
                                  : "—"}
                            </td>
                            <td className="iv-report__td iv-report__td--mono">
                              {formatDuration(row.joined_at, row.left_at)}
                            </td>
                            <td
                              className={`iv-report__td iv-report__td--reentry ${
                                row.reentry_request_count > 0 ? "iv-report__td--warn" : ""
                              }`}
                            >
                              {row.reentry_request_count}
                              {row.reentry_request_count > 0
                                ? ` (${row.successful_reentry_count} approved)`
                                : ""}
                            </td>
                            <td className="iv-report__td">
                              <span className={`iv-report__status-pill iv-report__pill--${statusTone}`}>
                                {formatStatusLabel(row.status)}
                              </span>
                            </td>
                            <td className={`iv-report__td iv-report__td--score iv-report__td--${credTone}`}>
                              {row.credibility_score}%
                            </td>
                            <td
                              className={`iv-report__td iv-report__td--score ${
                                row.violation_count ? "iv-report__td--danger" : "iv-report__td--muted"
                              }`}
                            >
                              {row.violation_count}
                            </td>
                            <td className="iv-report__td">
                              <button
                                type="button"
                                onClick={() => report.toggleExpanded(row.assignment_id)}
                                className={`iv-report__toggle-btn ${
                                  isOpen ? "iv-report__toggle-btn--open" : ""
                                }`}
                              >
                                {isOpen ? "Hide" : "View"}
                              </button>
                            </td>
                          </tr>

                          {isOpen ? (
                            <ReportExpandedRow
                              row={row}
                              onOpenEvidence={report.openViolationEvidence}
                            />
                          ) : null}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>

      <ReportEvidenceModal
        open={report.evidenceOpen}
        evidence={report.selectedEvidence}
        loading={report.evidenceLoading}
        error={report.evidenceError}
        onClose={report.closeEvidenceModal}
      />
    </div>
  );
}
