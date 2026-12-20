import React from "react";

const pick = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const formatEventTitle = (value) =>
  String(value || "Monitoring event")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

export function AlertViolationCard({
  violation,
  index,
  imageSrc,
  isImageLoading,
  isWide,
  busy,
  onPreview,
  onRetryImage,
  onReview,
}) {
  const id = violation.violationid || violation.violation_id || index;
  const rs = String(pick(violation.reviewstatus, violation.review_status, "PENDING")).toUpperCase();
  const evidenceAvailable = Boolean(
    pick(
      violation.evidenceavailable,
      violation.evidence_available,
      violation.evidenceobject,
      violation.evidence_object,
      false,
    ),
  );
  const statusTone = rs === "ACCEPTED" ? "approved" : rs === "REJECTED" ? "rejected" : "pending";
  const statusLabel =
    rs === "ACCEPTED" ? "APPROVED" : rs === "REJECTED" ? "REJECTED" : "PENDING";
  const timestamp = pick(violation.createdat, violation.created_at, violation.timestamp);
  const reviewReason = pick(violation.reviewreason, violation.review_reason);

  return (
    <article key={id} className={`iv-alerts__card iv-alerts__card--${statusTone}`}>
      <div className={`iv-alerts__media ${isWide ? "iv-alerts__media--wide" : ""}`}>
        {imageSrc ? (
          <>
            <img
              src={imageSrc}
              alt="Violation evidence"
              onClick={() => onPreview(imageSrc)}
              className="iv-alerts__img"
            />
            <button
              type="button"
              onClick={() => onPreview(imageSrc)}
              className="iv-alerts__expand-btn"
            >
              Expand
            </button>
          </>
        ) : (
          <div className="iv-alerts__media-empty">
            {isImageLoading ? (
              "Loading evidence..."
            ) : evidenceAvailable ? (
              <div className="iv-alerts__retry-wrap">
                <span>Evidence unavailable</span>
                {onRetryImage ? (
                  <button
                    type="button"
                    onClick={() => onRetryImage(violation)}
                    className="iv-alerts__retry-btn"
                  >
                    Retry
                  </button>
                ) : null}
              </div>
            ) : (
              "No evidence captured"
            )}
          </div>
        )}
      </div>

      <div className="iv-alerts__card-body">
        <div className="iv-alerts__card-head">
          <b className="iv-alerts__card-title">
            {formatEventTitle(
              pick(violation.issue, violation.detail, violation.detectiontype, violation.detection_type),
            )}
          </b>
          <span className={`iv-alerts__status-pill iv-alerts__status-pill--${statusTone}`}>
            {statusLabel}
          </span>
        </div>

        <div className="iv-alerts__card-meta">
          {timestamp ? new Date(timestamp).toLocaleString() : ""}
          {Number.isFinite(Number(violation.confidence))
            ? ` • Confidence ${Number(violation.confidence || 0).toFixed(2)}`
            : ""}
        </div>

        <p className="iv-alerts__card-msg">
          {pick(violation.message, violation.detail, "Violation detected")}
        </p>

        {reviewReason ? <div className="iv-alerts__reason-box">Reason: {reviewReason}</div> : null}

        <div className="iv-alerts__card-actions">
          <button
            type="button"
            disabled={Boolean(busy) || rs === "ACCEPTED"}
            onClick={() => onReview(violation, "ACCEPTED")}
            className={`iv-alerts__action-btn iv-alerts__action-btn--approve ${
              rs === "ACCEPTED" ? "iv-alerts__action-btn--done" : ""
            }`}
          >
            {rs === "ACCEPTED" ? "Approved" : "Approve"}
          </button>
          <button
            type="button"
            disabled={Boolean(busy) || rs === "REJECTED"}
            onClick={() => onReview(violation, "REJECTED")}
            className={`iv-alerts__action-btn iv-alerts__action-btn--reject ${
              rs === "REJECTED" ? "iv-alerts__action-btn--done" : ""
            }`}
          >
            {rs === "REJECTED" ? "Rejected" : "Reject"}
          </button>
        </div>
      </div>
    </article>
  );
}
