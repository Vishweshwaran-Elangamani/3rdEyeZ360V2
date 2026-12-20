import React from "react";
import { MAX_CANDIDATES_PER_EXAM } from "./useAssignCandidates";

export function AssignCandidateRow({
  candidate,
  index,
  isAssigned,
  isSelected,
  isSaving,
  isAnySaving,
  isSelectionDisabled,
  assignmentLimitReached,
  onToggleSelection,
  onAction,
}) {
  const actionDisabled = isAnySaving || (!isAssigned && assignmentLimitReached);

  return (
    <div
      className={`ex-assign__row ${isAssigned ? "ex-assign__row--assigned" : ""}`}
      style={{ "--row-delay": `${index * 0.03}s` }}
    >
      <input
        type="checkbox"
        className={`ex-assign__checkbox ex-assign__row-checkbox ${
          isAssigned ? "ex-assign__checkbox--remove" : ""
        }`}
        checked={isSelected}
        disabled={isSelectionDisabled}
        onChange={onToggleSelection}
        title={isAssigned ? "Select for removal" : "Select for assignment"}
      />

      <div
        className={`ex-assign__avatar ${
          isAssigned ? "ex-assign__avatar--assigned" : "ex-assign__avatar--unassigned"
        }`}
      >
        {isAssigned ? (
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        ) : (
          (candidate.name || "?").charAt(0).toUpperCase()
        )}
      </div>

      <div className="ex-assign__candidate-info">
        <div className="ex-assign__candidate-name">{candidate.name || "Unnamed candidate"}</div>
        <div className="ex-assign__candidate-email">{candidate.email || "No email"}</div>
      </div>

      <button
        type="button"
        onClick={onAction}
        disabled={actionDisabled}
        title={
          !isAssigned && assignmentLimitReached
            ? `Maximum ${MAX_CANDIDATES_PER_EXAM} candidates already assigned`
            : undefined
        }
        className={`ex-assign__row-action ${
          isAssigned ? "ex-assign__row-action--remove" : "ex-assign__row-action--assign"
        } ${isAnySaving ? "ex-assign__row-action--saving" : ""} ${
          isAnySaving && !isSaving ? "ex-assign__row-action--dimmed" : ""
        }`}
      >
        {isSaving
          ? isAssigned
            ? "Removing..."
            : "Assigning..."
          : isAssigned
            ? "Remove"
            : assignmentLimitReached
              ? "Limit reached"
              : "Assign"}
      </button>
    </div>
  );
}
