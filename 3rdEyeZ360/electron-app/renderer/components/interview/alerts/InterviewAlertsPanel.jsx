import React, { useState } from "react";
import { AlertViolationCard } from "./AlertViolationCard";
import { AlertModals } from "./AlertModals";
import "../../../styles/interview/InterviewAlertsPanel.css";

const pick = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const formatEventTitle = (value) =>
  String(value || "Monitoring event")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

export function InterviewAlertsPanel({
  monitor,
  activeSubTab = "violations",
  onSubTabChange,
  isWide = false,
}) {
  const [previewSrc, setPreviewSrc] = useState("");

  const {
    violations = [],
    warnings = [],
    vcount = 0,
    wcount = 0,
    threshold = 0,
    pendingReviewCount = 0,
    images = {},
    loadingImages = {},
    retryImage,
    busy = "",
    error = "",
    review,
    rejectModalViolation,
    setRejectModalViolation,
    rejectReason,
    setRejectReason,
  } = monitor || {};

  return (
    <div className="iv-alerts">
      <div className="iv-alerts__header">
        <div className="iv-alerts__tabs">
          <button
            type="button"
            onClick={() => onSubTabChange?.("violations")}
            className={`iv-alerts__tab ${
              activeSubTab === "violations" ? "iv-alerts__tab--violations-active" : ""
            }`}
          >
            <span>Violations</span>
            <span className="iv-alerts__tab-count">{violations.length}</span>
          </button>

          <button
            type="button"
            onClick={() => onSubTabChange?.("warnings")}
            className={`iv-alerts__tab ${
              activeSubTab === "warnings" ? "iv-alerts__tab--warnings-active" : ""
            }`}
          >
            <span>Warnings</span>
            <span className="iv-alerts__tab-count">{warnings.length}</span>
          </button>
        </div>

        <div className="iv-alerts__summary">
          <span>
            Active Violations:{" "}
            <b className="iv-alerts__summary-danger">
              {vcount}/{threshold || "—"}
            </b>
          </span>
          <span>
            Pending Review:{" "}
            <b
              className={
                pendingReviewCount > 0 ? "iv-alerts__summary-warning" : "iv-alerts__summary-primary"
              }
            >
              {pendingReviewCount}
            </b>
          </span>
          <span>
            Warnings: <b className="iv-alerts__summary-warning">{wcount}</b>
          </span>
        </div>
      </div>

      {error ? (
        <div className="iv-alerts__error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="iv-alerts__scroll">
        {activeSubTab === "violations" ? (
          violations.length === 0 ? (
            <div className="iv-alerts__empty">No violations recorded yet.</div>
          ) : (
            <div className={`iv-alerts__grid ${isWide ? "iv-alerts__grid--wide" : ""}`}>
              {violations.map((violation, index) => {
                const id = violation.violationid || violation.violation_id || index;
                return (
                  <AlertViolationCard
                    key={id}
                    violation={violation}
                    index={index}
                    imageSrc={images[id]}
                    isImageLoading={Boolean(loadingImages[id])}
                    isWide={isWide}
                    busy={busy}
                    onPreview={setPreviewSrc}
                    onRetryImage={retryImage}
                    onReview={review}
                  />
                );
              })}
            </div>
          )
        ) : warnings.length === 0 ? (
          <div className="iv-alerts__empty">No warnings recorded yet.</div>
        ) : (
          <div className="iv-alerts__warnings-list">
            {warnings.map((warning, index) => {
              const timestamp = pick(warning.createdat, warning.created_at, warning.timestamp);
              return (
                <div
                  key={warning.warningid || warning.warning_id || index}
                  className="iv-alerts__warning-item"
                >
                  <div className="iv-alerts__warning-head">
                    <b className="iv-alerts__warning-title">
                      {formatEventTitle(
                        pick(
                          warning.issue,
                          warning.detail,
                          warning.detectiontype,
                          warning.detection_type,
                        ),
                      )}
                    </b>
                    <span className="iv-alerts__warning-time">
                      {timestamp ? new Date(timestamp).toLocaleTimeString() : ""}
                    </span>
                  </div>
                  <div className="iv-alerts__warning-msg">
                    {pick(warning.message, warning.detail, "Warning detected")}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AlertModals
        previewSrc={previewSrc}
        onClosePreview={() => setPreviewSrc("")}
        rejectModalViolation={rejectModalViolation}
        rejectReason={rejectReason}
        onRejectReasonChange={setRejectReason}
        onCloseReject={() => setRejectModalViolation(null)}
        onConfirmReject={() => review(rejectModalViolation, "REJECTED", rejectReason)}
        busy={busy}
      />
    </div>
  );
}
