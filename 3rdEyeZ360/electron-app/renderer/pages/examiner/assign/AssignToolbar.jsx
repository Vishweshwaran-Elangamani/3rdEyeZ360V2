import React from "react";

const SORT_OPTIONS = [
  { value: "ASC", label: "A to Z", icon: "↑" },
  { value: "DESC", label: "Z to A", icon: "↓" },
];

export function AssignToolbar({
  search,
  onSearchChange,
  nameSortOrder,
  onSortChange,
  selectionMode,
  allDynamicVisibleSelected,
  dynamicVisibleCount,
  availableSlots,
  selectedCandidateCount,
  selectedRemovalCount,
  selectedActionCount,
  isBusy,
  bulkAssigning,
  onToggleSelectAll,
  onOpenBulkConfirm,
}) {
  const isRemoveMode = selectionMode === "REMOVE";
  const isSelectAllDisabled =
    dynamicVisibleCount === 0 || isBusy || (!isRemoveMode && availableSlots === 0);

  return (
    <div className="ex-assign__sticky-top">
      <div className="ex-assign__controls-row">
        <div className="ex-assign__search-wrap">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ex-assign__search-icon"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search candidates by name or email..."
            className="ex-assign__search-input"
          />
        </div>

        <div role="group" aria-label="Sort candidates by name" className="ex-assign__sort-group">
          {SORT_OPTIONS.map((option) => {
            const active = nameSortOrder === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                title={`Sort names ${option.label}`}
                onClick={() => onSortChange(option.value)}
                className={`ex-assign__sort-btn ${active ? "ex-assign__sort-btn--active" : ""}`}
              >
                <span aria-hidden="true" className="ex-assign__sort-icon">
                  {option.icon}
                </span>
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className={`ex-assign__bulk-bar ${isRemoveMode ? "ex-assign__bulk-bar--remove" : ""}`}
      >
        <label
          className={`ex-assign__select-all ${
            dynamicVisibleCount === 0 ? "ex-assign__select-all--disabled" : ""
          }`}
        >
          <input
            type="checkbox"
            className={`ex-assign__checkbox ${isRemoveMode ? "ex-assign__checkbox--remove" : ""}`}
            checked={allDynamicVisibleSelected}
            disabled={isSelectAllDisabled}
            onChange={onToggleSelectAll}
          />
          {isRemoveMode ? "Select assigned on this page" : "Select unassigned on this page"}
        </label>

        <span className="ex-assign__selection-meta">
          {isRemoveMode
            ? `${selectedRemovalCount} selected for removal`
            : `${selectedCandidateCount} selected · ${availableSlots} slot(s) available`}
        </span>

        <button
          type="button"
          onClick={onOpenBulkConfirm}
          disabled={isBusy || selectedActionCount === 0}
          className={`ex-assign__bulk-btn ${
            isRemoveMode ? "ex-assign__bulk-btn--remove" : "ex-assign__bulk-btn--assign"
          }`}
        >
          {isRemoveMode
            ? `Remove Selected (${selectedRemovalCount})`
            : bulkAssigning
              ? `Assigning ${selectedCandidateCount}...`
              : `Assign Selected (${selectedCandidateCount})`}
        </button>
      </div>
    </div>
  );
}
