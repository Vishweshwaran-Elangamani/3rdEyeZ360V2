import React from "react";

export function AssignModals({
  examName,
  assignedCount,
  availableSlots,
  selectedCandidateCount,
  selectedRemovalCount,
  bulkAssigning,
  bulkRemoving,
  savingCandidateId,
  showBulkAssignConfirm,
  onCloseBulkAssign,
  onConfirmBulkAssign,
  showBulkRemoveConfirm,
  onCloseBulkRemove,
  onConfirmBulkRemove,
  candidateToRemove,
  onCloseSingleRemove,
  onConfirmSingleRemove,
  modalMessage,
  modalType,
  onCloseResultModal,
}) {
  const isSuccess = modalType === "success";

  return (
    <>
      {showBulkAssignConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-assign-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !bulkAssigning) onCloseBulkAssign();
          }}
          className="ex-assign__modal-backdrop"
        >
          <div className="ex-assign__modal-card ex-assign__modal-card--accent">
            <div className="ex-assign__modal-body">
              <div className="ex-assign__modal-icon ex-assign__modal-icon--accent">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" />
                  <line x1="22" y1="11" x2="16" y2="11" />
                </svg>
              </div>
              <h3 id="bulk-assign-title" className="ex-assign__modal-title">
                Assign {selectedCandidateCount} candidate(s)?
              </h3>
              <p className="ex-assign__modal-desc">
                The selected candidates will receive access to{" "}
                <strong className="ex-assign__modal-strong">{examName}</strong>. Assignment
                notification emails will also be sent.
              </p>
              <div className="ex-assign__modal-summary">
                {assignedCount} currently assigned · {selectedCandidateCount} selected ·{" "}
                {availableSlots} slot(s) available
              </div>
            </div>
            <div className="ex-assign__modal-footer">
              <button
                type="button"
                disabled={bulkAssigning}
                onClick={onCloseBulkAssign}
                className="ex-assign__modal-cancel"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkAssigning}
                onClick={onConfirmBulkAssign}
                className="ex-assign__modal-confirm ex-assign__modal-confirm--assign"
              >
                {bulkAssigning ? "Assigning..." : "Assign Candidates"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showBulkRemoveConfirm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-remove-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !bulkRemoving) onCloseBulkRemove();
          }}
          className="ex-assign__modal-backdrop"
        >
          <div className="ex-assign__modal-card ex-assign__modal-card--danger">
            <div className="ex-assign__modal-body">
              <div className="ex-assign__modal-icon ex-assign__modal-icon--danger">!</div>
              <h3 id="bulk-remove-title" className="ex-assign__modal-title">
                Remove {selectedRemovalCount} assigned candidate(s)?
              </h3>
              <p className="ex-assign__modal-desc">
                The selected candidates will lose access to{" "}
                <strong className="ex-assign__modal-strong">{examName}</strong>. This action removes
                their assignment records.
              </p>
            </div>
            <div className="ex-assign__modal-footer">
              <button
                type="button"
                disabled={bulkRemoving}
                onClick={onCloseBulkRemove}
                className="ex-assign__modal-cancel"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkRemoving}
                onClick={onConfirmBulkRemove}
                className="ex-assign__modal-confirm ex-assign__modal-confirm--remove"
              >
                {bulkRemoving ? "Removing..." : "Remove Candidates"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {candidateToRemove ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-candidate-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !savingCandidateId) onCloseSingleRemove();
          }}
          className="ex-assign__modal-backdrop"
        >
          <div className="ex-assign__modal-card ex-assign__modal-card--single">
            <div className="ex-assign__modal-body ex-assign__modal-body--compact">
              <div className="ex-assign__modal-icon ex-assign__modal-icon--danger">!</div>
              <h3 id="remove-candidate-title" className="ex-assign__modal-title">
                Remove assigned candidate?
              </h3>
              <p className="ex-assign__modal-desc">
                <strong className="ex-assign__modal-strong">
                  {candidateToRemove.name || candidateToRemove.email || "This candidate"}
                </strong>{" "}
                will be removed from <strong className="ex-assign__modal-strong">{examName}</strong>.
              </p>
            </div>
            <div className="ex-assign__modal-footer">
              <button
                type="button"
                disabled={Boolean(savingCandidateId)}
                onClick={onCloseSingleRemove}
                className="ex-assign__modal-cancel"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(savingCandidateId)}
                onClick={onConfirmSingleRemove}
                className="ex-assign__modal-confirm ex-assign__modal-confirm--single-remove"
              >
                {savingCandidateId ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {modalMessage ? (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onCloseResultModal();
          }}
          className="ex-assign__modal-backdrop ex-assign__modal-backdrop--result"
        >
          <div
            className={`ex-assign__result-card ${
              isSuccess ? "ex-assign__result-card--success" : "ex-assign__result-card--error"
            }`}
          >
            <div
              className={`ex-assign__result-icon ${
                isSuccess ? "ex-assign__result-icon--success" : "ex-assign__result-icon--error"
              }`}
            >
              {isSuccess ? "✓" : "!"}
            </div>
            <div className="ex-assign__result-title">
              {isSuccess ? "Success" : "Unable to continue"}
            </div>
            <div className="ex-assign__result-message">{modalMessage}</div>
            <div className="ex-assign__result-actions">
              <button
                type="button"
                onClick={onCloseResultModal}
                className={`ex-assign__result-ok ${
                  isSuccess ? "ex-assign__result-ok--success" : "ex-assign__result-ok--error"
                }`}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
