import React, { useEffect, useRef, useState } from "react";
import "../../../styles/temporary-candidate/TempDashboardUI.css";

const DOB_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DOB_WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function parseYmd(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatYmd(year, month, day) {
  const pad2 = (n) => String(n).padStart(2, "0");
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

export function ThemedDobPicker({ value, onChange, maxDate, hasError }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("days");
  const rootRef = useRef(null);

  const parsed = parseYmd(value);
  const maxD = parseYmd(maxDate) || new Date();

  const [viewYear, setViewYear] = useState(() =>
    parsed ? parsed.getFullYear() : Math.min(2002, maxD.getFullYear() - 18),
  );
  const [viewMonth, setViewMonth] = useState(() => (parsed ? parsed.getMonth() : 0));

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

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setMode("days");
        if (parsed) {
          setViewYear(parsed.getFullYear());
          setViewMonth(parsed.getMonth());
        }
      }
      return next;
    });
  };

  const display = parsed
    ? parsed.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })
    : "";

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  const maxYear = maxD.getFullYear();
  const years = [];
  for (let y = maxYear; y >= 1950; y -= 1) years.push(y);

  const isDisabledDay = (day) => {
    const dt = new Date(viewYear, viewMonth, day);
    dt.setHours(0, 0, 0, 0);
    const limit = new Date(maxD);
    limit.setHours(0, 0, 0, 0);
    return dt >= limit;
  };

  return (
    <div ref={rootRef} className="tc-picker">
      <button
        type="button"
        onClick={handleToggle}
        className={`tc-picker__trigger ${open ? "tc-picker__trigger--open" : ""} ${
          hasError ? "tc-picker__trigger--error" : value ? "tc-picker__trigger--filled" : ""
        }`}
      >
        <span>{display || "Select date of birth"}</span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`tc-picker__cal-icon ${open ? "tc-picker__cal-icon--open" : ""}`}
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {open ? (
        <div className="tc-dob__popover">
          <div className="tc-dob__head">
            <button
              type="button"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewMonth(11);
                  setViewYear((y) => Math.max(1950, y - 1));
                } else {
                  setViewMonth((m) => m - 1);
                }
              }}
              className="tc-dob__nav-btn"
            >
              ‹
            </button>

            <div className="tc-dob__mode-group">
              <button
                type="button"
                onClick={() => setMode((m) => (m === "months" ? "days" : "months"))}
                className={`tc-dob__mode-btn ${mode === "months" ? "tc-dob__mode-btn--active" : ""}`}
              >
                {DOB_MONTHS[viewMonth].slice(0, 3)}
              </button>
              <button
                type="button"
                onClick={() => setMode((m) => (m === "years" ? "days" : "years"))}
                className={`tc-dob__mode-btn ${mode === "years" ? "tc-dob__mode-btn--active" : ""}`}
              >
                {viewYear} ▾
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewMonth(0);
                  setViewYear((y) => Math.min(maxYear, y + 1));
                } else {
                  setViewMonth((m) => m + 1);
                }
              }}
              className="tc-dob__nav-btn"
            >
              ›
            </button>
          </div>

          {mode === "years" ? (
            <div className="tc-dob__years-grid">
              {years.map((year) => {
                const isActive = year === viewYear;
                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => {
                      setViewYear(year);
                      setMode("days");
                    }}
                    className={`tc-dob__year-btn ${isActive ? "tc-dob__year-btn--active" : ""}`}
                  >
                    {year}
                  </button>
                );
              })}
            </div>
          ) : mode === "months" ? (
            <div className="tc-dob__months-grid">
              {DOB_MONTHS.map((monthName, idx) => {
                const isActive = idx === viewMonth;
                return (
                  <button
                    key={monthName}
                    type="button"
                    onClick={() => {
                      setViewMonth(idx);
                      setMode("days");
                    }}
                    className={`tc-dob__month-btn ${isActive ? "tc-dob__month-btn--active" : ""}`}
                  >
                    {monthName.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="tc-dob__weekdays">
                {DOB_WEEKDAYS.map((weekday, idx) => (
                  <div key={idx} className="tc-dob__weekday">
                    {weekday}
                  </div>
                ))}
              </div>
              <div className="tc-dob__days-grid">
                {cells.map((day, idx) => {
                  if (!day) return <div key={`e-${idx}`} className="tc-dob__empty-day" />;
                  const disabled = isDisabledDay(day);
                  const ymdVal = formatYmd(viewYear, viewMonth, day);
                  const isSelected = value === ymdVal;
                  return (
                    <button
                      key={ymdVal}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        onChange(ymdVal);
                        setOpen(false);
                      }}
                      className={`tc-dob__day-btn ${isSelected ? "tc-dob__day-btn--selected" : ""}`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
