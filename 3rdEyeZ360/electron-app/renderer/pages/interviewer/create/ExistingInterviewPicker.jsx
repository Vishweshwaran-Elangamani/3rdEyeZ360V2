import React, { useEffect, useRef, useState } from "react";
import { Field } from "../../../components/common/schedule/SchedulePickers";

export function ExistingInterviewPicker({
  theme,
  name,
  candidateId,
  existingInterviews,
  selectedExistingInterview,
  error,
  onNameChange,
  onSelectExisting,
  onClearExisting,
  onCreateNew,
}) {
  const [isOpen, setIsOpen] = useState(false);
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

  const query = name.trim().toLowerCase();
  const filtered = existingInterviews.filter((iv) => {
    if (!query || selectedExistingInterview?.interview_id === iv.interview_id) return true;
    return (
      iv.name.toLowerCase().includes(query) || iv.interview_id.toLowerCase().includes(query)
    );
  });

  return (
    <Field
      label="Interview Name *"
      error={error}
      theme={theme}
      hint={
        selectedExistingInterview
          ? `Using existing interview (${selectedExistingInterview.interview_id}). Details auto-filled — choose Single/Multi session and date/time below.`
          : "Click to select an existing interview (auto-fills details) or type a new interview name."
      }
    >
      <div ref={pickerRef} className="iv-create__iv-picker">
        <div className="iv-create__iv-input-row">
          <div className="iv-create__iv-input-wrap">
            <input
              value={name}
              onFocus={() => setIsOpen(true)}
              onClick={() => setIsOpen(true)}
              onChange={(event) => {
                onNameChange(event.target.value);
                setIsOpen(true);
              }}
              placeholder="Type new name or click to pick an existing interview..."
              className={`iv-create__input iv-create__iv-input ${
                selectedExistingInterview
                  ? "iv-create__iv-input--linked"
                  : isOpen
                    ? "iv-create__iv-input--open"
                    : error
                      ? "iv-create__iv-input--error"
                      : ""
              }`}
            />
            <button
              type="button"
              aria-label="Toggle existing interviews list"
              onClick={() => setIsOpen((open) => !open)}
              className="iv-create__iv-chevron-btn"
            >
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
          </div>

          {selectedExistingInterview ? (
            <button
              type="button"
              onClick={onClearExisting}
              title="Switch back to creating a new interview"
              className="iv-create__new-btn"
            >
              + New
            </button>
          ) : null}
        </div>

        {selectedExistingInterview ? (
          <div className="iv-create__linked-banner">
            <span>
              Existing Interview Linked · {selectedExistingInterview.interview_id} (
              {selectedExistingInterview.interview_mode === "NATIVE_LIVE"
                ? "Native Live"
                : `${(selectedExistingInterview.allowed_websites || []).length} website(s)`}
              )
            </span>
          </div>
        ) : null}

        {isOpen ? (
          <div
            role="listbox"
            aria-label="Create new or choose existing interview"
            className="iv-create__iv-dropdown"
          >
            <button
              type="button"
              onClick={() => {
                onCreateNew?.();
                setIsOpen(false);
              }}
              className={`iv-create__iv-new-opt ${
                !selectedExistingInterview ? "iv-create__iv-new-opt--active" : ""
              }`}
            >
              + Create new interview
              {name.trim() && !selectedExistingInterview ? `: "${name.trim()}"` : ""}
            </button>

            {existingInterviews.length > 0 ? (
              <div className="iv-create__iv-divider">
                Or reuse an existing interview ({existingInterviews.length})
              </div>
            ) : (
              <div className="iv-create__iv-empty">
                No existing interviews created yet. Type a name above to create your first
                interview.
              </div>
            )}

            {filtered.map((iv) => {
              const isSelected = selectedExistingInterview?.interview_id === iv.interview_id;
              const alreadyHasCandidate =
                candidateId && (iv.assigned_candidate_ids || []).includes(candidateId);

              return (
                <button
                  key={iv.interview_id}
                  type="button"
                  disabled={Boolean(alreadyHasCandidate)}
                  aria-disabled={Boolean(alreadyHasCandidate)}
                  title={
                    alreadyHasCandidate
                      ? "This candidate is already assigned to this interview"
                      : `Reuse ${iv.name}`
                  }
                  onClick={() => {
                    if (!alreadyHasCandidate) {
                      onSelectExisting(iv);
                      setIsOpen(false);
                    }
                  }}
                  className={`iv-create__iv-opt ${isSelected ? "iv-create__iv-opt--selected" : ""} ${
                    alreadyHasCandidate ? "iv-create__iv-opt--disabled" : ""
                  }`}
                >
                  <div className="iv-create__cand-meta">
                    <div className="iv-create__iv-opt-name">{iv.name}</div>
                    <div className="iv-create__iv-opt-sub">
                      {iv.interview_id} ·{" "}
                      {iv.interview_mode === "NATIVE_LIVE"
                        ? "Native Live"
                        : `${(iv.allowed_websites || []).length} website(s)`}{" "}
                      · {iv.candidate_count || 0} candidate(s)
                    </div>
                  </div>
                  <div className="iv-create__iv-opt-right">
                    {alreadyHasCandidate ? (
                      <span className="iv-create__assigned-tag">Already assigned</span>
                    ) : null}
                    {isSelected ? <span className="iv-create__check">✓</span> : null}
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </Field>
  );
}
