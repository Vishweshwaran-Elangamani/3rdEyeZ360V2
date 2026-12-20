import React, { useEffect, useRef, useState } from "react";

export function ExaminerProjectFilter({ projectFilter, projectOptions, onSelectProject }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutside = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setIsOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const selectedLabel =
    projectOptions.find((item) => String(item.project_id) === String(projectFilter))
      ?.project_name || "Common Assessments";

  return (
    <div ref={dropdownRef} className="ex-dash__project-dropdown">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={`ex-dash__project-trigger ${isOpen ? "ex-dash__project-trigger--open" : ""}`}
      >
        <span className="ex-dash__project-trigger-label">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ex-dash__project-folder-icon"
          >
            <path d="M3 7h6l2 2h10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2" />
          </svg>
          <span className="ex-dash__project-trigger-text">{selectedLabel}</span>
        </span>
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`ex-dash__project-chevron ${isOpen ? "ex-dash__project-chevron--open" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen ? (
        <div role="listbox" aria-label="Filter exams by project" className="ex-dash__project-menu">
          {projectOptions.map((project) => {
            const value = String(project.project_id);
            const active = String(projectFilter) === value;
            return (
              <button
                key={value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onSelectProject(value);
                  setIsOpen(false);
                }}
                className={`ex-dash__project-option ${
                  active ? "ex-dash__project-option--active" : ""
                }`}
              >
                <span className="ex-dash__project-option-name">{project.project_name}</span>
                {active ? <span className="ex-dash__project-option-check">✓</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
