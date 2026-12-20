import React from "react";
import "../../../styles/candidate/CandidateDashboardUI.css";

const FILTER_CHIPS = [
  { key: "all", label: "All", tone: "accent" },
  { key: "ready", label: "Ready", tone: "accent" },
  { key: "approved", label: "Approved", tone: "success" },
  { key: "awaiting-review", label: "Awaiting Review", tone: "warning" },
  { key: "reentry-required", label: "Re-entry Required", tone: "info" },
  { key: "terminated", label: "Terminated", tone: "danger" },
];

export function SearchAndFilter({ query, onQuery, filter, onFilter, counts }) {
  return (
    <div className="cd-filter">
      <div className="cd-filter__search-wrap">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="cd-filter__search-icon"
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Search by name, description, or date"
          className="cd-filter__search-input"
        />
        {query ? (
          <button
            type="button"
            onClick={() => onQuery("")}
            aria-label="Clear search"
            className="cd-filter__clear-btn"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        ) : null}
      </div>

      <div className="cd-filter__chips">
        {FILTER_CHIPS.map((chip) => {
          const isActive = filter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => onFilter(chip.key)}
              className={`cd-filter__chip cd-filter__chip--${chip.tone} ${
                isActive ? "cd-filter__chip--active" : ""
              }`}
            >
              {chip.label}
              <span className="cd-filter__chip-count">{counts[chip.key] ?? 0}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
