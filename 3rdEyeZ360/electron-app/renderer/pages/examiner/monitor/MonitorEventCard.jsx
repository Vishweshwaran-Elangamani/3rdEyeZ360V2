import React from "react";

export function MonitorEventCard({
  event,
  isWarning,
  dismissingViolationId,
  onOpenEvidence,
  onRequestDismiss,
}) {
  const reviewStatus = String(
    event.review_status ?? event.reviewstatus ?? event.status ?? "",
  ).toUpperCase();
  const isDismissed = !isWarning && ["DISMISSED", "REJECTED"].includes(reviewStatus);
  const modifier = isDismissed ? "dismissed" : isWarning ? "warning" : "violation";
  const label = isDismissed ? "Dismissed" : isWarning ? "Warning" : "Violation";

  const detail = String(
    event.detail ?? event.type ?? event.violation_type ?? "Monitoring event",
  ).replaceAll("_", " ");
  const message =
    event.message ??
    event.description ??
    event.candidateaction ??
    event.candidate_action ??
    "No description";

  const confidenceValue = Number(event.confidence);
  const confidence = Number.isFinite(confidenceValue)
    ? confidenceValue <= 1
      ? Math.round(confidenceValue * 100)
      : Math.round(confidenceValue)
    : null;

  const hasEvidence =
    !isWarning &&
    Boolean(
      event.evidenceavailable ??
        event.evidence_available ??
        event.evidenceobject ??
        event.evidence_object ??
        event.screenshotpath ??
        event.screenshot_path,
    );

  const violationId = event.violationid ?? event.violation_id;
  const isDismissBusy = dismissingViolationId === violationId;

  return (
    <div className={`ex-monitor__event-card ex-monitor__event-card--${modifier}`}>
      <div className="ex-monitor__event-head">
        <span className="ex-monitor__event-badge">{label}</span>
        <span className="ex-monitor__event-time">
          {event.timestamp ? new Date(event.timestamp).toLocaleString() : "Time unavailable"}
        </span>
      </div>

      <div className="ex-monitor__event-detail">{detail}</div>
      <div className="ex-monitor__event-message">{message}</div>

      {confidence !== null ? (
        <div className="ex-monitor__event-confidence">Confidence: {confidence}%</div>
      ) : null}

      {hasEvidence ? (
        <button
          type="button"
          onClick={() => onOpenEvidence(event)}
          className="ex-monitor__evidence-btn"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          View captured evidence
        </button>
      ) : null}

      {!isWarning ? (
        <button
          type="button"
          disabled={isDismissed || isDismissBusy}
          onClick={() => onRequestDismiss(event)}
          className={`ex-monitor__dismiss-btn ${
            isDismissed ? "ex-monitor__dismiss-btn--done" : ""
          }`}
        >
          {isDismissed ? "Dismissed as false positive" : "Dismiss violation"}
        </button>
      ) : null}
    </div>
  );
}
