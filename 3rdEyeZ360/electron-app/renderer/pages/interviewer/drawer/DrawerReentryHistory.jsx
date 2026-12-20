import React from "react";
import { GradientButton } from "../ui";

function getHistoryStatusTone(status) {
  if (status === "APPROVED") return "success";
  if (status === "REJECTED") return "danger";
  return "warning";
}

export function DrawerReentryHistory({
  admission,
  reasonDrafts,
  setReasonDrafts,
  reasonBusy,
  saveReentryReason,
}) {
  const history = admission?.request_history || [];

  return (
    <div className="iv-drawer__section-card">
      <div className="iv-drawer__section-title">Re-entry History</div>
      <div className="iv-drawer__section-sub">
        Requests: {admission?.request_count || 0} • Approved: {admission?.successful_reentries || 0}{" "}
        • Reasons pending: {admission?.reasons_pending || 0}
      </div>

      {history.length === 0 ? (
        <div className="iv-drawer__history-empty">No re-entry requests recorded.</div>
      ) : (
        history.slice(0, 15).map((entry) => {
          const tone = getHistoryStatusTone(entry.status);
          const draft = reasonDrafts[entry.request_number] || "";
          const needsReason =
            entry.status === "APPROVED" && entry.reason_status !== "RECORDED";

          return (
            <div key={entry.request_number} className="iv-drawer__history-item">
              <div className="iv-drawer__history-head">
                <span>Re-entry #{entry.request_number}</span>
                <span className={`iv-drawer__history-status iv-drawer__history-status--${tone}`}>
                  {entry.status}
                </span>
              </div>

              {needsReason ? (
                <div className="iv-drawer__reason-form">
                  <div className="iv-drawer__reason-prompt">
                    Record the candidate&apos;s explanation for the previous disconnect:
                  </div>
                  <textarea
                    rows={3}
                    value={draft}
                    onChange={(event) =>
                      setReasonDrafts((prev) => ({
                        ...prev,
                        [entry.request_number]: event.target.value,
                      }))
                    }
                    placeholder="Reason provided verbally by the candidate..."
                    className="iv-drawer__reason-input"
                  />
                  <GradientButton
                    disabled={reasonBusy || String(draft).trim().length < 5}
                    onClick={() => saveReentryReason(entry.request_number)}
                    className="iv-drawer__full-btn"
                  >
                    Save Reason
                  </GradientButton>
                </div>
              ) : (
                <div className="iv-drawer__history-note">
                  {entry.reason_status === "RECORDED"
                    ? `Recorded reason: ${entry.reason}`
                    : entry.status === "REJECTED"
                      ? "Entry declined"
                      : "Awaiting admission"}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
