import React from "react";
import { STATUS_KEY, formatReportDateTime, formatReportDuration, formatStatus } from "../utils/examinerUtils";

const STATUS_MODIFIER_MAP = {
  success: "success",
  accent: "accent",
  accent2: "secondary",
  warning: "warning",
  danger: "danger",
  textMuted: "muted",
  textFaint: "faint",
};

function getStatusModifier(status) {
  const key = STATUS_KEY[String(status || "").toUpperCase()];
  return STATUS_MODIFIER_MAP[key] || "muted";
}

function getCredibilityTone(score) {
  if (score >= 70) return "success";
  if (score >= 40) return "warning";
  return "danger";
}

export function CumulativeReportRow({
  row,
  isExpanded,
  onToggleExpand,
  onShare,
  onOpenViolationEvidence,
}) {
  const statusModifier = getStatusModifier(row.status);
  const credibilityTone = getCredibilityTone(row.credibilityscore);
  const violationsTone = row.violationcount ? "danger" : "muted";

  return (
    <React.Fragment>
      <tr>
        <td className="ex-report__cell">
          <div className="ex-report__candidate-name">{row.candidatename}</div>
          <div className="ex-report__candidate-meta">
            {row.candidateid}
            {row.candidateemail ? ` • ${row.candidateemail}` : ""}
          </div>
        </td>
        <td className="ex-report__time-cell">{formatReportDateTime(row.starttime)}</td>
        <td className="ex-report__time-cell">
          {row.endtime ? formatReportDateTime(row.endtime) : "In progress"}
        </td>
        <td className="ex-report__time-cell">
          {formatReportDuration(row.starttime, row.endtime)}
        </td>
        <td className="ex-report__cell">
          <span className={`ex-report__status ex-report__status--${statusModifier}`}>
            {formatStatus(row.status)}
          </span>
        </td>
        <td className={`ex-report__metric-cell ex-report__metric-cell--${credibilityTone}`}>
          {row.credibilityscore}%
        </td>
        <td className={`ex-report__metric-cell ex-report__metric-cell--${violationsTone}`}>
          {row.violationcount}
        </td>
        <td className="ex-report__cell">
          <div className="ex-report__row-actions">
            <button type="button" onClick={onToggleExpand} className="ex-report__toggle-btn">
              {isExpanded ? "Hide" : "View"}
            </button>
            {row.reportshared ? (
              <button
                type="button"
                disabled
                title={`Report shared on ${formatReportDateTime(row.reportsharedat)}`}
                className="ex-report__shared-btn"
              >
                Shared on {formatReportDateTime(row.reportsharedat)}
              </button>
            ) : (
              <button type="button" onClick={onShare} className="ex-report__share-btn">
                Share
              </button>
            )}
          </div>
        </td>
      </tr>

      {isExpanded ? (
        <tr>
          <td colSpan="8" className="ex-report__drawer-cell">
            <div className="ex-report__drawer-box">
              {row.violations.length === 0 ? (
                <div className="ex-report__no-violations">No confirmed violations recorded.</div>
              ) : (
                <div className="ex-report__violations-list">
                  {row.violations.map((violation, index) => {
                    const violationId = violation.violationid || violation.violation_id;
                    return (
                      <div
                        key={violationId || `${row.assessmentid}-${index}`}
                        className="ex-report__violation-item"
                      >
                        <span className="ex-report__violation-time">
                          {formatReportDateTime(violation.timestamp)}
                        </span>
                        <span className="ex-report__violation-type">
                          {String(violation.type || violation.detail || "Violation").replaceAll(
                            "_",
                            " ",
                          )}
                        </span>
                        <span className="ex-report__violation-detail">
                          {violation.message || violation.detail || "Violation recorded"}
                        </span>
                        {violationId ? (
                          <button
                            type="button"
                            onClick={() => void onOpenViolationEvidence(violation, row)}
                            className="ex-report__proof-btn"
                          >
                            View Image Proof
                          </button>
                        ) : (
                          <span className="ex-report__proof-missing">Proof unavailable</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </td>
        </tr>
      ) : null}
    </React.Fragment>
  );
}
