import React, { useEffect, useRef, useState } from "react";
import { Field } from "../../../components/common/schedule/SchedulePickers";

export function CandidateGroupPicker({
  theme,
  candidateId,
  candidateGroups,
  candidatesLoading,
  error,
  onSelectCandidate,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const pickerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutside = (event) => {
      if (!pickerRef.current?.contains(event.target)) setIsOpen(false);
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

  let selectedInfo = null;
  for (const grp of candidateGroups) {
    const found = grp.candidates.find((c) => c.id === candidateId);
    if (found) {
      selectedInfo = { ...found, groupName: grp.projectName };
      break;
    }
  }

  const query = search.trim().toLowerCase();
  const filteredGroups = candidateGroups
    .map((grp) => {
      const groupMatches = query && grp.projectName.toLowerCase().includes(query);
      const matchingCandidates = query
        ? groupMatches
          ? grp.candidates
          : grp.candidates.filter(
              (c) =>
                c.name.toLowerCase().includes(query) ||
                c.id.toLowerCase().includes(query) ||
                c.email.toLowerCase().includes(query),
            )
        : grp.candidates;
      return { ...grp, candidates: matchingCandidates };
    })
    .filter((grp) => grp.candidates.length > 0);

  return (
    <Field
      label="Choose Candidate *"
      error={error}
      theme={theme}
      hint="Each interview is created for one candidate only, grouped by their assigned project."
    >
      <div ref={pickerRef} className="iv-create__picker-wrap">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className={`iv-create__input iv-create__picker-trigger ${
            isOpen ? "iv-create__picker-trigger--open" : ""
          } ${error ? "iv-create__picker-trigger--error" : ""}`}
        >
          <span className="iv-create__picker-val">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`iv-create__picker-icon ${
                selectedInfo ? "iv-create__picker-icon--selected" : ""
              }`}
            >
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            {selectedInfo ? (
              <span className="iv-create__selected-cand">
                <strong className="iv-create__selected-name">{selectedInfo.name}</strong>
                <span className="iv-create__selected-id">({selectedInfo.id})</span>
                <span className="iv-create__selected-grp">· {selectedInfo.groupName}</span>
              </span>
            ) : (
              <span className="iv-create__placeholder">
                {candidatesLoading ? "Loading candidates by project..." : "Choose one candidate"}
              </span>
            )}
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
            className={`iv-create__chevron ${isOpen ? "iv-create__chevron--open" : ""}`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {isOpen ? (
          <div
            role="listbox"
            aria-label="Choose candidate grouped by project"
            className="iv-create__dropdown"
          >
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Filter by project, candidate name, or ID..."
              className="iv-create__input iv-create__dropdown-search"
            />

            <div className="iv-create__dropdown-scroll">
              {filteredGroups.length === 0 ? (
                <div className="iv-create__dropdown-empty">No temporary candidates found.</div>
              ) : (
                filteredGroups.map((grp) => (
                  <div key={grp.projectName}>
                    <div className="iv-create__group-head">
                      <span>{grp.projectName}</span>
                      <span>{grp.candidates.length}</span>
                    </div>

                    {grp.candidates.map((cand) => {
                      const isActive = String(candidateId) === String(cand.id);
                      return (
                        <button
                          key={cand.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onClick={() => {
                            onSelectCandidate(cand);
                            setIsOpen(false);
                          }}
                          className={`iv-create__cand-opt ${
                            isActive ? "iv-create__cand-opt--active" : ""
                          }`}
                        >
                          <div className="iv-create__cand-meta">
                            <div className="iv-create__cand-name">{cand.name}</div>
                            <div className="iv-create__cand-sub">
                              {cand.id}
                              {cand.email ? ` · ${cand.email}` : ""}
                            </div>
                          </div>
                          {isActive ? <span className="iv-create__check">✓</span> : null}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
      </div>
    </Field>
  );
}
