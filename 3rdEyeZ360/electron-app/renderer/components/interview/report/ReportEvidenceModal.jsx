import React from "react";
import { formatDateTime, formatStatusLabel } from "./interviewReportUtils";

export function ReportEvidenceModal({ open, evidence, loading, error, onClose }) {
  if (!open) return null;

  const src =
    evidence?.data_url || evidence?.dataurl || evidence?.image_url || evidence?.imageurl || "";

  const confidenceLabel = Number.isFinite(Number(evidence?.confidence))
    ? `${Math.round(
        Number(evidence.confidence) <= 1
          ? Number(evidence.confidence) * 100
          : Number(evidence.confidence),
      )}%`
    : "Unavailable";

  const metadataFields = [
    {
      label: "Violation",
      value: String(evidence?.type || evidence?.detail || "Unknown").replaceAll("_", " "),
      capitalize: true,
    },
    {
      label: "Review Status",
      value: formatStatusLabel(evidence?.review_status || "PENDING"),
      capitalize: false,
    },
    { label: "Confidence", value: confidenceLabel, capitalize: false },
    {
      label: "Captured At",
      value: formatDateTime(evidence?.timestamp, "Unavailable"),
      capitalize: false,
    },
  ];

  return (
    <div
      className="iv-report__modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Violation image proof"
        className="iv-report__modal-card"
      >
        <div className="iv-report__modal-head">
          <div className="iv-report__modal-head-copy">
            <div className="iv-report__modal-title">Violation Image Proof</div>
            <div className="iv-report__modal-sub">
              {String(evidence?.type || evidence?.detail || "Monitoring violation").replaceAll(
                "_",
                " ",
              )}
              {evidence?.candidate_name ? ` • ${evidence.candidate_name}` : ""}
              {evidence?.timestamp ? ` • ${formatDateTime(evidence.timestamp)}` : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evidence modal"
            className="iv-report__modal-close"
          >
            ×
          </button>
        </div>

        <div className="iv-report__modal-body">
          {loading ? (
            <div className="iv-report__modal-loading">
              <span className="iv-report__spinner" aria-hidden="true" />
              Loading captured image proof...
            </div>
          ) : error ? (
            <div className="iv-report__modal-error">{error}</div>
          ) : src ? (
            <div className="iv-report__modal-content">
              <div className="iv-report__modal-stage">
                <img src={src} alt="Captured violation proof" className="iv-report__modal-img" />
              </div>
              <div className="iv-report__modal-meta-grid">
                {metadataFields.map((field) => (
                  <div key={field.label} className="iv-report__modal-meta-cell">
                    <div className="iv-report__modal-meta-label">{field.label}</div>
                    <div
                      className={`iv-report__modal-meta-val ${
                        field.capitalize ? "iv-report__modal-meta-val--cap" : ""
                      }`}
                    >
                      {field.value}
                    </div>
                  </div>
                ))}
              </div>
              {evidence?.message ? (
                <div className="iv-report__modal-message">{evidence.message}</div>
              ) : null}
            </div>
          ) : (
            <div className="iv-report__modal-empty">
              Image proof is unavailable for this violation.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
