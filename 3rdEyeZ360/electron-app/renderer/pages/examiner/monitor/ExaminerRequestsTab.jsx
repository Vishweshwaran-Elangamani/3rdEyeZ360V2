import React from "react";
import { requestTypeLabel } from "../utils/examinerUtils";
import { GhostButton, GradientButton } from "../ui";
import "../../../styles/examiner/ExaminerRequestsTab.css";

const REQUEST_STATUS_META = {
  PENDING: { label: "Pending", modifier: "pending" },
  APPROVED: { label: "Approved", modifier: "approved" },
  REJECTED: { label: "Rejected", modifier: "rejected" },
};

export default function ExaminerRequestsTab({
  theme,
  reentryRequests,
  reviewingRequestId,
  handleReentryReview,
  onReviewEvidence,
}) {
  return (
    <div className="ex-requests">
      {reentryRequests.length === 0 ? (
        <div className="ex-requests__empty">No pending requests.</div>
      ) : (
        <div className="ex-requests__list">
          {reentryRequests.map((req) => {
            const statusKey = String(req.status || "").toUpperCase();
            const statusMeta = REQUEST_STATUS_META[statusKey] || {
              label: req.status || "Unknown",
              modifier: "unknown",
            };
            const isWorking = reviewingRequestId === req.requestid;

            const reentryStats = [
              {
                label: "Warnings",
                value: req.warningcount ?? req.warning_count ?? 0,
                tone: "warning",
              },
              {
                label: "Violations",
                value: req.violationcount ?? req.violation_count ?? 0,
                tone: "danger",
              },
              {
                label: "Limit",
                value: req.violationthreshold ?? req.violation_threshold ?? "-",
                tone: "danger",
              },
              {
                label: "Credibility",
                value: `${req.credibilityscore ?? req.credibility_score ?? 100}%`,
                tone: "accent",
              },
            ];

            return (
              <div key={req.requestid} className="ex-requests__card">
                <div className="ex-requests__card-header">
                  <div className="ex-requests__title">{requestTypeLabel(req.type)} Request</div>
                  <span
                    className={`ex-requests__status-pill ex-requests__status-pill--${statusMeta.modifier}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>

                <div className="ex-requests__meta">
                  {req.candidatename ? `${req.candidatename} • ` : ""}
                  Candidate {req.candidateid} • Assessment {req.assessmentid}
                </div>

                <div className="ex-requests__reason">
                  {req.reason || "No reason provided"}
                </div>

                {req.createdat ? (
                  <div className="ex-requests__timestamp">
                    Requested at {new Date(req.createdat).toLocaleString()}
                  </div>
                ) : null}

                {req.reviewedat && req.status !== "PENDING" ? (
                  <div className="ex-requests__timestamp">
                    Reviewed at {new Date(req.reviewedat).toLocaleString()}
                  </div>
                ) : null}

                {req.reviewreason && req.status !== "PENDING" ? (
                  <div className="ex-requests__review-reason">
                    Review reason: {req.reviewreason}
                  </div>
                ) : null}

                {req.type === "REENTRY" ? (
                  <div className="ex-requests__metrics">
                    {reentryStats.map((stat) => (
                      <div key={stat.label} className="ex-requests__metric-card">
                        <div className="ex-requests__metric-label">{stat.label}</div>
                        <div
                          className={`ex-requests__metric-value ex-requests__metric-value--${stat.tone}`}
                        >
                          {stat.value}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {req.status === "PENDING" ? (
                  <div className="ex-requests__actions">
                    {req.type === "REENTRY" ? (
                      <GhostButton
                        theme={theme}
                        onClick={() => onReviewEvidence(req)}
                        className="ex-requests__action-btn"
                      >
                        Review evidence
                      </GhostButton>
                    ) : null}
                    <GradientButton
                      theme={theme}
                      tone="success"
                      onClick={() => handleReentryReview(req, true)}
                      disabled={isWorking}
                      className="ex-requests__action-btn"
                    >
                      {isWorking ? "Working..." : "Approve"}
                    </GradientButton>
                    <GradientButton
                      theme={theme}
                      tone="danger"
                      onClick={() => handleReentryReview(req, false)}
                      disabled={isWorking}
                      className="ex-requests__action-btn"
                    >
                      {isWorking ? "Working..." : "Reject"}
                    </GradientButton>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
