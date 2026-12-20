import React from "react";

export function SharedReportsSection({ isVisible, loading, reports, onOpenReport }) {
  return (
    <div className={`cd-dash__reports ${isVisible ? "" : "cd-dash__section--hidden"}`}>
      <div className="cd-dash__reports-header">
        <div>
          <h3 className="cd-dash__section-title">Shared Assessment Reports</h3>
          <p className="cd-dash__section-sub">Reports securely shared by your examiner.</p>
        </div>
      </div>

      {loading ? (
        <div className="cd-dash__reports-loading">Loading shared reports...</div>
      ) : reports.length === 0 ? (
        <div className="cd-dash__reports-empty">No reports have been shared with you yet.</div>
      ) : (
        <div className="cd-dash__reports-grid">
          {reports.map((report) => {
            const snapshot = report.snapshot || {};
            return (
              <div key={report.share_id} className="cd-dash__report-card">
                <div className="cd-dash__report-title">
                  {snapshot.assessment_name || "Assessment Report"}
                </div>
                <div className="cd-dash__report-date">
                  Shared {report.shared_at ? new Date(report.shared_at).toLocaleString() : "recently"}
                </div>
                <div className="cd-dash__report-meta">
                  <span>{snapshot.credibility_score ?? 0}% credibility</span>
                  <span>•</span>
                  <span>{snapshot.violation_count ?? 0} violations</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenReport(report.share_id)}
                  className="cd-dash__report-btn"
                >
                  View Report
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SharedReportModal({
  report,
  evidenceLoadingId,
  onClose,
  onOpenEvidence,
}) {
  if (!report) return null;

  const snapshot = report.snapshot || {};
  const summaryStats = [
    [
      "Start",
      snapshot.start_time ? new Date(snapshot.start_time).toLocaleString() : "Not available",
    ],
    ["End", snapshot.end_time ? new Date(snapshot.end_time).toLocaleString() : "Not available"],
    ["Status", snapshot.final_status || "Unknown"],
    ["Credibility", `${snapshot.credibility_score ?? 0}%`],
    [
      "Violations",
      `${snapshot.violation_count ?? 0} / ${snapshot.violation_limit ?? "—"}`,
    ],
  ];
  const violations = snapshot.violations || [];

  return (
    <div className="cd-dash__modal-backdrop">
      <div className="cd-dash__report-modal">
        <div className="cd-dash__report-modal-head">
          <div>
            <div className="cd-dash__report-modal-kicker">Shared assessment report</div>
            <h2 className="cd-dash__report-modal-title">{snapshot.assessment_name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shared report"
            className="cd-dash__modal-close"
          >
            ×
          </button>
        </div>

        <div className="cd-dash__report-summary-grid">
          {summaryStats.map(([label, value]) => (
            <div key={label} className="cd-dash__report-summary-card">
              <div className="cd-dash__report-summary-label">{label}</div>
              <div className="cd-dash__report-summary-value">{value}</div>
            </div>
          ))}
        </div>

        <h3 className="cd-dash__report-violations-heading">Confirmed violations and timings</h3>
        {violations.length === 0 ? (
          <div className="cd-dash__report-violations-empty">
            No confirmed violations were included.
          </div>
        ) : (
          <div className="cd-dash__report-violations-list">
            {violations.map((violation, index) => {
              const violationId = violation.violation_id || violation.violationid;
              const isProofLoading = evidenceLoadingId === violationId;
              return (
                <div key={`${violation.timestamp}-${index}`} className="cd-dash__violation-item">
                  <div className="cd-dash__violation-top">
                    <strong className="cd-dash__violation-type">
                      {String(violation.type || "Violation").replaceAll("_", " ")}
                    </strong>
                    <span className="cd-dash__violation-time">
                      {violation.timestamp
                        ? new Date(violation.timestamp).toLocaleString()
                        : "Time unavailable"}
                    </span>
                  </div>
                  <div className="cd-dash__violation-msg">
                    {violation.message || "Violation recorded"}
                  </div>
                  {violation.evidence_available || violation.evidenceavailable ? (
                    <button
                      type="button"
                      disabled={isProofLoading}
                      onClick={() => void onOpenEvidence(violation)}
                      className="cd-dash__proof-btn"
                    >
                      {isProofLoading ? "Loading proof..." : "View Image Proof"}
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function EvidenceProofModal({ evidence, onClose }) {
  if (!evidence) return null;

  const typeLabel = String(evidence.type || "Violation").replaceAll("_", " ");

  return (
    <div role="dialog" aria-modal="true" className="cd-dash__proof-backdrop">
      <div className="cd-dash__proof-modal">
        <div className="cd-dash__proof-head">
          <div>
            <div className="cd-dash__proof-kicker">Violation image proof</div>
            <div className="cd-dash__proof-type">{typeLabel}</div>
            <div className="cd-dash__proof-time">
              {evidence.timestamp
                ? new Date(evidence.timestamp).toLocaleString()
                : "Time unavailable"}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image proof"
            className="cd-dash__proof-close"
          >
            ×
          </button>
        </div>

        <div className="cd-dash__proof-stage">
          <img
            src={evidence.data_url}
            alt={`Image proof for ${typeLabel}`}
            className="cd-dash__proof-img"
          />
        </div>

        <div className="cd-dash__proof-footnote">
          Image proof is shown through the authenticated Candidate account. Storage details are not
          exposed.
        </div>
      </div>
    </div>
  );
}
