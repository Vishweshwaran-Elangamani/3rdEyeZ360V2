import React, { useEffect, useRef, useState } from "react";
import "../../../styles/temporary-candidate/TempDashboardUI.css";

export function ThemedSessionSelect({ value, onChange, sessions }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    const onEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  const list = Array.isArray(sessions) ? sessions : [];
  const selectedItem = list.find((s) => String(s.session_id) === String(value));

  return (
    <div ref={rootRef} className="tc-picker">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`tc-picker__trigger tc-select__trigger ${
          open ? "tc-picker__trigger--open" : ""
        } ${selectedItem ? "tc-picker__trigger--filled" : ""}`}
      >
        <span className="tc-select__label">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            className={`tc-select__clock-icon ${
              selectedItem ? "tc-select__clock-icon--active" : ""
            }`}
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          {selectedItem
            ? `${new Date(selectedItem.start_at).toLocaleString()} (Available)`
            : "Select a session"}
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
          className={`tc-select__chevron ${open ? "tc-select__chevron--open" : ""}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open ? (
        <div role="listbox" className="tc-select__menu">
          {list.length === 0 ? (
            <div className="tc-select__empty">No available sessions found.</div>
          ) : (
            list.map((item) => {
              const isActive = String(item.session_id) === String(value);
              return (
                <button
                  key={item.session_id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onChange(item.session_id);
                    setOpen(false);
                  }}
                  className={`tc-select__option ${isActive ? "tc-select__option--active" : ""}`}
                >
                  <span>{new Date(item.start_at).toLocaleString()}</span>
                  <span className="tc-select__option-right">
                    <span className="tc-select__avail-pill">Available</span>
                    {isActive ? <span className="tc-select__check">✓</span> : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
}
