import React from "react";
import "../../../styles/examiner/ExaminerModals.css";

function formatConfidence(rawConfidence) {
  const numeric = Number(rawConfidence);
  if (!Number.isFinite(numeric)) return "Unavailable";
  const percentage = numeric <= 1 ? numeric * 100 : numeric;
  return `${Math.round(percentage)}%`;
}

export function EvidenceModal({ open, evidence, loading, error, onClose }) {
  if (!open) return null;

  const imageSrc = evidence?.imageurl || evidence?.image_url || evidence?.data_url;
  const metaItems = evidence
    ? [
        {
          label: "Violation",
          value: String(evidence.detail || "Unknown").replaceAll("_", " "),
          capitalize: true,
        },
        {
          label: "Confidence",
          value: formatConfidence(evidence.confidence),
          capitalize: false,
        },
        {
          label: "Captured",
          value: evidence.timestamp
            ? new Date(evidence.timestamp).toLocaleString()
            : "Unavailable",
          capitalize: false,
        },
        {
          label: "Violation ID",
          value: evidence.violationid || evidence.violation_id || "Unavailable",
          capitalize: false,
        },
      ]
    : [];

  return (
    <div
      className="ex-modal-backdrop ex-modal-backdrop--evidence"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Violation evidence"
        className="ex-evidence-modal"
      >
        <div className="ex-evidence-modal__header">
          <div className="ex-evidence-modal__title-wrap">
            <div className="ex-evidence-modal__title">Violation Evidence</div>
            <div className="ex-evidence-modal__subtitle">
              {String(evidence?.detail || evidence?.type || "Monitoring violation").replaceAll(
                "_",
                " ",
              )}
              {evidence?.candidate_name ? ` • ${evidence.candidate_name}` : ""}
              {evidence?.timestamp ? ` • ${new Date(evidence.timestamp).toLocaleString()}` : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evidence modal"
            className="ex-evidence-modal__close-btn"
          >
            ×
          </button>
        </div>

        <div className="ex-evidence-modal__body">
          {loading ? (
            <div className="ex-evidence-modal__loading">
              <span className="ex-evidence-modal__spinner" aria-hidden="true" />
              Loading evidence...
            </div>
          ) : error ? (
            <div className="ex-evidence-modal__error">{error}</div>
          ) : imageSrc ? (
            <div className="ex-evidence-modal__content">
              <div className="ex-evidence-modal__frame">
                <img
                  src={imageSrc}
                  alt="Captured violation evidence"
                  className="ex-evidence-modal__image"
                />
              </div>

              <div className="ex-evidence-modal__meta-grid">
                {metaItems.map((item) => (
                  <div key={item.label} className="ex-evidence-modal__meta-card">
                    <div className="ex-evidence-modal__meta-label">{item.label}</div>
                    <div
                      className={`ex-evidence-modal__meta-value ${
                        item.capitalize ? "ex-evidence-modal__meta-value--capitalize" : ""
                      }`}
                    >
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>

              {evidence.message ? (
                <div className="ex-evidence-modal__message">{evidence.message}</div>
              ) : null}
            </div>
          ) : (
            <div className="ex-evidence-modal__empty">
              Evidence is unavailable for this violation.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
