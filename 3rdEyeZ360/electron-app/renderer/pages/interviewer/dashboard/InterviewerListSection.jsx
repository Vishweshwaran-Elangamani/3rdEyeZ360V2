import React, { useEffect, useRef, useState } from "react";
import { GradientButton, InterviewCard } from "../ui";

const STATUS_CHIPS = [
  { key: "all", label: "All", tone: "accent" },
  { key: "ready", label: "Ready", tone: "success" },
  { key: "pending", label: "Pending Setup", tone: "warning" },
  { key: "native", label: "Native Live", tone: "secondary" },
];

export function InterviewerListSection({
  items,
  filteredItems,
  loading,
  counts,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  projectFilter,
  onProjectFilterChange,
  availableProjects,
  onOpenInterview,
  onOpenReport,
  onCreateInterview,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!dropdownOpen) return undefined;
    const onOutside = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setDropdownOpen(false);
    };
    const onEscape = (event) => {
      if (event.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [dropdownOpen]);

  const projectOptions = [
    { project_id: "ALL", project_name: "All Projects" },
    ...availableProjects,
  ];
  const selectedProjectLabel =
    projectFilter === "ALL"
      ? "All Projects"
      : availableProjects.find((p) => p.project_id === projectFilter)?.project_name ||
        "All Projects";
  const hasFilters = Boolean(search) || statusFilter !== "all" || projectFilter !== "ALL";

  return (
    <>
      <div className="iv-dash__list-header">
        <div>
          <div className="iv-dash__list-title-row">
            <h3 className="iv-dash__list-title">Your Interviews</h3>

            <div ref={dropdownRef} className="iv-dash__project-dropdown">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={dropdownOpen}
                onClick={() => setDropdownOpen((open) => !open)}
                className={`iv-dash__project-trigger ${
                  dropdownOpen ? "iv-dash__project-trigger--open" : ""
                }`}
              >
                <span className="iv-dash__project-label">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="iv-dash__project-icon">
                    <path d="M3 7h6l2 2h10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2" />
                  </svg>
                  <span className="iv-dash__project-text">{selectedProjectLabel}</span>
                </span>
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  className={`iv-dash__chevron ${dropdownOpen ? "iv-dash__chevron--open" : ""}`}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {dropdownOpen ? (
                <div role="listbox" className="iv-dash__project-menu">
                  {projectOptions.map((project) => {
                    const isActive = String(projectFilter) === String(project.project_id);
                    return (
                      <button
                        key={project.project_id}
                        type="button"
                        onClick={() => {
                          onProjectFilterChange(project.project_id);
                          setDropdownOpen(false);
                        }}
                        className={`iv-dash__project-opt ${
                          isActive ? "iv-dash__project-opt--active" : ""
                        }`}
                      >
                        <span className="iv-dash__ellipsis">{project.project_name}</span>
                        {isActive ? <span>✓</span> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <span className="iv-dash__count-pill">
              {filteredItems.length}
              {filteredItems.length !== items.length ? ` of ${items.length}` : ""}
            </span>
          </div>
          <p className="iv-dash__list-sub">
            Select an interview to inspect candidates and launch live monitoring.
          </p>
        </div>
      </div>

      <div className="iv-dash__filter-bar">
        <div className="iv-dash__search-wrap">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="iv-dash__search-icon">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search interviews by name, project, or mode..."
            className="iv-dash__search-input"
          />
        </div>

        <div className="iv-dash__chips">
          {STATUS_CHIPS.map((chip) => {
            const isActive = statusFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => onStatusFilterChange(chip.key)}
                className={`iv-dash__chip iv-dash__chip--${chip.tone} ${
                  isActive ? "iv-dash__chip--active" : ""
                }`}
              >
                {chip.label}
                <span className="iv-dash__chip-count">{counts[chip.key] ?? 0}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="iv-dash__loading">
          <span className="iv-dash__spinner" />
          Loading interviews...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="iv-dash__empty">
          <div className="iv-dash__empty-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <div className="iv-dash__empty-title">
            {hasFilters ? "No matching interviews" : "No interviews yet"}
          </div>
          <div>
            {hasFilters
              ? "Try adjusting your search or filter criteria."
              : "Create your first interview to schedule and monitor candidates."}
          </div>
          {!hasFilters ? (
            <div className="iv-dash__empty-action">
              <GradientButton onClick={onCreateInterview} className="iv-dash__empty-cta">
                Create your first interview
              </GradientButton>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="iv-dash__card-grid">
          {filteredItems.map((item, idx) => (
            <InterviewCard
              key={item.interview_id}
              item={item}
              index={idx}
              onOpen={onOpenInterview}
              onReport={onOpenReport}
            />
          ))}
        </div>
      )}
    </>
  );
}
