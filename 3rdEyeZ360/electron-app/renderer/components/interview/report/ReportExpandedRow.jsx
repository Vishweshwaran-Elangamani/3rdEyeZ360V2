import React from "react";
import {
  formatDateTime,
  formatStatusLabel,
  statusToneKey,
  timelineEventTone,
} from "./interviewReportUtils";

function getLocationPillTone(locStatus) {
  if (locStatus === "MATCH") return "success";
  if (locStatus === "MISMATCH") return "danger";
  return "warning";
}

export function ReportExpandedRow({ row, onOpenEvidence }) {
  const locStatus = row.location_verification?.status;
  const locTone = getLocationPillTone(locStatus);
  const timeline = row.timeline || [];
  const reentryHistory = row.reentry_history || [];
  const violations = row.violations || [];

  return (
    <tr>
      <td colSpan="9" className="iv-report__expanded-cell">
        <div className="iv-report__expanded-card">
          <div>
            <div className="iv-report__section-head">
              <h4 className="iv-report__section-title">Session &amp; Attendance Timeline</h4>
              <div className="iv-report__section-pills">
                <span className={`iv-report__pill iv-report__pill--${locTone}`}>
                  Location:{" "}
                  {locStatus === "MATCH"
                    ? `Verified (${row.location_verification?.distance_meters ?? 0} m)`
                    : locStatus === "MISMATCH"
                      ? `Mismatch (${row.location_verification?.distance_meters ?? "?"} m)`
                      : "Unverified"}
                </span>
                <span className="iv-report__pill iv-report__pill--warning">
                  Warnings: {row.warning_count}
                </span>
              </div>
            </div>

            {timeline.length === 0 ? (
              <div className="iv-report__dashed-empty">No join/leave events recorded yet.</div>
            ) : (
              <div className="iv-report__stack">
                {timeline.map((ev, idx) => {
                  const meta = timelineEventTone(ev.event);
                  return (
                    <div
                      key={`tl-${row.assignment_id}-${idx}`}
                      className={`iv-report__timeline-row iv-report__timeline-row--${meta.tone}`}
                    >
                      <span className="iv-report__mono-time">{formatDateTime(ev.timestamp)}</span>
                      <span className={`iv-report__event-pill iv-report__pill--${meta.tone}`}>
                        {meta.label}
                      </span>
                      <span className="iv-report__timeline-note">
                        {ev.note || "—"}
                        {ev.recorded_reason ? ` (Reason: ${ev.recorded_reason})` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {reentryHistory.length > 0 ? (
            <div>
              <h4 className="iv-report__section-heading">
                Re-entry Requests ({reentryHistory.length})
              </h4>
              <div className="iv-report__stack">
                {reentryHistory.map((req) => {
                  const tone = statusToneKey(req.status);
                  return (
                    <div
                      key={`re-${row.assignment_id}-${req.request_number}`}
                      className="iv-report__reentry-card"
                    >
                      <div className="iv-report__reentry-head">
                        <b className="iv-report__reentry-title">
                          Re-entry Request #{req.request_number}
                        </b>
                        <span className={`iv-report__reentry-pill iv-report__pill--${tone}`}>
                          {formatStatusLabel(req.status)}
                        </span>
                      </div>
                      <div className="iv-report__reentry-grid">
                        <div>
                          <span className="iv-report__muted-label">Left / Disconnected: </span>
                          <b>{formatDateTime(req.disconnected_at, "—")}</b>
                        </div>
                        <div>
                          <span className="iv-report__muted-label">Requested At: </span>
                          <b>{formatDateTime(req.requested_at, "—")}</b>
                        </div>
                        <div>
                          <span className="iv-report__muted-label">Reviewed At: </span>
                          <b>{formatDateTime(req.reviewed_at, "—")}</b>
                        </div>
                        <div>
                          <span className="iv-report__muted-label">Rejoined At: </span>
                          <b>{formatDateTime(req.rejoined_at, "—")}</b>
                        </div>
                      </div>
                      {req.reason ? (
                        <div className="iv-report__reentry-reason">
                          <span className="iv-report__reason-label">Recorded Reason: </span>
                          {req.reason}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div>
            <h4 className="iv-report__section-heading">
              Violations &amp; Image Proof ({violations.length})
            </h4>
            {violations.length === 0 ? (
              <div className="iv-report__dashed-empty">
                No violations recorded during this interview.
              </div>
            ) : (
              <div className="iv-report__stack">
                {violations.map((v, idx) => {
                  const tone = statusToneKey(v.review_status);
                  const rejected =
                    v.review_status === "REJECTED" || v.review_status === "DISMISSED";

                  return (
                    <div
                      key={v.violation_id || `${row.assignment_id}-v-${idx}`}
                      className={`iv-report__violation-row ${
                        rejected ? "iv-report__violation-row--rejected" : ""
                      }`}
                    >
                      <span className="iv-report__mono-time">{formatDateTime(v.timestamp)}</span>
                      <span
                        className={`iv-report__violation-type ${
                          rejected ? "iv-report__violation-type--muted" : ""
                        }`}
                      >
                        {String(v.type || v.detail || "Violation").replaceAll("_", " ")}
                      </span>
                      <span className="iv-report__violation-msg">
                        {v.message || v.detail || "Violation recorded"}
                        {v.review_reason ? ` (Note: ${v.review_reason})` : ""}
                      </span>
                      <span className={`iv-report__violation-pill iv-report__pill--${tone}`}>
                        {formatStatusLabel(v.review_status || "PENDING")}
                      </span>
                      {v.violation_id && v.evidence_available ? (
                        <button
                          type="button"
                          onClick={() => void onOpenEvidence(v, row)}
                          className="iv-report__proof-btn"
                        >
                          View Image Proof
                        </button>
                      ) : (
                        <span className="iv-report__proof-missing">Proof unavailable</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}
