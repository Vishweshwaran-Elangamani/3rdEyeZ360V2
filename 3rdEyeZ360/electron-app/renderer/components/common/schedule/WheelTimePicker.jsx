import React, { useEffect, useRef, useState } from "react";
import { formatDisplay, to12h, to24h } from "./scheduleUtils";
import "../../../styles/common/SchedulePickers.css";

const ITEM_H = 40;
const VISIBLE = 5;
const PAD = Math.floor(VISIBLE / 2);
const MINUTE_STEP = 5;

const HOURS = Array.from({ length: 12 }, (_, i) => ({
  key: i + 1,
  label: String(i + 1).padStart(2, "0"),
  val: i + 1,
}));

const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => {
  const value = i * MINUTE_STEP;
  return { key: value, label: String(value).padStart(2, "0"), val: value };
});

const PERIODS = [
  { key: "AM", label: "AM", val: "AM" },
  { key: "PM", label: "PM", val: "PM" },
];

export function Wheel({ items, index, onIndexChange, width }) {
  const ref = useRef(null);
  const scrollTimeout = useRef(null);
  const isProgrammatic = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const target = index * ITEM_H;
    if (Math.abs(el.scrollTop - target) > 1) {
      isProgrammatic.current = true;
      el.scrollTo({ top: target, behavior: "auto" });
      window.setTimeout(() => {
        isProgrammatic.current = false;
      }, 30);
    }
  }, [index]);

  useEffect(
    () => () => {
      if (scrollTimeout.current) window.clearTimeout(scrollTimeout.current);
    },
    [],
  );

  const handleScroll = () => {
    const el = ref.current;
    if (!el || isProgrammatic.current) return;
    if (scrollTimeout.current) window.clearTimeout(scrollTimeout.current);
    scrollTimeout.current = window.setTimeout(() => {
      const nearest = Math.round(el.scrollTop / ITEM_H);
      const clamped = Math.max(0, Math.min(items.length - 1, nearest));
      isProgrammatic.current = true;
      el.scrollTo({ top: clamped * ITEM_H, behavior: "smooth" });
      window.setTimeout(() => {
        isProgrammatic.current = false;
      }, 220);
      if (clamped !== index) onIndexChange(clamped);
    }, 90);
  };

  return (
    <div
      ref={ref}
      onScroll={handleScroll}
      style={{
        "--wheel-w": `${width}px`,
        "--wheel-h": `${ITEM_H * VISIBLE}px`,
        "--wheel-pad": `${ITEM_H * PAD}px`,
        "--wheel-item-h": `${ITEM_H}px`,
      }}
      className="wheel-scroll spick-wheel"
    >
      <div className="spick-wheel__pad" />
      {items.map((item, i) => {
        const dist = Math.abs(i - index);
        const opacity = dist === 0 ? 1 : dist === 1 ? 0.5 : dist === 2 ? 0.25 : 0.12;
        const scale = dist === 0 ? 1 : dist === 1 ? 0.9 : 0.8;
        return (
          <div
            key={item.key ?? i}
            onClick={() => onIndexChange(i)}
            className={`spick-wheel__item ${dist === 0 ? "spick-wheel__item--active" : ""}`}
            style={{
              "--wheel-opacity": opacity,
              "--wheel-scale": scale,
            }}
          >
            {item.label}
          </div>
        );
      })}
      <div className="spick-wheel__pad" />
    </div>
  );
}

export function WheelTimePicker({ value, onChange, minValue }) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const rootRef = useRef(null);

  const parsed = to12h(value) || { h12: 9, mm: 0, period: "AM" };
  const hIndex = parsed.h12 - 1;
  const mIndex = Math.min(MINUTES.length - 1, Math.round(parsed.mm / MINUTE_STEP) % MINUTES.length);
  const pIndex = parsed.period === "PM" ? 1 : 0;

  const emit = (h12, mm, period) => {
    const next = to24h(h12, mm, period);
    if (minValue && next < minValue) {
      onChange(minValue);
    } else {
      onChange(next);
    }
  };

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const display = value ? formatDisplay(value) : "";

  const togglePicker = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = rootRef.current?.getBoundingClientRect();
    const roomBelow = rect ? window.innerHeight - rect.bottom : window.innerHeight;
    const roomAbove = rect ? rect.top : 0;
    setOpenUpward(roomBelow < 290 && roomAbove > roomBelow);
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
        <span className={display ? "spick-time__val" : ""}>{display || "Select time"}</span>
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
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      </button>

      {open ? (
        <div
          className={`spick-time__popover ${openUpward ? "spick-popover--upward" : ""}`}
          style={{
            "--band-top": `${ITEM_H * PAD}px`,
            "--band-h": `${ITEM_H}px`,
            "--mask-h": `${ITEM_H * PAD}px`,
          }}
        >
          <div className="spick-time__drums">
            <div className="spick-time__band" aria-hidden="true" />
            <div className="spick-time__mask spick-time__mask--top" aria-hidden="true" />
            <div className="spick-time__mask spick-time__mask--bottom" aria-hidden="true" />

            <Wheel
              items={HOURS}
              index={hIndex}
              width={58}
              onIndexChange={(i) => emit(HOURS[i].val, parsed.mm, parsed.period)}
            />
            <div className="spick-time__colon">:</div>
            <Wheel
              items={MINUTES}
              index={mIndex}
              width={58}
              onIndexChange={(i) => emit(parsed.h12, MINUTES[i].val, parsed.period)}
            />
            <Wheel
              items={PERIODS}
              index={pIndex}
              width={54}
              onIndexChange={(i) => emit(parsed.h12, parsed.mm, PERIODS[i].val)}
            />
          </div>

          <button type="button" onClick={() => setOpen(false)} className="spick-time__done-btn">
            Done
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Stepper({ value, min = 1, max = 100, onChange }) {
  const holdRef = useRef(null);
  const valueRef = useRef(value);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const clamp = (v) => Math.max(min, Math.min(max, v));
  const bump = (delta) => onChange(clamp((Number(valueRef.current) || min) + delta));

  const stopHold = () => {
    if (holdRef.current) {
      window.clearTimeout(holdRef.current);
      holdRef.current = null;
    }
  };

  const startHold = (delta) => {
    bump(delta);
    let speed = 260;
    const tick = () => {
      bump(delta);
      speed = Math.max(60, speed - 30);
      holdRef.current = window.setTimeout(tick, speed);
    };
    holdRef.current = window.setTimeout(tick, 380);
  };

  useEffect(() => () => stopHold(), []);

  const atMin = (Number(value) || min) <= min;
  const atMax = (Number(value) || min) >= max;

  return (
    <div className="spick-stepper">
      <button
        type="button"
        disabled={atMin}
        onMouseDown={() => !atMin && startHold(-1)}
        onMouseUp={stopHold}
        onMouseLeave={stopHold}
        onTouchStart={(event) => {
          event.preventDefault();
          if (!atMin) startHold(-1);
        }}
        onTouchEnd={stopHold}
        aria-label="Decrease"
        className="spick-stepper__btn"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>

      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(event) => {
          const digits = event.target.value.replace(/[^0-9]/g, "");
          if (digits === "") {
            onChange(min);
            return;
          }
          onChange(clamp(parseInt(digits, 10)));
        }}
        className="spick-stepper__input"
      />

      <button
        type="button"
        disabled={atMax}
        onMouseDown={() => !atMax && startHold(1)}
        onMouseUp={stopHold}
        onMouseLeave={stopHold}
        onTouchStart={(event) => {
          event.preventDefault();
          if (!atMax) startHold(1);
        }}
        onTouchEnd={stopHold}
        aria-label="Increase"
        className="spick-stepper__btn"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>
    </div>
  );
}
