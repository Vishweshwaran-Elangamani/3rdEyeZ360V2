import React from "react";
import { GhostButton, GradientButton } from "../ui";
import "../../../styles/admin/AdminBulkUploadModal.css";

const BULK_HEADERS = ["Row", "Name", "Email", "Role", "Status"];

export default function AdminBulkUploadModal({
  showBulkUpload,
  setShowBulkUpload,
  bulkFile,
  bulkRows,
  bulkSummary,
  bulkValidating,
  bulkCreating,
  bulkProgress,
  bulkProgressStage,
  bulkError,
  validateBulkFile,
  createBulkUsers,
}) {
  if (!showBulkUpload) return null;

  const isDone = bulkProgress === 100;
  const summaryChips = bulkSummary
    ? [
        { label: "Total", value: bulkSummary.total, tone: "info" },
        {
          label: bulkSummary.complete ? "Created" : "Valid",
          value: bulkSummary.complete ? bulkSummary.created : bulkSummary.valid,
          tone: "success",
        },
        {
          label: bulkSummary.complete ? "Failed" : "Invalid",
          value: bulkSummary.complete ? bulkSummary.failed : bulkSummary.invalid,
          tone: "danger",
        },
      ]
    : [];

  return (
    <div
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !bulkCreating && !bulkValidating) {
          setShowBulkUpload(false);
        }
      }}
      className="adm-bulk-modal__backdrop"
    >
      <div className="adm-bulk-modal">
        <div className="adm-bulk-modal__header">
          <h3 className="adm-bulk-modal__title">Bulk Upload Users</h3>
          <div className="adm-bulk-modal__sub">
            Upload CSV or XLSX with first_name, last_name, email and role. Each created user
            receives the existing password setup email.
          </div>
        </div>

        <div className="adm-bulk-modal__body">
          {bulkError ? (
            <div className="adm-bulk-modal__error" role="alert">
              {bulkError}
            </div>
          ) : null}

          <label
            className={`adm-bulk-modal__dropzone ${
              bulkValidating ? "adm-bulk-modal__dropzone--busy" : ""
            }`}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <strong>
              {bulkValidating ? "Validating file..." : bulkFile?.name || "Choose CSV or Excel file"}
            </strong>
            <span className="adm-bulk-modal__dropzone-hint">
              Required columns: first_name, last_name, email, role
            </span>
            <input
              type="file"
              accept=".csv,.xlsx"
              disabled={bulkValidating || bulkCreating}
              onChange={(event) => void validateBulkFile(event.target.files?.[0])}
              className="adm-bulk-modal__file-input"
            />
          </label>

          {summaryChips.length > 0 ? (
            <div className="adm-bulk-modal__summary">
              {summaryChips.map((chip) => (
                <div
                  key={chip.label}
                  className={`adm-bulk-modal__chip adm-bulk-modal__chip--${chip.tone}`}
                >
                  {chip.label}: {chip.value}
                </div>
              ))}
            </div>
          ) : null}

          {bulkCreating || bulkProgress > 0 ? (
            <div
              aria-live="polite"
              aria-busy={bulkCreating}
              className={`adm-bulk-modal__progress-card ${
                isDone ? "adm-bulk-modal__progress-card--done" : ""
              } ${bulkCreating ? "adm-bulk-modal__progress-card--creating" : ""}`}
            >
              <div className="adm-bulk-modal__progress-head">
                <div className="adm-bulk-modal__progress-left">
                  {bulkCreating ? (
                    <span className="adm-bulk-modal__progress-spinner" aria-hidden="true" />
                  ) : (
                    <span className="adm-bulk-modal__progress-check">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                  )}
                  <div className="adm-bulk-modal__progress-copy">
                    <div className="adm-bulk-modal__progress-stage">
                      {bulkProgressStage || "Processing bulk upload..."}
                    </div>
                    <div className="adm-bulk-modal__progress-hint">
                      Keep this window open until the process is complete.
                    </div>
                  </div>
                </div>
                <strong
                  className={`adm-bulk-modal__progress-pct ${
                    isDone ? "adm-bulk-modal__progress-pct--done" : ""
                  }`}
                >
                  {bulkProgress}%
                </strong>
              </div>

              <div
                role="progressbar"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={bulkProgress}
                className="adm-bulk-modal__progress-track"
              >
                <div
                  className={`adm-bulk-modal__progress-fill ${
                    isDone ? "adm-bulk-modal__progress-fill--done" : ""
                  }`}
                  style={{ "--bulk-progress": `${bulkProgress}%` }}
                >
                  {bulkCreating ? <span className="adm-bulk-modal__shimmer" /> : null}
                </div>
              </div>
            </div>
          ) : null}

          {bulkRows.length > 0 ? (
            <div className="adm-bulk-modal__table-box">
              <div className="adm-bulk-modal__table-scroll">
                <table className="adm-bulk-modal__table">
                  <thead className="adm-bulk-modal__thead">
                    <tr className="adm-bulk-modal__head-row">
                      {BULK_HEADERS.map((heading) => (
                        <th key={heading} className="adm-bulk-modal__th">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bulkRows.map((row) => {
                      const isRowValid = row.valid && row.status !== "failed";
                      return (
                        <tr key={`${row.row}-${row.email}`} className="adm-bulk-modal__row">
                          <td className="adm-bulk-modal__td-muted">{row.row}</td>
                          <td className="adm-bulk-modal__td-primary">{row.name || "—"}</td>
                          <td className="adm-bulk-modal__td-secondary">{row.email || "—"}</td>
                          <td className="adm-bulk-modal__td-secondary">{row.role || "—"}</td>
                          <td
                            className={`adm-bulk-modal__td-status ${
                              isRowValid
                                ? "adm-bulk-modal__td-status--ok"
                                : "adm-bulk-modal__td-status--err"
                            }`}
                          >
                            {row.status === "created"
                              ? "Created"
                              : row.valid
                                ? "Valid"
                                : row.message || row.errors?.join("; ") || "Invalid"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>

        <div className="adm-bulk-modal__footer">
          <GhostButton
            disabled={bulkCreating || bulkValidating}
            onClick={() => setShowBulkUpload(false)}
          >
            Close
          </GhostButton>
          {!bulkSummary?.complete ? (
            <GradientButton
              disabled={bulkCreating || bulkValidating || !bulkSummary?.valid}
              onClick={createBulkUsers}
            >
              {bulkCreating ? "Creating users..." : `Create ${bulkSummary?.valid || 0} Valid Users`}
            </GradientButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}
