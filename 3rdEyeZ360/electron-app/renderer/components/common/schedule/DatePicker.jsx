import React, { useEffect, useRef, useState } from "react";
import { formatDateDisplay, parseYmd, ymd } from "./scheduleUtils";
import "../../../styles/common/SchedulePickers.css";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = [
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

export function DatePicker({ value, onChange, minDate }) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const rootRef = useRef(null);

  const selected = parseYmd(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minD = minDate ? parseYmd(minDate) : null;
  if (minD) minD.setHours(0, 0, 0, 0);

  const [viewMonth, setViewMonth] = useState(() => {
    const base = selected || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDay; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(year, month, d));

  const gotoMonth = (delta) => setViewMonth(new Date(year, month + delta, 1));

  const isDisabled = (d) => {
    if (!d) return true;
    const dd = new Date(d);
    dd.setHours(0, 0, 0, 0);
    return Boolean(minD && dd < minD);
  };
  const isSelected = (d) => Boolean(d && selected && ymd(d) === ymd(selected));
  const isToday = (d) => Boolean(d && ymd(d) === ymd(today));

  const display = value ? formatDateDisplay(value) : "";

  const togglePicker = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const base = selected || new Date();
    setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    const rect = rootRef.current?.getBoundingClientRect();
    const roomBelow = rect ? window.innerHeight - rect.bottom : window.innerHeight;
    const roomAbove = rect ? rect.top : 0;
    setOpenUpward(roomBelow < 390 && roomAbove > roomBelow);
    setOpen(true);
  };

  return (
    <div ref={rootRef} className="spick-picker">
      <button
        type="button"
        onClick={togglePicker}
        className={`spick-picker__trigger ${open ? "spick-picker__trigger--open" : ""} ${
          display ? "spick-picker__trigger--filled" : ""
        }`.trim()}
      >
        <span className={`spick-cal__display ${display ? "spick-cal__display--filled" : ""}`}>
          {display || "Select date"}
        </span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`spick-picker__icon ${open ? "spick-picker__icon--open" : ""}`}
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {open ? (
        <div className={`spick-cal__popover ${openUpward ? "spick-popover--upward" : ""}`}>
          <div className="spick-cal__head">
            <button type="button" onClick={() => gotoMonth(-1)} className="spick-cal__nav-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <div className="spick-cal__month-label">
              {MONTHS[month]} {year}
            </div>
            <button type="button" onClick={() => gotoMonth(1)} className="spick-cal__nav-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          <div className="spick-cal__weekdays">
            {WEEKDAYS.map((weekday, idx) => (
              <div key={idx} className="spick-cal__weekday">
                {weekday}
              </div>
            ))}
          </div>

          <div className="spick-cal__days-grid">
            {cells.map((day, idx) => {
              if (!day) return <div key={`e-${idx}`} className="spick-cal__empty-day" />;
              const disabled = isDisabled(day);
              const sel = isSelected(day);
              const tod = isToday(day);
              return (
                <button
                  key={ymd(day)}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(ymd(day));
                    setOpen(false);
                  }}
                  className={`spick-cal__day-btn ${sel ? "spick-cal__day-btn--selected" : ""} ${
                    !sel && tod ? "spick-cal__day-btn--today" : ""
                  }`.trim()}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          <div className="spick-cal__footer">
            <button
              type="button"
              onClick={() => {
                const todayFormatted = ymd(today);
                if (!minD || today >= minD) {
                  onChange(todayFormatted);
                  setOpen(false);
                }
              }}
              className="spick-cal__today-btn"
            >
              Today
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
