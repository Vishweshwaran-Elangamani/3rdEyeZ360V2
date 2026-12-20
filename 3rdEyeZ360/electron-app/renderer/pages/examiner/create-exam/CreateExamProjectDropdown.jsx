import React, { useEffect, useRef, useState } from "react";
import { ALL_PROJECTS_ID } from "./createExamValidation";

export function CreateExamProjectDropdown({ value, projects, hasError, onSelect }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutside = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  const selectedLabel =
    value === ALL_PROJECTS_ID
      ? "All Projects"
      : projects.find((project) => String(project.project_id) === String(value))?.project_name ||
        "Select Project";

  const isAllSelected = value === ALL_PROJECTS_ID;

  return (
    <div ref={dropdownRef} className="ex-create__project-wrap">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={`ex-create__input ex-create__project-trigger ${
          isOpen ? "ex-create__project-trigger--open" : ""
        } ${hasError ? "ex-create__project-trigger--error" : ""}`}
      >
        <span
          className={`ex-create__project-value ${
            value ? "ex-create__project-value--selected" : ""
          }`}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`ex-create__project-icon ${value ? "ex-create__project-icon--selected" : ""}`}
          >
            <path d="M3 7h6l2 2h10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2" />
          </svg>
          <span className="ex-create__ellipsis">{selectedLabel}</span>
        </span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`ex-create__chevron ${isOpen ? "ex-create__chevron--open" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen ? (
        <div role="listbox" aria-label="Select assessment project" className="ex-create__project-menu">
          <button
            type="button"
            role="option"
            aria-selected={isAllSelected}
            onClick={() => {
              onSelect(ALL_PROJECTS_ID);
              setIsOpen(false);
            }}
            className={`ex-create__project-all-opt ${
              isAllSelected ? "ex-create__project-opt--active" : ""
            }`}
          >
            <span>
              <span className="ex-create__project-all-title">All Projects</span>
              <span className="ex-create__project-all-sub">
                Candidates from any project can be assigned
              </span>
            </span>
            {isAllSelected ? <span className="ex-create__project-check">✓</span> : null}
          </button>

          <div className="ex-create__project-divider" />

          {projects.map((project) => {
            const active = String(project.project_id) === String(value);
            return (
              <button
                key={project.project_id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onSelect(project.project_id);
                  setIsOpen(false);
                }}
                className={`ex-create__project-opt ${
                  active ? "ex-create__project-opt--active" : ""
                }`}
              >
                <span className="ex-create__ellipsis">{project.project_name}</span>
                {active ? <span className="ex-create__project-check">✓</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
