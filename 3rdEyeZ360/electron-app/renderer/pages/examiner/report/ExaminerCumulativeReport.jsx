import React from "react";
import {
  formatReportDateTime,
  formatStatus,
  exportCumulativeReportCsv,
  exportCumulativeReportExcel,
} from "../utils/examinerUtils";
import { ThemeToggle, GhostButton, GradientButton } from "../ui";
import { EvidenceModal } from "../modals";
import { CumulativeReportRow } from "./CumulativeReportRow";
import { ShareReportModal } from "./ShareReportModal";
import "../../../styles/examiner/ExaminerCumulativeReport.css";

const TABLE_HEADERS = [
  "Candidate",
  "Start time",
  "End time",
  "Duration",
  "Status",
  "Credibility",
  "Violations",
  "Details",
];

export default function ExaminerCumulativeReport({
  theme,
  toggleTheme,
  reportData,
  reportLoading,
  reportError,
  reportSearch,
  setReportSearch,
  reportStatus,
  setReportStatus,
  expandedReportCandidates,
  setExpandedReportCandidates,
  selectedExam,
  actionMsg,
  onBack,
  onRefresh,
  openReportViolationEvidence,
  evidenceModalOpen,
  selectedEvidence,
  evidenceLoading,
  evidenceError,
  onCloseEvidence,
  shareReportCandidate,
  setShareReportCandidate,
  shareReportWorking,
  shareIndividualReport,
}) {
  const summary = reportData?.summary || {};
  const rows = Array.isArray(reportData?.candidates) ? reportData.candidates : [];
  const statusOptions = [
    "ALL",
    ...Array.from(new Set(rows.map((row) => String(row.status || "UNKNOWN").toUpperCase()))),
  ];

  const query = reportSearch.trim().toLowerCase();
  const filteredRows = rows.filter((row) => {
    if (reportStatus !== "ALL" && String(row.status || "UNKNOWN").toUpperCase() !== reportStatus) {
      return false;
    }
    if (!query) return true;
    return [row.candidatename, row.candidateid, row.candidateemail, row.status]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  const totalViolations =
    summary.total_violations ?? rows.reduce((sum, row) => sum + row.violationcount, 0);

  const statCards = [
    {
      label: "Candidates",
      value: summary.total_candidates ?? rows.length,
      modifier: "accent",
    },
    {
      label: "Violations",
      value: totalViolations,
      modifier: "danger",
    },
    {
      label: "Avg credibility",
      value: `${summary.average_credibility ?? 0}%`,
      modifier: "success",
    },
    {
      label: "Assessment window",
      value: `${formatReportDateTime(summary.started_at)} → ${formatReportDateTime(summary.ended_at)}`,
      modifier: "window",
    },
  ];

  return (
    <div data-theme={theme} className="ex-report">
      <header className="ex-report__header">
        <GhostButton theme={theme} onClick={onBack}>
          Back
        </GhostButton>
        <div className="ex-report__title-wrap">
          <div className="ex-report__title">Cumulative Assessment Report</div>
          <div className="ex-report__subtitle">
            {reportData?.exam?.name || selectedExam?.name || "Assessment"}
          </div>
        </div>
        <GhostButton
          theme={theme}
          disabled={reportLoading || !reportData}
          onClick={() => exportCumulativeReportCsv(reportData)}
        >
          Download CSV
        </GhostButton>
        <GradientButton
          theme={theme}
          tone="success"
          disabled={reportLoading || !reportData}
          onClick={() => exportCumulativeReportExcel(reportData)}
          className="ex-report__excel-btn"
        >
          Download Excel
        </GradientButton>
        {actionMsg ? <span className="ex-report__action-msg">{actionMsg}</span> : null}
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
        <GhostButton theme={theme} disabled={reportLoading} onClick={onRefresh}>
          Refresh
        </GhostButton>
      </header>

      <main className="cumulative-report-scroll ex-report__main">
        {reportLoading ? (
          <div className="ex-report__loading">Loading cumulative report...</div>
        ) : reportError ? (
          <div className="ex-report__error">{reportError}</div>
        ) : (
          <>
            <div className="ex-report__stats-grid">
              {statCards.map((card) => (
                <div key={card.label} className="ex-report__stat-card">
                  <div className="ex-report__stat-label">{card.label}</div>
                  <div
                    className={`ex-report__stat-value ex-report__stat-value--${card.modifier}`}
                  >
                    {card.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="ex-report__filters">
              <input
                value={reportSearch}
                onChange={(event) => setReportSearch(event.target.value)}
                placeholder="Search candidate, ID, email or status..."
                className="ex-report__search"
              />
              <select
                value={reportStatus}
                onChange={(event) => setReportStatus(event.target.value)}
                className="ex-report__status-select"
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status === "ALL" ? "All statuses" : formatStatus(status)}
                  </option>
                ))}
              </select>
            </div>

            <div className="ex-report__table-wrap">
              <table className="ex-report__table">
                <thead>
                  <tr>
                    {TABLE_HEADERS.map((label) => (
                      <th key={label} className="ex-report__th">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="ex-report__empty">
                        No candidates match this report filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => (
                      <CumulativeReportRow
                        key={row.assessmentid || row.candidateid}
                        row={row}
                        isExpanded={Boolean(expandedReportCandidates[row.assessmentid])}
                        onToggleExpand={() =>
                          setExpandedReportCandidates((current) => ({
                            ...current,
                            [row.assessmentid]: !current[row.assessmentid],
                          }))
                        }
                        onShare={() => setShareReportCandidate(row)}
                        onOpenViolationEvidence={openReportViolationEvidence}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>

      <EvidenceModal
        open={evidenceModalOpen}
        theme={theme}
        evidence={selectedEvidence}
        loading={evidenceLoading}
        error={evidenceError}
        onClose={onCloseEvidence}
      />

      <ShareReportModal
        candidate={shareReportCandidate}
        examName={reportData?.exam?.name}
        theme={theme}
        working={shareReportWorking}
        onCancel={() => setShareReportCandidate(null)}
        onConfirm={shareIndividualReport}
      />
    </div>
  );
}
