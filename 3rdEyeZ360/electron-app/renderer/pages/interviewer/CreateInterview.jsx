import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import useAuthStore from "../../store/authStore";

const API = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000");
const ALL_PROJECTS_ID = "ALL";
const THEME_STORAGE_KEY = "3rdeyez360.theme";

/* ============= Theme system ============= */

const THEMES = {
  dark: {
    name: "dark",
    canvas: "#07080d",
    canvasTint:
      "radial-gradient(ellipse at top left, #10152a 0%, #07080d 50%), radial-gradient(ellipse at bottom right, #1a0f2e 0%, #07080d 60%)",
    surface: "rgba(22, 26, 40, 0.72)",
    surfaceElevated: "rgba(24, 28, 44, 0.96)",
    surfaceGlass: "rgba(255, 255, 255, 0.05)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.08)",
    cardSurface: "rgba(22, 26, 40, 0.42)",
    cardSurfaceHover: "rgba(28, 32, 48, 0.55)",
    border: "rgba(255, 255, 255, 0.10)",
    borderStrong: "rgba(255, 255, 255, 0.16)",
    borderAccent: "rgba(91, 140, 255, 0.45)",
    textPrimary: "#ffffff",
    textSecondary: "#d5daea",
    textMuted: "#9aa2ba",
    textFaint: "#6b7286",
    label: "#c7cee3",
    accent: "#5b8cff",
    accent2: "#a065ff",
    accent3: "#ff6ec7",
    accentGradient: "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
    accentGradientSoft:
      "linear-gradient(135deg, rgba(91,140,255,0.15) 0%, rgba(160,101,255,0.15) 50%, rgba(255,110,199,0.15) 100%)",
    accentSoft: "rgba(91,140,255,0.12)",
    success: "#57e0a0",
    successGradient: "linear-gradient(135deg, #3ecf8e 0%, #22a37a 100%)",
    successBg: "rgba(62,207,142,0.14)",
    danger: "#ff8686",
    dangerGradient: "linear-gradient(135deg, #ff7a7a 0%, #d94a4a 100%)",
    dangerBg: "rgba(239,106,106,0.14)",
    glowAccent: "0 8px 32px rgba(91,140,255,0.28), 0 0 60px rgba(160,101,255,0.15)",
    glowSuccess: "0 6px 24px rgba(62,207,142,0.28)",
    inputBg: "rgba(255,255,255,0.07)",
    inputReadonly: "rgba(255,255,255,0.03)",
    wheelMask: "#181c2c",
    iconStroke: "rgba(200, 210, 240, 0.32)",
    bubbleFill: "rgba(255, 255, 255, 0.06)",
    bubbleBorder: "rgba(255, 255, 255, 0.20)",
    bubbleHighlight: "rgba(255, 255, 255, 0.35)",
  },
  light: {
    name: "light",
    canvas: "#eef1fb",
    canvasTint:
      "radial-gradient(ellipse at top left, #dbe4ff 0%, #eef1fb 45%), radial-gradient(ellipse at bottom right, #ffd9ec 0%, #eef1fb 55%)",
    surface: "rgba(255, 255, 255, 0.88)",
    surfaceElevated: "rgba(255, 255, 255, 0.98)",
    surfaceGlass: "rgba(255, 255, 255, 0.7)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.9)",
    cardSurface: "rgba(255, 255, 255, 0.68)",
    cardSurfaceHover: "rgba(255, 255, 255, 0.85)",
    border: "rgba(20, 28, 60, 0.12)",
    borderStrong: "rgba(20, 28, 60, 0.20)",
    borderAccent: "rgba(75, 96, 232, 0.45)",
    textPrimary: "#0b1024",
    textSecondary: "#2a3150",
    textMuted: "#5a6280",
    textFaint: "#98a0ba",
    label: "#42496a",
    accent: "#4b60e8",
    accent2: "#7c3aed",
    accent3: "#e94aa8",
    accentGradient: "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
    accentGradientSoft:
      "linear-gradient(135deg, rgba(75,96,232,0.12) 0%, rgba(124,58,237,0.12) 50%, rgba(233,74,168,0.12) 100%)",
    accentSoft: "rgba(75,96,232,0.10)",
    success: "#0b8f57",
    successGradient: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    successBg: "rgba(14,165,100,0.16)",
    danger: "#c81e1e",
    dangerGradient: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
    dangerBg: "rgba(220,38,38,0.12)",
    glowAccent: "0 12px 40px rgba(75,96,232,0.25), 0 0 60px rgba(124,58,237,0.15)",
    glowSuccess: "0 8px 28px rgba(14,165,100,0.28)",
    inputBg: "rgba(255,255,255,0.9)",
    inputReadonly: "#f2f4fa",
    wheelMask: "#ffffff",
    iconStroke: "rgba(45, 60, 130, 0.32)",
    bubbleFill: "rgba(75, 96, 232, 0.08)",
    bubbleBorder: "rgba(75, 96, 232, 0.24)",
    bubbleHighlight: "rgba(255, 255, 255, 0.9)",
  },
};

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch (e) {}
    return "dark";
  });

  useEffect(() => {
    const handler = (e) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setTheme(e.newValue);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch (e) {}
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}

function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";
  const t = THEMES[theme];
  return (
    <button
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      style={{
        position: "relative",
        width: 54,
        height: 28,
        borderRadius: 999,
        border: `1px solid ${t.borderStrong}`,
        background: isDark
          ? "linear-gradient(135deg, #0f1428 0%, #1a0f2e 100%)"
          : "linear-gradient(135deg, #ffe9a8 0%, #ffcfd8 100%)",
        cursor: "pointer",
        padding: 0,
        overflow: "hidden",
        flexShrink: 0,
        transition: "background 0.6s ease, border-color 0.5s ease",
      }}
    >
      {[
        { top: 5, left: 9, size: 2, o: isDark ? 0.9 : 0 },
        { top: 17, left: 14, size: 1.5, o: isDark ? 0.6 : 0 },
        { top: 8, left: 19, size: 1.5, o: isDark ? 0.7 : 0 },
      ].map((s, i) => (
        <span key={i} style={{ position: "absolute", top: s.top, left: s.left, width: s.size, height: s.size, borderRadius: "50%", background: "#ffffff", opacity: s.o, transition: "opacity 0.6s ease" }} />
      ))}
      <span
        style={{
          position: "absolute",
          top: 3,
          left: isDark ? 28 : 3,
          width: 20,
          height: 20,
          borderRadius: "50%",
          background: isDark
            ? "linear-gradient(135deg, #e2e6f2 0%, #b0b8d0 100%)"
            : "linear-gradient(135deg, #ffd75c 0%, #ff9640 100%)",
          boxShadow: isDark
            ? "0 2px 10px rgba(0,0,0,0.5), inset -2px -2px 5px rgba(0,0,0,0.2)"
            : "0 2px 12px rgba(255,150,0,0.45), inset -2px -2px 5px rgba(180,90,0,0.2)",
          transition: "left 0.5s cubic-bezier(0.68, -0.4, 0.27, 1.4), background 0.5s ease, box-shadow 0.5s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={isDark ? "#3d4460" : "#7a4a00"} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: isDark ? 1 : 0, transform: isDark ? "rotate(0)" : "rotate(-140deg) scale(0.4)", transition: "opacity 0.4s ease, transform 0.5s ease", position: "absolute" }}>
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#7a4a00" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: isDark ? 0 : 1, transform: isDark ? "rotate(140deg) scale(0.4)" : "rotate(0)", transition: "opacity 0.4s ease, transform 0.5s ease", position: "absolute" }}>
          <circle cx="12" cy="12" r="4" />
          <line x1="12" y1="2" x2="12" y2="4" />
          <line x1="12" y1="20" x2="12" y2="22" />
          <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
          <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
          <line x1="2" y1="12" x2="4" y2="12" />
          <line x1="20" y1="12" x2="22" y2="12" />
          <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
          <line x1="17.66" y1="6.34" x2="19.07" y2="4.93" />
        </svg>
      </span>
    </button>
  );
}

function BackButton({ theme, onClick }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 7,
        padding: "7px 13px 7px 9px",
        borderRadius: 11,
        background: hover ? t.surfaceGlassHover : t.surfaceGlass,
        border: `1px solid ${hover ? t.borderStrong : t.border}`,
        color: t.textSecondary,
        cursor: "pointer",
        fontFamily: "'Inter', sans-serif",
        fontSize: 13,
        fontWeight: 600,
        letterSpacing: 0.2,
        transition: "all 0.25s ease",
      }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: hover ? "translateX(-2px)" : "translateX(0)", transition: "transform 0.25s ease" }}>
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
      Back
    </button>
  );
}

/* ============= Wheel Time Picker (iOS-style drum roller) ============= */

const ITEM_H = 40;
const VISIBLE = 5;
const PAD = Math.floor(VISIBLE / 2);

function to12h(value24) {
  if (!value24 || !/^\d{1,2}:\d{2}$/.test(value24)) return null;
  const [hh, mm] = value24.split(":").map(Number);
  const period = hh >= 12 ? "PM" : "AM";
  let h12 = hh % 12;
  if (h12 === 0) h12 = 12;
  return { h12, mm, period };
}

function to24h(h12, mm, period) {
  let hh = h12 % 12;
  if (period === "PM") hh += 12;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function formatDisplay(value24) {
  const parsed = to12h(value24);
  if (!parsed) return "";
  return `${parsed.h12}:${String(parsed.mm).padStart(2, "0")} ${parsed.period}`;
}

function Wheel({ items, index, onIndexChange, theme, width }) {
  const t = THEMES[theme];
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
      setTimeout(() => { isProgrammatic.current = false; }, 30);
    }
  }, [index]);

  const handleScroll = () => {
    const el = ref.current;
    if (!el || isProgrammatic.current) return;
    if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
    scrollTimeout.current = setTimeout(() => {
      const nearest = Math.round(el.scrollTop / ITEM_H);
      const clamped = Math.max(0, Math.min(items.length - 1, nearest));
      isProgrammatic.current = true;
      el.scrollTo({ top: clamped * ITEM_H, behavior: "smooth" });
      setTimeout(() => { isProgrammatic.current = false; }, 220);
      if (clamped !== index) onIndexChange(clamped);
    }, 90);
  };

  return (
    <div
      ref={ref}
      onScroll={handleScroll}
      style={{
        width,
        height: ITEM_H * VISIBLE,
        overflowY: "auto",
        scrollSnapType: "y mandatory",
        WebkitOverflowScrolling: "touch",
        scrollbarWidth: "none",
        msOverflowStyle: "none",
        position: "relative",
      }}
      className="wheel-scroll"
    >
      <div style={{ height: ITEM_H * PAD }} />
      {items.map((it, i) => {
        const dist = Math.abs(i - index);
        const opacity = dist === 0 ? 1 : dist === 1 ? 0.5 : dist === 2 ? 0.25 : 0.12;
        const scale = dist === 0 ? 1 : dist === 1 ? 0.9 : 0.8;
        return (
          <div
            key={it.key ?? i}
            onClick={() => onIndexChange(i)}
            style={{
              height: ITEM_H,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              scrollSnapAlign: "center",
              cursor: "pointer",
              fontFamily: "'Space Grotesk', sans-serif",
              fontSize: 20,
              fontWeight: dist === 0 ? 700 : 500,
              color: dist === 0 ? t.textPrimary : t.textSecondary,
              opacity,
              transform: `scale(${scale})`,
              transition: "opacity 0.18s ease, transform 0.18s ease, color 0.18s ease",
              userSelect: "none",
            }}
          >
            {it.label}
          </div>
        );
      })}
      <div style={{ height: ITEM_H * PAD }} />
    </div>
  );
}

function WheelTimePicker({ theme, value, onChange, minValue }) {
  const t = THEMES[theme];
  const [open, setOpen] = useState(false);
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0, openUpward: false });
  const rootRef = useRef(null);
  const popupRef = useRef(null);

  const parsed = to12h(value) || { h12: 9, mm: 0, period: "AM" };

  const MINUTE_STEP = 5;
  const hours = Array.from({ length: 12 }, (_, i) => ({ key: i + 1, label: String(i + 1).padStart(2, "0"), val: i + 1 }));
  const minutes = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => {
    const v = i * MINUTE_STEP;
    return { key: v, label: String(v).padStart(2, "0"), val: v };
  });
  const periods = [{ key: "AM", label: "AM", val: "AM" }, { key: "PM", label: "PM", val: "PM" }];

  const hIndex = parsed.h12 - 1;
  const mIndex = Math.min(minutes.length - 1, Math.round(parsed.mm / MINUTE_STEP) % minutes.length);
  const pIndex = parsed.period === "PM" ? 1 : 0;

  const emit = (h12, mm, period) => {
    const next = to24h(h12, mm, period);
    if (minValue && next < minValue) {
      onChange(minValue);
    } else {
      onChange(next);
    }
  };

  const updatePopupPos = useCallback(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const popupW = 240;
    const popupH = 285;
    const roomBelow = window.innerHeight - rect.bottom;
    const openUpward = roomBelow < popupH && rect.top > roomBelow;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popupW - 12));
    const top = openUpward
      ? Math.max(12, rect.top - popupH - 8)
      : Math.min(window.innerHeight - popupH - 12, rect.bottom + 8);
    setPopupPos({ top, left, openUpward });
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    updatePopupPos();
    const onDoc = (e) => {
      const inRoot = rootRef.current && rootRef.current.contains(e.target);
      const inPopup = popupRef.current && popupRef.current.contains(e.target);
      if (!inRoot && !inPopup) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", updatePopupPos);
    window.addEventListener("scroll", updatePopupPos, true);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updatePopupPos);
      window.removeEventListener("scroll", updatePopupPos, true);
    };
  }, [open, updatePopupPos]);

  const display = value ? formatDisplay(value) : "";

  const togglePicker = () => {
    if (open) {
      setOpen(false);
      return;
    }
    updatePopupPos();
    setOpen(true);
  };

  return (
    <div ref={rootRef} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={togglePicker}
        style={{
          width: "100%",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          background: t.inputBg,
          border: `1px solid ${open ? t.accent : t.border}`,
          borderRadius: 9,
          padding: "9px 12px",
          color: display ? t.textPrimary : t.textMuted,
          fontSize: 14,
          fontFamily: "'Inter', sans-serif",
          cursor: "pointer",
          outline: "none",
          boxShadow: open ? `0 0 0 3px ${t.accentSoft}` : "none",
          transition: "border-color 0.2s ease, box-shadow 0.2s ease, background 0.5s ease",
        }}
      >
        <span style={{ fontFamily: display ? "'Space Grotesk', sans-serif" : "'Inter', sans-serif", fontWeight: display ? 700 : 400, letterSpacing: display ? 0.3 : 0 }}>
          {display || "Select time"}
        </span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={open ? t.accent : t.textMuted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            ref={popupRef}
            style={{
              position: "fixed",
              top: popupPos.top,
              left: popupPos.left,
              zIndex: 9999,
              background: t.surfaceElevated,
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              border: `1px solid ${t.borderStrong}`,
              borderRadius: 16,
              padding: 12,
              boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
              animation: "pickerIn 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)",
              minWidth: 230,
            }}
          >
            <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "stretch", gap: 4 }}>
              <div
                style={{
                  position: "absolute",
                  top: ITEM_H * PAD,
                  left: 6,
                  right: 6,
                  height: ITEM_H,
                  borderRadius: 10,
                  background: t.accentSoft,
                  border: `1px solid ${t.borderAccent}`,
                  pointerEvents: "none",
                  zIndex: 1,
                }}
              />
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: ITEM_H * PAD, background: `linear-gradient(${t.wheelMask}, ${t.wheelMask}00)`, pointerEvents: "none", zIndex: 2, borderRadius: "12px 12px 0 0" }} />
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: ITEM_H * PAD, background: `linear-gradient(${t.wheelMask}00, ${t.wheelMask})`, pointerEvents: "none", zIndex: 2, borderRadius: "0 0 12px 12px" }} />

              <Wheel theme={theme} items={hours} index={hIndex} width={58} onIndexChange={(i) => emit(hours[i].val, parsed.mm, parsed.period)} />
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 700, color: t.textMuted, fontFamily: "'Space Grotesk', sans-serif", zIndex: 3 }}>:</div>
              <Wheel theme={theme} items={minutes} index={mIndex} width={58} onIndexChange={(i) => emit(parsed.h12, minutes[i].val, parsed.period)} />
              <Wheel theme={theme} items={periods} index={pIndex} width={54} onIndexChange={(i) => emit(parsed.h12, parsed.mm, periods[i].val)} />
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                marginTop: 10,
                width: "100%",
                padding: "9px 0",
                fontSize: 13,
                fontWeight: 700,
                borderRadius: 10,
                background: t.accentGradient,
                color: "#fff",
                border: "none",
                cursor: "pointer",
                fontFamily: "'Inter', sans-serif",
                boxShadow: t.glowAccent,
              }}
            >
              Done
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ============= Stepper (violation threshold) ============= */

function Stepper({ theme, value, min = 1, max = 100, onChange }) {
  const t = THEMES[theme];
  const holdRef = useRef(null);

  const clamp = (v) => Math.max(min, Math.min(max, v));

  const bump = (delta) => onChange(clamp((Number(value) || min) + delta));

  const startHold = (delta) => {
    bump(delta);
    let speed = 260;
    const tick = () => {
      bump(delta);
      speed = Math.max(60, speed - 30);
      holdRef.current = setTimeout(tick, speed);
    };
    holdRef.current = setTimeout(tick, 380);
  };
  const stopHold = () => {
    if (holdRef.current) {
      clearTimeout(holdRef.current);
      holdRef.current = null;
    }
  };
  useEffect(() => () => stopHold(), []);

  const atMin = (Number(value) || min) <= min;
  const atMax = (Number(value) || min) >= max;

  const btn = (disabled) => ({
    width: 26,
    height: 26,
    flexShrink: 0,
    borderRadius: 7,
    background: disabled ? t.surfaceGlass : t.accentSoft,
    border: `1px solid ${disabled ? t.border : t.borderAccent}`,
    color: disabled ? t.textFaint : t.accent,
    cursor: disabled ? "not-allowed" : "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "'Inter', sans-serif",
    transition: "all 0.2s ease",
    userSelect: "none",
    padding: 0,
  });

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        background: t.inputBg,
        border: `1px solid ${t.border}`,
        borderRadius: 9,
        padding: "5px 6px",
        boxSizing: "border-box",
      }}
    >
      <button
        type="button"
        disabled={atMin}
        onMouseDown={() => !atMin && startHold(-1)}
        onMouseUp={stopHold}
        onMouseLeave={stopHold}
        onTouchStart={(e) => { e.preventDefault(); if (!atMin) startHold(-1); }}
        onTouchEnd={stopHold}
        aria-label="Decrease"
        style={btn(atMin)}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12" /></svg>
      </button>

      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^0-9]/g, "");
          if (digits === "") { onChange(min); return; }
          onChange(clamp(parseInt(digits, 10)));
        }}
        style={{
          flex: 1,
          minWidth: 0,
          textAlign: "center",
          background: "transparent",
          border: "none",
          outline: "none",
          color: t.textPrimary,
          fontSize: 14,
          fontWeight: 700,
          fontFamily: "'Space Grotesk', sans-serif",
          letterSpacing: -0.2,
          padding: 0,
        }}
      />

      <button
        type="button"
        disabled={atMax}
        onMouseDown={() => !atMax && startHold(1)}
        onMouseUp={stopHold}
        onMouseLeave={stopHold}
        onTouchStart={(e) => { e.preventDefault(); if (!atMax) startHold(1); }}
        onTouchEnd={stopHold}
        aria-label="Increase"
        style={btn(atMax)}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
      </button>
    </div>
  );
}

/* ============= Themed Date Picker (custom calendar) ============= */

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function pad2(n) {
  return String(n).padStart(2, "0");
}
function ymd(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function parseYmd(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function formatDateDisplay(str) {
  const d = parseYmd(str);
  if (!d) return "";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function DatePicker({ theme, value, onChange, minDate }) {
  const t = THEMES[theme];
  const [open, setOpen] = useState(false);
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0 });
  const rootRef = useRef(null);
  const popupRef = useRef(null);

  const selected = parseYmd(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minD = minDate ? parseYmd(minDate) : null;
  if (minD) minD.setHours(0, 0, 0, 0);

  const [viewMonth, setViewMonth] = useState(() => {
    const base = selected || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const updatePopupPos = useCallback(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const popupW = 296;
    const popupH = 340;
    const roomBelow = window.innerHeight - rect.bottom;
    const openUpward = roomBelow < popupH && rect.top > roomBelow;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - popupW - 12));
    const top = openUpward
      ? Math.max(12, rect.top - popupH - 8)
      : Math.min(window.innerHeight - popupH - 12, rect.bottom + 8);
    setPopupPos({ top, left });
  }, []);

  useEffect(() => {
    if (open) {
      const base = selected || new Date();
      setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    }
    // eslint-disable-next-line
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    updatePopupPos();
    const onDoc = (e) => {
      const inRoot = rootRef.current && rootRef.current.contains(e.target);
      const inPopup = popupRef.current && popupRef.current.contains(e.target);
      if (!inRoot && !inPopup) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", updatePopupPos);
    window.addEventListener("scroll", updatePopupPos, true);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updatePopupPos);
      window.removeEventListener("scroll", updatePopupPos, true);
    };
  }, [open, updatePopupPos]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));

  const gotoMonth = (delta) => setViewMonth(new Date(year, month + delta, 1));

  const isDisabled = (d) => {
    if (!d) return true;
    const dd = new Date(d);
    dd.setHours(0, 0, 0, 0);
    if (minD && dd < minD) return true;
    return false;
  };
  const isSelected = (d) => d && selected && ymd(d) === ymd(selected);
  const isToday = (d) => d && ymd(d) === ymd(today);

  const display = value ? formatDateDisplay(value) : "";

  const togglePicker = () => {
    if (open) {
      setOpen(false);
      return;
    }
    updatePopupPos();
    setOpen(true);
  };

  return (
    <div ref={rootRef} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={togglePicker}
        style={{
          width: "100%",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          background: t.inputBg,
          border: `1px solid ${open ? t.accent : t.border}`,
          borderRadius: 9,
          padding: "9px 12px",
          color: display ? t.textPrimary : t.textMuted,
          fontSize: 14,
          fontFamily: "'Inter', sans-serif",
          cursor: "pointer",
          outline: "none",
          boxShadow: open ? `0 0 0 3px ${t.accentSoft}` : "none",
          transition: "border-color 0.2s ease, box-shadow 0.2s ease, background 0.5s ease",
        }}
      >
        <span style={{ fontWeight: display ? 600 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {display || "Select date"}
        </span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={open ? t.accent : t.textMuted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            ref={popupRef}
            style={{
              position: "fixed",
              top: popupPos.top,
              left: popupPos.left,
              zIndex: 9999,
              background: t.surfaceElevated,
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              border: `1px solid ${t.borderStrong}`,
              borderRadius: 16,
              padding: 14,
              boxShadow: "0 24px 60px rgba(0,0,0,0.55)",
              animation: "pickerIn 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)",
              width: 268,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <button type="button" onClick={() => gotoMonth(-1)} style={{ width: 30, height: 30, borderRadius: 8, background: t.surfaceGlass, border: `1px solid ${t.border}`, color: t.textSecondary, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
              </button>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: t.textPrimary, fontFamily: "'Space Grotesk', sans-serif", letterSpacing: 0.2 }}>
                {MONTHS[month]} {year}
              </div>
              <button type="button" onClick={() => gotoMonth(1)} style={{ width: 30, height: 30, borderRadius: 8, background: t.surfaceGlass, border: `1px solid ${t.border}`, color: t.textSecondary, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, marginBottom: 6 }}>
              {WEEKDAYS.map((w, i) => (
                <div key={i} style={{ textAlign: "center", fontSize: 10.5, fontWeight: 700, color: t.textMuted, textTransform: "uppercase", letterSpacing: 0.4 }}>{w}</div>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
              {cells.map((d, i) => {
                if (!d) return <div key={`e-${i}`} style={{ height: 32 }} />;
                const disabled = isDisabled(d);
                const sel = isSelected(d);
                const tod = isToday(d);
                return (
                  <button
                    key={ymd(d)}
                    type="button"
                    disabled={disabled}
                    onClick={() => { onChange(ymd(d)); setOpen(false); }}
                    style={{
                      height: 32,
                      borderRadius: 8,
                      border: sel ? "none" : tod ? `1px solid ${t.borderAccent}` : "1px solid transparent",
                      background: sel ? t.accentGradient : "transparent",
                      color: sel ? "#fff" : disabled ? t.textFaint : t.textPrimary,
                      fontSize: 12.5,
                      fontWeight: sel || tod ? 700 : 500,
                      cursor: disabled ? "not-allowed" : "pointer",
                      opacity: disabled ? 0.4 : 1,
                      fontFamily: "'Inter', sans-serif",
                      boxShadow: sel ? t.glowAccent : "none",
                      transition: "background 0.15s ease, color 0.15s ease",
                    }}
                    onMouseEnter={(e) => { if (!disabled && !sel) e.currentTarget.style.background = t.surfaceGlassHover; }}
                    onMouseLeave={(e) => { if (!disabled && !sel) e.currentTarget.style.background = "transparent"; }}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
              <button
                type="button"
                onClick={() => {
                  const tstr = ymd(today);
                  if (!minD || today >= minD) { onChange(tstr); setOpen(false); }
                }}
                style={{ padding: "7px 14px", fontSize: 12, fontWeight: 700, borderRadius: 9, background: t.accentSoft, color: t.accent, border: `1px solid ${t.borderAccent}`, cursor: "pointer", fontFamily: "'Inter', sans-serif" }}
              >
                Today
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ============= Proctoring icons ============= */

function ProctoringIcon({ type, stroke, size }) {
  const s = size * 0.5;
  const common = { width: s, height: s, viewBox: "0 0 24 24", fill: "none", stroke, strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" };
  switch (type) {
    case "laptop": return (<svg {...common}><rect x="3" y="4" width="18" height="12" rx="2" /><line x1="2" y1="20" x2="22" y2="20" /></svg>);
    case "browser": return (<svg {...common}><rect x="3" y="4" width="18" height="16" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><circle cx="6" cy="6.5" r="0.6" fill={stroke} /><circle cx="8.5" cy="6.5" r="0.6" fill={stroke} /><circle cx="11" cy="6.5" r="0.6" fill={stroke} /></svg>);
    case "mic": return (<svg {...common}><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><line x1="12" y1="19" x2="12" y2="22" /><line x1="8" y1="22" x2="16" y2="22" /></svg>);
    case "camera": return (<svg {...common}><path d="M23 7l-7 5 7 5V7z" /><rect x="1" y="5" width="15" height="14" rx="2" /></svg>);
    case "battery": return (<svg {...common}><rect x="2" y="7" width="18" height="10" rx="2" /><line x1="22" y1="11" x2="22" y2="13" /><rect x="4" y="9" width="8" height="6" fill={stroke} opacity="0.6" /></svg>);
    case "wifi": return (<svg {...common}><path d="M5 12a10 10 0 0 1 14 0" /><path d="M8.5 15.5a5 5 0 0 1 7 0" /><line x1="12" y1="19" x2="12.01" y2="19" /></svg>);
    case "shield": return (<svg {...common}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></svg>);
    case "eye": return (<svg {...common}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>);
    case "lock": return (<svg {...common}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>);
    case "clock": return (<svg {...common}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>);
    case "monitor": return (<svg {...common}><rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>);
    case "user": return (<svg {...common}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>);
    default: return null;
  }
}

/* ============= Animated Background ============= */

function AnimatedBackground({ theme }) {
  const t = THEMES[theme];

  const iconTiles = [
    { type: "laptop",  top: "7%",   left: "2%",  size: 84, dur: 26, delay: 0, rotate: -6 },
    { type: "eye",     top: "30%",  left: "6%",  size: 66, dur: 24, delay: 4, rotate: -4 },
    { type: "wifi",    top: "55%",  left: "2%",  size: 72, dur: 26, delay: 5, rotate: 0 },
    { type: "monitor", bottom: "8%",left: "6%",  size: 80, dur: 30, delay: 1, rotate: -10 },
    { type: "lock",    top: "82%",  left: "1%",  size: 60, dur: 26, delay: 3, rotate: 8 },
    { type: "mic",     top: "7%",   right: "2%", size: 74, dur: 28, delay: 1, rotate: 8 },
    { type: "shield",  top: "28%",  right: "5%", size: 78, dur: 30, delay: 2, rotate: 12 },
    { type: "battery", top: "52%",  right: "2%", size: 78, dur: 24, delay: 6, rotate: 6 },
    { type: "clock",   bottom: "9%",right: "5%", size: 68, dur: 22, delay: 3, rotate: 0 },
    { type: "user",    top: "80%",  right: "2%", size: 62, dur: 30, delay: 5, rotate: -6 },
  ];

  const bubbles = [
    { top: "14%", left: "20%", size: 20, dur: 14, delay: 0 },
    { top: "20%", left: "70%", size: 14, dur: 12, delay: 2 },
    { top: "34%", left: "10%", size: 26, dur: 16, delay: 4 },
    { top: "36%", left: "52%", size: 16, dur: 13, delay: 1 },
    { top: "40%", left: "86%", size: 22, dur: 15, delay: 3 },
    { top: "56%", left: "32%", size: 15, dur: 12, delay: 5 },
    { top: "60%", left: "72%", size: 24, dur: 18, delay: 2 },
    { top: "72%", left: "16%", size: 18, dur: 14, delay: 6 },
    { top: "70%", left: "60%", size: 12, dur: 11, delay: 1 },
    { top: "82%", left: "80%", size: 24, dur: 17, delay: 3 },
    { top: "86%", left: "40%", size: 18, dur: 13, delay: 5 },
    { top: "24%", left: "90%", size: 14, dur: 12, delay: 4 },
    { top: "50%", left: "46%", size: 12, dur: 11, delay: 3 },
  ];

  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: 0 }}>
      <div style={{ position: "absolute", top: "-12%", left: "-8%", width: 520, height: 520, borderRadius: "50%", background: `radial-gradient(circle, ${t.accent}22 0%, transparent 65%)`, filter: "blur(50px)", animation: "driftFloat 26s ease-in-out infinite" }} />
      <div style={{ position: "absolute", bottom: "-14%", right: "-10%", width: 620, height: 620, borderRadius: "50%", background: `radial-gradient(circle, ${t.accent3}22 0%, transparent 65%)`, filter: "blur(60px)", animation: "driftFloat 32s ease-in-out infinite" }} />
      <div style={{ position: "absolute", top: "40%", left: "48%", width: 380, height: 380, borderRadius: "50%", background: `radial-gradient(circle, ${t.accent2}1c 0%, transparent 65%)`, filter: "blur(60px)", animation: "driftFloat 28s ease-in-out infinite" }} />

      {bubbles.map((b, i) => (
        <div
          key={`b-${i}`}
          style={{
            position: "absolute",
            top: b.top,
            left: b.left,
            width: b.size,
            height: b.size,
            borderRadius: "50%",
            background: t.bubbleFill,
            border: `1px solid ${t.bubbleBorder}`,
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            animation: `bubbleRise ${b.dur}s ease-in-out infinite`,
            animationDelay: `${b.delay}s`,
            boxShadow: t.name === "dark"
              ? `inset 0 1px 1px ${t.bubbleHighlight}, 0 0 12px rgba(255,255,255,0.06)`
              : `inset 0 1px 1px ${t.bubbleHighlight}, 0 4px 10px rgba(75,96,232,0.10)`,
          }}
        >
          <span style={{ position: "absolute", top: "18%", left: "22%", width: b.size * 0.28, height: b.size * 0.28, borderRadius: "50%", background: t.bubbleHighlight, opacity: 0.6, filter: "blur(1px)" }} />
        </div>
      ))}

      {iconTiles.map((item, i) => (
        <div
          key={`icon-${i}`}
          style={{
            position: "absolute",
            top: item.top,
            bottom: item.bottom,
            left: item.left,
            right: item.right,
            width: item.size,
            height: item.size,
            pointerEvents: "none",
            animation: `driftFloat ${item.dur}s ease-in-out infinite`,
            animationDelay: `${item.delay}s`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `rotate(${item.rotate}deg)`,
            filter: t.name === "dark" ? "drop-shadow(0 4px 12px rgba(91,140,255,0.15))" : "drop-shadow(0 4px 12px rgba(75,96,232,0.18))",
          }}
        >
          <ProctoringIcon type={item.type} stroke={t.iconStroke} size={item.size * 2} />
        </div>
      ))}
    </div>
  );
}

/* ============= Date/time helpers ============= */

function toMinutes(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return null;
  const [h, m] = String(hhmm).trim().split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function extractScheduledSlots(item) {
  const slots = [];
  const rawSessions = Array.isArray(item?.sessions) ? item.sessions : [];
  for (const s of rawSessions) {
    const startRaw = s?.start_at || s?.startAt;
    const endRaw = s?.end_at || s?.endAt;
    if (startRaw && endRaw) {
      const sd = new Date(startRaw);
      const ed = new Date(endRaw);
      if (!Number.isNaN(sd.getTime()) && !Number.isNaN(ed.getTime())) {
        const y = sd.getFullYear();
        const mo = String(sd.getMonth() + 1).padStart(2, "0");
        const da = String(sd.getDate()).padStart(2, "0");
        const sMin = sd.getHours() * 60 + sd.getMinutes();
        const eMin = ed.getHours() * 60 + ed.getMinutes();
        const sLabel = `${String(sd.getHours()).padStart(2, "0")}:${String(sd.getMinutes()).padStart(2, "0")}`;
        const eLabel = `${String(ed.getHours()).padStart(2, "0")}:${String(ed.getMinutes()).padStart(2, "0")}`;
        if (eMin > sMin) {
          slots.push({ date: `${y}-${mo}-${da}`, startMin: sMin, endMin: eMin, label: `${sLabel} - ${eLabel}` });
        }
      }
    }
  }
  if (slots.length === 0) {
    const iv = item?.interview || item || {};
    const dStr = String(iv?.date || item?.date || "").trim();
    const sStr = String(iv?.start_time || iv?.starttime || item?.start_time || "").trim();
    const eStr = String(iv?.end_time || iv?.endtime || item?.end_time || "").trim();
    const sMin = toMinutes(sStr);
    const eMin = toMinutes(eStr);
    if (dStr && sMin !== null && eMin !== null && eMin > sMin) {
      slots.push({ date: dStr, startMin: sMin, endMin: eMin, label: `${sStr} - ${eStr}` });
    }
  }
  return slots;
}

const defaultForm = {
  candidate_id: "",
  name: "",
  description: "",
  date: "",
  start_time: "",
  end_time: "",
  duration_minutes: 0,
  violation_threshold: 10,
  instructions: "",
  allowed_websites: [],
  interview_mode: "EXTERNAL",
  exam_type: "SINGLE_SESSION",
  stop_mode: "MANUAL",
  timeframes: [{ date: "", start_time: "", end_time: "" }],
};

const todayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const nowTimeStr = () => {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
};

const calculateDuration = (start, end) => {
  if (!start || !end) return 0;
  const [startH, startM] = start.split(":").map(Number);
  const [endH, endM] = end.split(":").map(Number);
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  return endMinutes > startMinutes ? endMinutes - startMinutes : 0;
};

const timeframeDuration = (frame) =>
  calculateDuration(frame?.start_time, frame?.end_time);
const addMinutesToTime = (startTime, durationMinutes) => {
  if (!startTime || !durationMinutes) return "";
  const [hours, minutes] = startTime.split(":").map(Number);
  const total = hours * 60 + minutes + Number(durationMinutes);
  if (total >= 24 * 60) return "";
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};
const intervalsOverlap = (left, right) => {
  if (!left?.date || !right?.date || left.date !== right.date) return false;
  return left.start_time < right.end_time && right.start_time < left.end_time;
};

const minutesToHHMM = (totalMinutes) => {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.floor(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const formatMinutes12h = (totalMinutes) => {
  const h24 = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
};

const buildConflictDetails = (sched, slot, currentInterviewerId = "") => {
  const interviewName = sched?.interviewName || sched?.title || "Scheduled Interview";
  const candidateName = sched?.candidateName || sched?.candidateId || "Assigned Candidate";
  const durationMinutes =
    Number(slot?.durationMinutes) || Math.max(0, (slot?.endMin || 0) - (slot?.startMin || 0));
  const timeRange =
    slot?.label ||
    (slot?.startMin !== undefined && slot?.endMin !== undefined
      ? `${formatMinutes12h(slot.startMin)} - ${formatMinutes12h(slot.endMin)}`
      : `${slot?.startTime || ""} - ${slot?.endTime || ""}`);
  const dateStr = slot?.date || "";
  const isOwnSchedule =
    !currentInterviewerId ||
    String(sched?.interviewerId || "").trim() === String(currentInterviewerId).trim();
  const message = isOwnSchedule
    ? `The interview "${interviewName}" has been assigned to candidate ${candidateName} for this time frame ${dateStr}, ${timeRange} (${durationMinutes} min).`
    : `Candidate ${candidateName} is already assigned to interview "${interviewName}" (with another interviewer) for this time frame ${dateStr}, ${timeRange} (${durationMinutes} min).`;
  return {
    interviewName,
    candidateName,
    date: dateStr,
    timeRange,
    durationMinutes,
    isOwnSchedule,
    message,
  };
};

const filterRelevantSchedules = (existingSchedules, currentInterviewerId, selectedCandidateId) => {
  const myId = String(currentInterviewerId || "").trim();
  const candId = String(selectedCandidateId || "").trim();
  return (existingSchedules || []).filter((sched) => {
    const schedInterviewerId = String(sched?.interviewerId || "").trim();
    const schedCandidateId = String(sched?.candidateId || "").trim();
    const matchesInterviewer = Boolean(myId) && schedInterviewerId === myId;
    const matchesCandidate = Boolean(candId) && schedCandidateId === candId;
    return matchesInterviewer || matchesCandidate;
  });
};

const findGlobalConflictInSchedules = (
  existingSchedules,
  date,
  startTime,
  endTime,
  currentInterviewerId = "",
  selectedCandidateId = "",
) => {
  if (!date || !startTime || !endTime) return null;
  const rMin = toMinutes(startTime);
  const eMin = toMinutes(endTime);
  if (rMin === null || eMin === null || eMin <= rMin) return null;

  const scoped = filterRelevantSchedules(
    existingSchedules,
    currentInterviewerId,
    selectedCandidateId,
  );
  for (const sched of scoped) {
    for (const slot of sched?.slots || []) {
      if (slot.date === date && rMin < slot.endMin && slot.startMin < eMin) {
        return buildConflictDetails(sched, slot, currentInterviewerId);
      }
    }
  }
  return null;
};

const computeFreeWindowsForDate = (reservedSlots, dayStartMin, dayEndMin, minStartMin = 0) => {
  const effectiveStart = Math.max(dayStartMin, minStartMin);
  if (effectiveStart >= dayEndMin) return [];

  const intervals = (reservedSlots || [])
    .map((s) => ({
      startMin: Math.max(effectiveStart, s.startMin),
      endMin: Math.min(dayEndMin, s.endMin),
    }))
    .filter((s) => s.endMin > s.startMin)
    .sort((a, b) => a.startMin - b.startMin);

  const merged = [];
  for (const cur of intervals) {
    if (!merged.length || cur.startMin > merged[merged.length - 1].endMin) {
      merged.push({ ...cur });
    } else {
      merged[merged.length - 1].endMin = Math.max(merged[merged.length - 1].endMin, cur.endMin);
    }
  }

  const free = [];
  let cursor = effectiveStart;
  for (const occ of merged) {
    if (occ.startMin > cursor) {
      free.push({ startMin: cursor, endMin: occ.startMin });
    }
    cursor = Math.max(cursor, occ.endMin);
  }
  if (cursor < dayEndMin) {
    free.push({ startMin: cursor, endMin: dayEndMin });
  }
  return free;
};

const getNextDays = (count = 7) => {
  const days = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < count; i += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    days.push({
      ymd: ymd(d),
      weekday: i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString(undefined, { weekday: "short" }),
      shortDate: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
    });
  }
  return days;
};

/* ============= Field + section helpers ============= */

function Field({ label, error, children, theme, hint }) {
  const t = THEMES[theme];
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ fontSize: 11.5, color: t.label, display: "block", marginBottom: 6, fontWeight: 700, letterSpacing: 0.5, textTransform: "uppercase" }}>
        {label}
      </label>
      {children}
      {hint && !error && <div style={{ fontSize: 11, color: t.textMuted, marginTop: 5 }}>{hint}</div>}
      {error && <div style={{ fontSize: 11, color: t.danger, marginTop: 5, fontWeight: 600 }}>{error}</div>}
    </div>
  );
}

function SectionCard({ title, children, theme, danger, style }) {
  const t = THEMES[theme];
  return (
    <div
      style={{
        background: t.cardSurface,
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: `1px solid ${danger ? t.danger + "66" : t.border}`,
        borderRadius: 16,
        padding: 20,
        boxShadow: t.name === "light" ? "0 6px 20px rgba(20,28,60,0.06)" : "0 4px 20px rgba(0,0,0,0.10)",
        transition: "background 0.55s ease, border-color 0.4s ease, box-shadow 0.5s ease",
        ...style,
      }}
    >
      {title}
      {children}
    </div>
  );
}

function SectionHeading({ children, theme, desc }) {
  const t = THEMES[theme];
  return (
    <div style={{ marginBottom: desc ? 14 : 16 }}>
      <div style={{ fontSize: 13, color: t.textPrimary, fontWeight: 700, letterSpacing: 0.3, fontFamily: "'Space Grotesk', sans-serif", display: "flex", alignItems: "center", gap: 9 }}>
        <span style={{ display: "inline-block", width: 22, height: 2, borderRadius: 2, background: t.accentGradient }} />
        {children}
      </div>
      {desc && <p style={{ fontSize: 11.5, color: t.textMuted, margin: "8px 0 0", lineHeight: 1.5 }}>{desc}</p>}
    </div>
  );
}

export default function CreateInterview({ onBack, onCreated }) {
  const { theme, toggleTheme } = useTheme();
  const t = THEMES[theme];

  const { user, accessToken } = useAuthStore();
  const currentInterviewerId = String(user?.user_id || user?.userid || "").trim();
  const [form, setForm] = useState(defaultForm);
  const [existingSchedules, setExistingSchedules] = useState([]);
  const [existingInterviews, setExistingInterviews] = useState([]);
  const [selectedExistingInterview, setSelectedExistingInterview] = useState(null);
  const [interviewPickerOpen, setInterviewPickerOpen] = useState(false);
  const interviewPickerRef = useRef(null);
  const [conflictModal, setConflictModal] = useState(null);
  const [timetableDate, setTimetableDate] = useState(() => todayStr());
  const [timetableSlotDuration, setTimetableSlotDuration] = useState(60);
  const [timetableFullDay, setTimetableFullDay] = useState(false);
  const [candidateGroups, setCandidateGroups] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState("");
  const [candidatePickerOpen, setCandidatePickerOpen] = useState(false);
  const candidatePickerRef = useRef(null);
  const [websiteInput, setWebsiteInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [focusField, setFocusField] = useState("");
  const [websitePreviews, setWebsitePreviews] = useState({});
  const [previewLoading, setPreviewLoading] = useState({});
  const redirectTimerRef = useRef(null);

  const headers = { Authorization: `Bearer ${accessToken}` };

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    const loadCandidatesByProject = async () => {
      setCandidatesLoading(true);
      try {
        const res = await axios.get(`${API}/api/interviews/eligible-candidates`, {
          headers,
        });
        const groups = Array.isArray(res.data?.groups) ? res.data.groups : [];
        const schedules = Array.isArray(res.data?.existing_schedules)
          ? res.data.existing_schedules
          : [];
        const interviewsList = Array.isArray(res.data?.existing_interviews)
          ? res.data.existing_interviews
          : [];
        if (!cancelled) {
          setCandidateGroups(groups);
          setExistingSchedules(schedules);
          setExistingInterviews(interviewsList);
        }
      } catch {
        if (!cancelled) {
          setCandidateGroups([]);
          setExistingSchedules([]);
          setExistingInterviews([]);
        }
      } finally {
        if (!cancelled) setCandidatesLoading(false);
      }
    };

    void loadCandidatesByProject();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    if (!candidatePickerOpen) return undefined;
    const closeOnOutside = (event) => {
      if (!candidatePickerRef.current?.contains(event.target)) setCandidatePickerOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setCandidatePickerOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [candidatePickerOpen]);

  useEffect(() => {
    if (!interviewPickerOpen) return undefined;
    const closeOnOutside = (event) => {
      if (!interviewPickerRef.current?.contains(event.target)) setInterviewPickerOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setInterviewPickerOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [interviewPickerOpen]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const inputStyle = (name) => ({
    background: t.inputBg,
    border: `1px solid ${focusField === name ? t.accent : t.border}`,
    borderRadius: 9,
    padding: "9px 12px",
    color: t.textPrimary,
    fontSize: 14,
    width: "100%",
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "'Inter', sans-serif",
    boxShadow: focusField === name ? `0 0 0 3px ${t.accentSoft}` : "none",
    transition: "border-color 0.2s ease, box-shadow 0.2s ease, background 0.5s ease",
  });

  const validate = () => {
    const e = {};
    if (!form.candidate_id) e.candidate_id = "Choose a candidate is required (one candidate per interview)";
    if (!form.name.trim()) e.name = "Interview name is required";
    if (form.exam_type === "MULTI_SESSION") {
      const frames = form.timeframes || [];
      if (frames.length < 1 || frames.length > 4) {
        e.timeframes = "Add between 1 and 4 timeframes";
      } else {
        frames.forEach((frame, index) => {
          if (!frame.date || !frame.start_time || !frame.end_time) {
            e.timeframes = `Complete all fields in timeframe ${index + 1}`;
          } else if (frame.date < todayStr()) {
            e.timeframes = `Timeframe ${index + 1} cannot be in the past`;
          } else if (frame.end_time <= frame.start_time) {
            e.timeframes = `Timeframe ${index + 1} end must be after start`;
          } else if (frame.date === todayStr() && frame.start_time < nowTimeStr()) {
            e.timeframes = `Timeframe ${index + 1} cannot start in the past`;
          }
        });
        const baseDuration = timeframeDuration(frames[0]);
        if (baseDuration > 0) {
          frames.slice(1).forEach((frame, index) => {
            if (frame.start_time && !frame.end_time) {
              e.timeframes = `Timeframe ${index + 2} calculated end crosses midnight. Choose an earlier start time`;
            } else if (frame.start_time && frame.end_time && timeframeDuration(frame) !== baseDuration) {
              e.timeframes = "All multi-session timeframes must use the same duration";
            }
          });
        }
        for (let i = 0; i < frames.length; i += 1) {
          for (let j = i + 1; j < frames.length; j += 1) {
            if (intervalsOverlap(frames[i], frames[j])) {
              e.timeframes = "Flexible timeframes cannot overlap";
            }
          }
        }
      }
    } else {
      if (!form.date) e.date = "Date is required";
      else if (form.date < todayStr()) e.date = "Date cannot be in the past";
      if (!form.start_time) e.start_time = "Start time is required";
      if (!form.end_time) e.end_time = "End time is required";
      if (form.start_time && form.end_time && form.end_time <= form.start_time) e.end_time = "End must be after start";
      if (form.date === todayStr() && form.start_time && form.start_time < nowTimeStr()) e.start_time = "Cannot be in the past";
    }
    const effectiveDuration = form.exam_type === "MULTI_SESSION"
      ? timeframeDuration(form.timeframes?.[0])
      : form.duration_minutes;
    if (effectiveDuration < 1) e.duration_minutes = "Min 1 minute";
    if (form.violation_threshold < 1) e.violation_threshold = "Min 1";
    if (form.interview_mode !== "NATIVE_LIVE" && form.allowed_websites.length === 0) e.websites = "Add at least one website";
    if (!e.candidate_id && !e.date && !e.start_time && !e.end_time && !e.timeframes) {
      const candidateFrames =
        form.exam_type === "MULTI_SESSION"
          ? form.timeframes || []
          : [{ date: form.date, start_time: form.start_time, end_time: form.end_time }];

      let selectedCandName = form.candidate_id;
      for (const grp of candidateGroups) {
        const hit = grp.candidates.find((c) => c.id === form.candidate_id);
        if (hit) {
          selectedCandName = hit.name;
          break;
        }
      }

      if (
        selectedExistingInterview &&
        (selectedExistingInterview.assigned_candidate_ids || []).includes(form.candidate_id)
      ) {
        e.candidate_id = `${selectedCandName} is already assigned to "${selectedExistingInterview.name}".`;
      }

      for (const fr of candidateFrames) {
        const conflict = findGlobalConflictInSchedules(
          existingSchedules,
          fr.date,
          fr.start_time,
          fr.end_time,
          currentInterviewerId,
          form.candidate_id,
        );
        if (conflict) {
          if (form.exam_type === "MULTI_SESSION") {
            e.timeframes = conflict.message;
          } else {
            e.start_time = conflict.message;
          }
          setConflictModal(conflict);
          break;
        }
      }
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const setStartTime = (val) => {
    const conflict = findGlobalConflictInSchedules(existingSchedules, form.date, val, form.end_time, currentInterviewerId, form.candidate_id);
    if (conflict) {
      setConflictModal(conflict);
      setErrors((prev) => ({ ...prev, start_time: conflict.message }));
      return;
    }
    setForm((prev) => ({ ...prev, start_time: val, duration_minutes: calculateDuration(val, prev.end_time) }));
    setErrors((prev) => ({
      ...prev,
      start_time: form.date === todayStr() && val && val < nowTimeStr() ? "Cannot be in the past" : undefined,
      end_time: form.end_time && val && form.end_time <= val ? "End must be after start" : undefined,
    }));
  };

  const setEndTime = (val) => {
    const conflict = findGlobalConflictInSchedules(existingSchedules, form.date, form.start_time, val, currentInterviewerId, form.candidate_id);
    if (conflict) {
      setConflictModal(conflict);
      setErrors((prev) => ({ ...prev, end_time: conflict.message }));
      return;
    }
    setForm((prev) => ({ ...prev, end_time: val, duration_minutes: calculateDuration(prev.start_time, val) }));
    setErrors((prev) => ({
      ...prev,
      end_time: form.start_time && val && val <= form.start_time ? "End must be after start" : undefined,
    }));
  };

  const setExamType = (examType) => {
    setForm((previous) => ({
      ...previous,
      exam_type: examType,
      timeframes:
        previous.timeframes?.length
          ? previous.timeframes
          : [{ date: "", start_time: "", end_time: "" }],
    }));
    setErrors((previous) => ({ ...previous, timeframes: undefined }));
  };
  const updateTimeframe = (index, key, value) => {
    let nextTimeframes = form.timeframes.map((frame, frameIndex) =>
      frameIndex === index ? { ...frame, [key]: value } : frame
    );

    if (index === 0) {
      const baseDuration = timeframeDuration(nextTimeframes[0]);
      nextTimeframes = nextTimeframes.map((frame, frameIndex) => {
        if (frameIndex === 0) return frame;
        return {
          ...frame,
          end_time: frame.start_time && baseDuration > 0
            ? addMinutesToTime(frame.start_time, baseDuration)
            : "",
        };
      });
    } else if (key === "start_time") {
      const baseDuration = timeframeDuration(nextTimeframes[0]);
      nextTimeframes[index] = {
        ...nextTimeframes[index],
        end_time: baseDuration > 0 ? addMinutesToTime(value, baseDuration) : "",
      };
    }

    for (const tf of nextTimeframes) {
      const conflict = findGlobalConflictInSchedules(
        existingSchedules,
        tf.date,
        tf.start_time,
        tf.end_time,
        currentInterviewerId,
        form.candidate_id,
      );
      if (conflict) {
        setConflictModal(conflict);
        setErrors((previous) => ({ ...previous, timeframes: conflict.message }));
        return;
      }
    }

    if (key === "date" && value) {
      setTimetableDate(value);
    }

    setForm((previous) => ({
      ...previous,
      timeframes: nextTimeframes,
      duration_minutes: timeframeDuration(nextTimeframes[0]),
    }));
    setErrors((previous) => ({ ...previous, timeframes: undefined }));
  };
  const addTimeframe = () => {
    setForm((previous) =>
      previous.timeframes.length >= 4
        ? previous
        : {
            ...previous,
            timeframes: [
              ...previous.timeframes,
              { date: "", start_time: "", end_time: "" },
            ],
          }
    );
  };
  const removeTimeframe = (index) => {
    setForm((previous) => {
      if (previous.timeframes.length <= 1) return previous;
      const timeframes = previous.timeframes.filter((_, frameIndex) => frameIndex !== index);
      return {
        ...previous,
        timeframes,
        duration_minutes: timeframeDuration(timeframes[0]),
      };
    });
  };
  const normalizeWebsiteUrl = (value) => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "";
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    try {
      return new URL(withProtocol).toString();
    } catch {
      return "";
    }
  };

  const websiteHost = (value) => {
    try {
      return new URL(normalizeWebsiteUrl(value)).hostname.replace(/^www\./i, "");
    } catch {
      return value;
    }
  };

  const capturePreview = async (url) => {
    if (!window.electronAPI?.captureWebsitePreview) {
      setWebsitePreviews((prev) => ({
        ...prev,
        [url]: { error: "Preview is available only in the Electron application." },
      }));
      return;
    }

    setPreviewLoading((prev) => ({ ...prev, [url]: true }));

    try {
      const result = await window.electronAPI.captureWebsitePreview(url);
      if (!result?.success || !result?.dataUrl) {
        throw new Error(result?.error || "Unable to capture website preview");
      }

      setWebsitePreviews((prev) => ({
        ...prev,
        [url]: {
          dataUrl: result.dataUrl,
          title: result.title,
          finalUrl: result.finalUrl,
          error: "",
        },
      }));
    } catch (error) {
      setWebsitePreviews((prev) => ({
        ...prev,
        [url]: {
          error: error?.message || "Unable to capture website preview",
        },
      }));
    } finally {
      setPreviewLoading((prev) => ({ ...prev, [url]: false }));
    }
  };

  const addWebsite = () => {
    const url = normalizeWebsiteUrl(websiteInput);
    if (!url) {
      setErrors((prev) => ({ ...prev, websites: "Enter a valid website address" }));
      return;
    }

    if (!form.allowed_websites.includes(url)) {
      set("allowed_websites", [...form.allowed_websites, url]);
    }

    setErrors((prev) => ({ ...prev, websites: undefined }));
    setWebsiteInput("");
    capturePreview(url);
  };

  const removeWebsite = (url) => {
    set("allowed_websites", form.allowed_websites.filter((w) => w !== url));
    setWebsitePreviews((prev) => {
      const next = { ...prev };
      delete next[url];
      return next;
    });
    setPreviewLoading((prev) => {
      const next = { ...prev };
      delete next[url];
      return next;
    });
  };

  const selectExistingInterview = (iv) => {
    if (
      form.candidate_id &&
      (iv.assigned_candidate_ids || []).includes(form.candidate_id)
    ) {
      setErrors((prev) => ({
        ...prev,
        name: `This candidate is already assigned to "${iv.name}". Choose another interview or create a new one.`,
      }));
      return;
    }
    setSelectedExistingInterview(iv);
    setInterviewPickerOpen(false);
    const websites =
      iv.interview_mode === "NATIVE_LIVE"
        ? []
        : Array.isArray(iv.allowed_websites)
          ? [...iv.allowed_websites]
          : [];
    // Auto-fill shared interview details, but do NOT auto-fill exam_type or date/time slots
    setForm((prev) => ({
      ...prev,
      name: iv.name || "",
      description: iv.description || "",
      interview_mode: iv.interview_mode || "EXTERNAL",
      allowed_websites: websites,
      instructions: iv.instructions || "",
      violation_threshold: Number(iv.violation_threshold) || 10,
    }));
    setErrors((prev) => ({
      ...prev,
      name: undefined,
      websites: undefined,
      submit: undefined,
    }));
    if (iv.interview_mode !== "NATIVE_LIVE") {
      websites.forEach((url) => {
        if (!websitePreviews[url] && !previewLoading[url]) {
          capturePreview(url);
        }
      });
    }
  };

  const clearExistingInterview = () => {
    setSelectedExistingInterview(null);
    setForm((prev) => ({
      ...prev,
      name: "",
      description: "",
      interview_mode: "EXTERNAL",
      allowed_websites: [],
      instructions: "",
      violation_threshold: 10,
    }));
    setWebsitePreviews({});
    setPreviewLoading({});
  };

  const handleTimetableSlotClick = (dateStr, startMin, endMin) => {
    if (!form.candidate_id) {
      setErrors((prev) => ({
        ...prev,
        candidate_id: "Choose a candidate first before selecting a time slot.",
      }));
      return;
    }
    const startTime = minutesToHHMM(startMin);
    const endTime = minutesToHHMM(endMin);
    const conflict = findGlobalConflictInSchedules(existingSchedules, dateStr, startTime, endTime, currentInterviewerId, form.candidate_id);
    if (conflict) {
      setConflictModal(conflict);
      return;
    }

    if (form.exam_type === "SINGLE_SESSION") {
      setForm((prev) => ({
        ...prev,
        date: dateStr,
        start_time: startTime,
        end_time: endTime,
        duration_minutes: endMin - startMin,
      }));
      setErrors((prev) => ({
        ...prev,
        date: undefined,
        start_time: undefined,
        end_time: undefined,
        duration_minutes: undefined,
      }));
      return;
    }

    // Multi-session mode: toggle off if already chosen, else fill first empty row or append up to 4
    const existingIdx = (form.timeframes || []).findIndex(
      (f) => f.date === dateStr && f.start_time === startTime && f.end_time === endTime,
    );
    if (existingIdx >= 0) {
      if (form.timeframes.length === 1) {
        setForm((prev) => ({
          ...prev,
          timeframes: [{ date: "", start_time: "", end_time: "" }],
          duration_minutes: 0,
        }));
      } else {
        removeTimeframe(existingIdx);
      }
      return;
    }

    const candidateFrame = { date: dateStr, start_time: startTime, end_time: endTime };
    for (const existingFrame of form.timeframes || []) {
      if (intervalsOverlap(existingFrame, candidateFrame)) {
        setErrors((prev) => ({
          ...prev,
          timeframes: "This slot overlaps with another timeframe you already selected.",
        }));
        return;
      }
    }

    const emptyIdx = (form.timeframes || []).findIndex(
      (f) => !f.date || !f.start_time || !f.end_time,
    );
    if (emptyIdx >= 0) {
      const next = form.timeframes.map((f, idx) => (idx === emptyIdx ? candidateFrame : f));
      setForm((prev) => ({
        ...prev,
        timeframes: next,
        duration_minutes: timeframeDuration(next[0]),
      }));
      setErrors((prev) => ({ ...prev, timeframes: undefined, duration_minutes: undefined }));
      return;
    }

    if (form.timeframes.length >= 4) {
      setErrors((prev) => ({
        ...prev,
        timeframes: "Maximum of 4 timeframes already selected. Remove one to pick another slot.",
      }));
      return;
    }

    const next = [...form.timeframes, candidateFrame];
    setForm((prev) => ({
      ...prev,
      timeframes: next,
      duration_minutes: timeframeDuration(next[0]),
    }));
    setErrors((prev) => ({ ...prev, timeframes: undefined, duration_minutes: undefined }));
  };

  const handleSave = async (status = "Published") => {
    if (!validate()) return;
    setLoading(true);
    try {
      const selectedGroup = candidateGroups.find((g) =>
        g.candidates.some((c) => c.id === form.candidate_id),
      );
      const selectedCandidateObj = selectedGroup?.candidates.find(
        (c) => c.id === form.candidate_id,
      );
      const res = await axios.post(
        `${API}/api/interviews/exam-style`,
        {
          ...form,
          existing_interview_id: selectedExistingInterview?.interview_id || undefined,
          candidate_id: form.candidate_id,
          candidate_ids: [form.candidate_id],
          project_id: selectedCandidateObj?.projectId || selectedGroup?.projectId || null,
          project_name: selectedCandidateObj?.projectName || selectedGroup?.projectName || "",
          duration_minutes:
            form.exam_type === "MULTI_SESSION"
              ? timeframeDuration(form.timeframes[0])
              : calculateDuration(form.start_time, form.end_time),
          stop_mode: "MANUAL",
          session_stop_mode: "MANUAL",
          examiner_id: user.user_id,
          allowed_websites: form.interview_mode === "NATIVE_LIVE" ? [] : form.allowed_websites,
          status,
        },
        { headers }
      );
      setSaved(true);
      redirectTimerRef.current = window.setTimeout(() => onCreated?.(res.data), 1200);
    } catch (e) {
      const detail = e.response?.data?.detail || "Failed to create interview";
      setErrors({ submit: detail });
      if (e.response?.status === 409 && String(detail).toLowerCase().includes("has been assigned")) {
        setConflictModal({ message: detail });
      }
    } finally {
      setLoading(false);
    }
  };

  const globalStyle = (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
      @keyframes spin { to { transform: rotate(360deg); } }
      @keyframes popIn { 0% { opacity: 0; transform: scale(0.5); } 70% { opacity: 1; transform: scale(1.12); } 100% { opacity: 1; transform: scale(1); } }
      @keyframes pickerIn { from { opacity: 0; transform: translateY(-8px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes ringPulse { 0% { transform: scale(0.9); opacity: 0.7; } 100% { transform: scale(1.7); opacity: 0; } }
      @keyframes cardEnter { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes gradientShift { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
      @keyframes driftFloat {
        0%, 100% { transform: translate(0, 0) scale(1); }
        33%      { transform: translate(22px, -18px) scale(1.04); }
        66%      { transform: translate(-16px, 20px) scale(0.97); }
      }
      @keyframes bubbleRise {
        0%   { transform: translate(0, 0) scale(1); opacity: 0.55; }
        50%  { transform: translate(8px, -30px) scale(1.08); opacity: 0.9; }
        100% { transform: translate(-4px, -60px) scale(0.94); opacity: 0.4; }
      }
      ::-webkit-scrollbar { width: 8px; height: 8px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: ${t.borderStrong}; border-radius: 999px; }
      ::-webkit-scrollbar-thumb:hover { background: ${t.accent}; }
      .wheel-scroll::-webkit-scrollbar { display: none; width: 0; height: 0; }
      .create-exam-page-scroll { scrollbar-width: thin; scrollbar-color: ${t.accent} ${t.surfaceGlass}; }
      .create-exam-page-scroll::-webkit-scrollbar { width: 9px; }
      .create-exam-page-scroll::-webkit-scrollbar-track { background: ${t.surfaceGlass}; border-radius: 999px; margin: 8px 0; }
      .create-exam-page-scroll::-webkit-scrollbar-thumb { background: ${t.accent}; border-radius: 999px; border: 2px solid ${t.canvas}; }
      .create-exam-page-scroll::-webkit-scrollbar-thumb:hover { background: ${t.accent2}; }
      button, a, input, textarea { transition: background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease, opacity 0.2s ease; }
      input::placeholder, textarea::placeholder { color: ${t.textMuted}; opacity: 0.8; }
    `}</style>
  );

  if (saved) {
    return (
      <div style={{ height: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: t.canvas, backgroundImage: t.canvasTint, color: t.textPrimary, fontFamily: "'Inter', sans-serif", transition: "background 0.7s ease, color 0.6s ease", position: "relative" }}>
        {globalStyle}
        <AnimatedBackground theme={theme} />
        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ position: "relative", width: 100, height: 100, marginBottom: 24 }}>
            <span style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px solid ${t.success}`, opacity: 0.55, animation: "ringPulse 2s ease-out infinite" }} />
            <span style={{ position: "absolute", inset: 0, borderRadius: "50%", border: `2px solid ${t.success}`, opacity: 0.35, animation: "ringPulse 2s ease-out 0.7s infinite" }} />
            <div style={{ position: "absolute", inset: 12, borderRadius: "50%", background: t.successGradient, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: t.glowSuccess, animation: "popIn 0.5s cubic-bezier(0.68, -0.55, 0.27, 1.55)" }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
            </div>
          </div>
          <h2 style={{ fontSize: 24, fontWeight: 700, fontFamily: "'Space Grotesk', sans-serif", letterSpacing: -0.4, margin: 0, color: t.textPrimary }}>{selectedExistingInterview ? "Candidate Assigned to Interview" : "Interview Created"}</h2>
          <p style={{ color: t.textSecondary, marginTop: 8, fontSize: 14 }}>Redirecting to interview list...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: t.canvas,
        backgroundImage: t.canvasTint,
        color: t.textPrimary,
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        transition: "background 0.7s ease, color 0.6s ease",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {globalStyle}
      <AnimatedBackground theme={theme} />

      <header
        style={{
          minHeight: 60,
          background: t.surface,
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          borderBottom: `1px solid ${t.border}`,
          display: "flex",
          alignItems: "center",
          padding: "0 22px",
          gap: 14,
          flexShrink: 0,
          position: "relative",
          zIndex: 10,
          transition: "background 0.55s ease, border-color 0.5s ease",
        }}
      >
        <BackButton theme={theme} onClick={onBack} />
        <div style={{ width: 1, height: 22, background: t.borderStrong }} />
        <span style={{ fontWeight: 700, fontSize: 15.5, color: t.textPrimary, fontFamily: "'Space Grotesk', sans-serif", letterSpacing: -0.2 }}>
          Create New Interview
        </span>
        <div style={{ marginLeft: "auto" }}>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      <div
        className="create-exam-page-scroll"
        style={{
          flex: 1,
          minHeight: 0,
          padding: "18px 22px 30px",
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
          overflowX: "hidden",
          scrollBehavior: "smooth",
          scrollbarGutter: "stable",
        }}
      >
        {errors.submit && (
          <div style={{ background: t.dangerBg, border: `1px solid ${t.danger}66`, borderRadius: 10, padding: "10px 14px", color: t.danger, fontSize: 13, marginBottom: 14, display: "flex", gap: 9, alignItems: "center", flexShrink: 0, fontWeight: 600 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
            <span>{errors.submit}</span>
          </div>
        )}

        <div
          style={{
            flex: "0 0 auto",
            minHeight: "max-content",
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
            gridTemplateRows: "auto auto",
            gap: 16,
            maxWidth: 1180,
            width: "100%",
            margin: "0 auto",
            animation: "cardEnter 0.5s ease",
          }}
        >
          <SectionCard theme={theme} style={{ gridRow: "1 / 2", overflow: "visible", display: "flex", flexDirection: "column", position: "relative", zIndex: 30 }} title={<SectionHeading theme={theme}>Basic Information</SectionHeading>}>
            <div style={{ overflowY: "visible", paddingRight: 6, flex: 1, minHeight: 0 }}>
              <Field label="Choose Candidate *" error={errors.candidate_id} theme={theme} hint="Each interview is created for one candidate only, grouped by their assigned project.">
                <div ref={candidatePickerRef} style={{ position: "relative", zIndex: 120 }}>
                  {(() => {
                    let selectedInfo = null;
                    for (const grp of candidateGroups) {
                      const found = grp.candidates.find((c) => c.id === form.candidate_id);
                      if (found) {
                        selectedInfo = { ...found, groupName: grp.projectName };
                        break;
                      }
                    }

                    const q = candidateSearch.trim().toLowerCase();
                    const filteredGroups = candidateGroups
                      .map((grp) => {
                        const groupMatches = q && grp.projectName.toLowerCase().includes(q);
                        const matchingCandidates = q
                          ? groupMatches
                            ? grp.candidates
                            : grp.candidates.filter(
                                (c) =>
                                  c.name.toLowerCase().includes(q) ||
                                  c.id.toLowerCase().includes(q) ||
                                  c.email.toLowerCase().includes(q),
                              )
                          : grp.candidates;
                        return { ...grp, candidates: matchingCandidates };
                      })
                      .filter((grp) => grp.candidates.length > 0);

                    return (
                      <>
                        <button
                          type="button"
                          aria-haspopup="listbox"
                          aria-expanded={candidatePickerOpen}
                          onClick={() => setCandidatePickerOpen((open) => !open)}
                          style={{
                            ...inputStyle("candidate_id"),
                            minHeight: 46,
                            padding: "6px 12px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 12,
                            cursor: "pointer",
                            opacity: 1,
                            borderColor: candidatePickerOpen ? t.accent : errors.candidate_id ? t.danger : t.border,
                            boxShadow: candidatePickerOpen ? `0 0 0 3px ${t.accentSoft}` : "none",
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 9, minWidth: 0, textAlign: "left" }}>
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={selectedInfo ? t.accent : t.textMuted} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                              <circle cx="12" cy="7" r="4" />
                            </svg>
                            {selectedInfo ? (
                              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                <strong style={{ color: t.textPrimary, fontWeight: 700 }}>{selectedInfo.name}</strong>
                                <span style={{ color: t.textMuted, fontSize: 11.5, marginLeft: 6 }}>({selectedInfo.id})</span>
                                <span style={{ color: t.accent, fontSize: 11, fontWeight: 700, marginLeft: 8 }}>· {selectedInfo.groupName}</span>
                              </span>
                            ) : (
                              <span style={{ color: t.textMuted }}>
                                {candidatesLoading ? "Loading candidates by project..." : "Choose one candidate"}
                              </span>
                            )}
                          </span>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transform: candidatePickerOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform .22s ease" }}>
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </button>

                        {candidatePickerOpen ? (
                          <div
                            role="listbox"
                            aria-label="Choose candidate grouped by project"
                            style={{
                              position: "absolute",
                              top: "calc(100% + 7px)",
                              left: 0,
                              right: 0,
                              zIndex: 1400,
                              maxHeight: 310,
                              display: "flex",
                              flexDirection: "column",
                              padding: 8,
                              borderRadius: 12,
                              background: t.surfaceElevated,
                              backdropFilter: "blur(22px)",
                              WebkitBackdropFilter: "blur(22px)",
                              border: `1px solid ${t.borderStrong}`,
                              boxShadow: t.name === "dark" ? "0 22px 52px rgba(0,0,0,.58)" : "0 22px 52px rgba(20,28,60,.2)",
                              animation: "pickerIn .2s ease",
                            }}
                          >
                            <input
                              value={candidateSearch}
                              onChange={(e) => setCandidateSearch(e.target.value)}
                              placeholder="Filter by project, candidate name, or ID..."
                              style={{
                                ...inputStyle("cand_search"),
                                padding: "8px 10px",
                                fontSize: 12.5,
                                marginBottom: 8,
                              }}
                            />

                            <div style={{ overflowY: "auto", maxHeight: 235, display: "flex", flexDirection: "column", gap: 8, paddingRight: 2 }}>
                              {filteredGroups.length === 0 ? (
                                <div style={{ padding: "14px 10px", fontSize: 12, color: t.textMuted, textAlign: "center" }}>
                                  No temporary candidates found.
                                </div>
                              ) : (
                                filteredGroups.map((grp) => (
                                  <div key={grp.projectName}>
                                    <div
                                      style={{
                                        padding: "4px 8px",
                                        fontSize: 10,
                                        fontWeight: 800,
                                        letterSpacing: 0.7,
                                        textTransform: "uppercase",
                                        color: t.accent,
                                        background: t.accentSoft,
                                        borderRadius: 7,
                                        marginBottom: 4,
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                      }}
                                    >
                                      <span>{grp.projectName}</span>
                                      <span>{grp.candidates.length}</span>
                                    </div>

                                    {grp.candidates.map((cand) => {
                                      const active = String(form.candidate_id) === String(cand.id);
                                      return (
                                        <button
                                          key={cand.id}
                                          type="button"
                                          role="option"
                                          aria-selected={active}
                                          onClick={() => {
                                            set("candidate_id", cand.id);
                                            const alreadyInSelectedIv =
                                              selectedExistingInterview &&
                                              (selectedExistingInterview.assigned_candidate_ids || []).includes(cand.id);
                                            if (alreadyInSelectedIv) {
                                              const prevName = selectedExistingInterview.name;
                                              setSelectedExistingInterview(null);
                                              setForm((prev) => ({
                                                ...prev,
                                                candidate_id: cand.id,
                                                name: "",
                                                description: "",
                                                interview_mode: "EXTERNAL",
                                                allowed_websites: [],
                                                instructions: "",
                                                violation_threshold: 10,
                                              }));
                                              setWebsitePreviews({});
                                              setPreviewLoading({});
                                              setErrors((current) => ({
                                                ...current,
                                                candidate_id: undefined,
                                                name: `${cand.name} is already assigned to "${prevName}". Please pick a different interview or create a new one.`,
                                              }));
                                            } else {
                                              setErrors((current) => ({ ...current, candidate_id: undefined, name: undefined }));
                                            }
                                            setCandidatePickerOpen(false);
                                            const framesToCheck =
                                              form.exam_type === "MULTI_SESSION"
                                                ? form.timeframes || []
                                                : [{ date: form.date, start_time: form.start_time, end_time: form.end_time }];
                                            for (const fr of framesToCheck) {
                                              const conflict = findGlobalConflictInSchedules(
                                                existingSchedules,
                                                fr.date,
                                                fr.start_time,
                                                fr.end_time,
                                                currentInterviewerId,
                                                cand.id,
                                              );
                                              if (conflict) {
                                                setConflictModal(conflict);
                                                setErrors((current) => ({
                                                  ...current,
                                                  ...(form.exam_type === "MULTI_SESSION"
                                                    ? { timeframes: conflict.message }
                                                    : { start_time: conflict.message }),
                                                }));
                                                break;
                                              }
                                            }
                                          }}
                                          style={{
                                            width: "100%",
                                            minHeight: 40,
                                            padding: "6px 10px",
                                            border: 0,
                                            borderRadius: 9,
                                            background: active ? t.accentSoft : "transparent",
                                            color: active ? t.accent : t.textSecondary,
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: 10,
                                            cursor: "pointer",
                                            textAlign: "left",
                                            fontFamily: "'Inter', sans-serif",
                                            fontSize: 12.5,
                                            fontWeight: active ? 800 : 600,
                                          }}
                                          onMouseEnter={(event) => {
                                            if (!active) event.currentTarget.style.background = t.surfaceGlassHover;
                                          }}
                                          onMouseLeave={(event) => {
                                            if (!active) event.currentTarget.style.background = "transparent";
                                          }}
                                        >
                                          <div style={{ minWidth: 0 }}>
                                            <div style={{ color: active ? t.accent : t.textPrimary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                              {cand.name}
                                            </div>
                                            <div style={{ fontSize: 10.5, color: t.textMuted, fontFamily: "'JetBrains Mono', monospace" }}>
                                              {cand.id}{cand.email ? ` · ${cand.email}` : ""}
                                            </div>
                                          </div>
                                          {active ? <span style={{ color: t.accent, fontSize: 15 }}>✓</span> : null}
                                        </button>
                                      );
                                    })}
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        ) : null}
                      </>
                    );
                  })()}
                </div>
              </Field>

              <Field
                label="Interview Name *"
                error={errors.name}
                theme={theme}
                hint={
                  selectedExistingInterview
                    ? `Using existing interview (${selectedExistingInterview.interview_id}). Details auto-filled — choose Single/Multi session and date/time below.`
                    : "Click to select an existing interview (auto-fills details) or type a new interview name."
                }
              >
                <div ref={interviewPickerRef} style={{ position: "relative", zIndex: 110 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <div style={{ position: "relative", flex: 1 }}>
                      <input
                        value={form.name}
                        onFocus={() => {
                          setFocusField("name");
                          setInterviewPickerOpen(true);
                        }}
                        onBlur={() => setFocusField("")}
                        onClick={() => setInterviewPickerOpen(true)}
                        onChange={(e) => {
                          const val = e.target.value;
                          set("name", val);
                          if (selectedExistingInterview && val !== selectedExistingInterview.name) {
                            setSelectedExistingInterview(null);
                          }
                          setInterviewPickerOpen(true);
                        }}
                        placeholder="Type new name or click to pick an existing interview..."
                        style={{
                          ...inputStyle("name"),
                          paddingRight: 34,
                          borderColor: selectedExistingInterview
                            ? t.success
                            : focusField === "name" || interviewPickerOpen
                              ? t.accent
                              : errors.name
                                ? t.danger
                                : t.border,
                        }}
                      />
                      <button
                        type="button"
                        aria-label="Toggle existing interviews list"
                        onClick={() => setInterviewPickerOpen((open) => !open)}
                        style={{
                          position: "absolute",
                          right: 6,
                          top: "50%",
                          transform: "translateY(-50%)",
                          width: 24,
                          height: 24,
                          border: "none",
                          background: "transparent",
                          color: t.textMuted,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: 0,
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: interviewPickerOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform .2s ease" }}>
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    </div>
                    {selectedExistingInterview ? (
                      <button
                        type="button"
                        onClick={clearExistingInterview}
                        title="Switch back to creating a new interview"
                        style={{
                          padding: "8px 11px",
                          fontSize: 11.5,
                          fontWeight: 700,
                          borderRadius: 9,
                          border: `1px solid ${t.borderStrong}`,
                          background: t.surfaceGlass,
                          color: t.textSecondary,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                          flexShrink: 0,
                        }}
                      >
                        + New
                      </button>
                    ) : null}
                  </div>

                  {selectedExistingInterview ? (
                    <div
                      style={{
                        marginTop: 7,
                        padding: "6px 10px",
                        borderRadius: 8,
                        background: t.successBg,
                        border: `1px solid ${t.success}55`,
                        color: t.success,
                        fontSize: 11.5,
                        fontWeight: 700,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <span>
                        Existing Interview Linked · {selectedExistingInterview.interview_id} ({selectedExistingInterview.interview_mode === "NATIVE_LIVE" ? "Native Live" : `${(selectedExistingInterview.allowed_websites || []).length} website(s)`})
                      </span>
                    </div>
                  ) : null}

                  {interviewPickerOpen ? (
                    <div
                      role="listbox"
                      aria-label="Create new or choose existing interview"
                      style={{
                        position: "absolute",
                        top: "calc(100% + 6px)",
                        left: 0,
                        right: 0,
                        zIndex: 1350,
                        maxHeight: 280,
                        overflowY: "auto",
                        padding: 8,
                        borderRadius: 12,
                        background: t.surfaceElevated,
                        backdropFilter: "blur(22px)",
                        WebkitBackdropFilter: "blur(22px)",
                        border: `1px solid ${t.borderStrong}`,
                        boxShadow: t.name === "dark" ? "0 22px 52px rgba(0,0,0,.58)" : "0 22px 52px rgba(20,28,60,.2)",
                        animation: "pickerIn .2s ease",
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExistingInterview(null);
                          setInterviewPickerOpen(false);
                        }}
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: 9,
                          border: `1px dashed ${t.borderAccent}`,
                          background: !selectedExistingInterview ? t.accentSoft : "transparent",
                          color: t.accent,
                          textAlign: "left",
                          cursor: "pointer",
                          fontSize: 12.5,
                          fontWeight: 700,
                          fontFamily: "'Inter', sans-serif",
                        }}
                      >
                        + Create new interview{form.name.trim() && !selectedExistingInterview ? `: "${form.name.trim()}"` : ""}
                      </button>

                      {existingInterviews.length > 0 ? (
                        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 0.7, textTransform: "uppercase", color: t.textMuted, padding: "6px 8px 2px" }}>
                          Or reuse an existing interview ({existingInterviews.length})
                        </div>
                      ) : (
                        <div style={{ padding: "8px 10px", fontSize: 11.5, color: t.textMuted }}>
                          No existing interviews created yet. Type a name above to create your first interview.
                        </div>
                      )}

                      {existingInterviews
                        .filter((iv) => {
                          const q = form.name.trim().toLowerCase();
                          if (!q || (selectedExistingInterview && selectedExistingInterview.interview_id === iv.interview_id)) {
                            return true;
                          }
                          return (
                            iv.name.toLowerCase().includes(q) ||
                            iv.interview_id.toLowerCase().includes(q)
                          );
                        })
                        .map((iv) => {
                          const isSelected = selectedExistingInterview?.interview_id === iv.interview_id;
                          const alreadyHasCandidate =
                            form.candidate_id && (iv.assigned_candidate_ids || []).includes(form.candidate_id);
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
                                if (!alreadyHasCandidate) selectExistingInterview(iv);
                              }}
                              style={{
                                width: "100%",
                                padding: "8px 10px",
                                borderRadius: 9,
                                border: 0,
                                background: isSelected
                                  ? t.accentSoft
                                  : alreadyHasCandidate
                                    ? t.surfaceGlass
                                    : "transparent",
                                color: isSelected
                                  ? t.accent
                                  : alreadyHasCandidate
                                    ? t.textMuted
                                    : t.textPrimary,
                                textAlign: "left",
                                cursor: alreadyHasCandidate ? "not-allowed" : "pointer",
                                opacity: alreadyHasCandidate ? 0.52 : 1,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 10,
                                fontFamily: "'Inter', sans-serif",
                              }}
                              onMouseEnter={(e) => {
                                if (!isSelected && !alreadyHasCandidate) {
                                  e.currentTarget.style.background = t.surfaceGlassHover;
                                }
                              }}
                              onMouseLeave={(e) => {
                                if (!isSelected && !alreadyHasCandidate) {
                                  e.currentTarget.style.background = "transparent";
                                }
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                  {iv.name}
                                </div>
                                <div style={{ fontSize: 10.5, color: t.textMuted, marginTop: 2 }}>
                                  {iv.interview_id} · {iv.interview_mode === "NATIVE_LIVE" ? "Native Live" : `${(iv.allowed_websites || []).length} website(s)`} · {iv.candidate_count || 0} candidate(s)
                                </div>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                                {alreadyHasCandidate ? (
                                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 999, background: t.dangerBg, color: t.danger }}>
                                    Already assigned
                                  </span>
                                ) : null}
                                {isSelected ? <span style={{ color: t.accent, fontSize: 14, fontWeight: 800 }}>✓</span> : null}
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  ) : null}
                </div>
              </Field>

              <Field label="Description" theme={theme}>
                <textarea value={form.description} onChange={(e) => set("description", e.target.value)} onFocus={() => setFocusField("description")} onBlur={() => setFocusField("")} rows={3} placeholder="Brief description of this interview..." style={{ ...inputStyle("description"), resize: "none", lineHeight: 1.55 }} />
              </Field>

              <Field label="Interview Type *" theme={theme}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {["SINGLE_SESSION", "MULTI_SESSION"].map((type) => {
                    const selected = form.exam_type === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setExamType(type)}
                        style={{
                          padding: "11px 12px",
                          borderRadius: 11,
                          border: `1px solid ${selected ? t.borderAccent : t.border}`,
                          background: selected ? t.accentSoft : t.inputBg,
                          color: selected ? t.accent : t.textSecondary,
                          textAlign: "left",
                          cursor: "pointer",
                          fontFamily: "'Inter', sans-serif",
                          fontWeight: 700,
                        }}
                      >
                        {type === "SINGLE_SESSION" ? "Single-Session Interview" : "Multi-Session Interview"}
                        <div style={{ marginTop: 4, fontSize: 10.5, fontWeight: 500, color: t.textMuted, lineHeight: 1.4 }}>
                          {type === "SINGLE_SESSION"
                            ? "One interviewer-controlled session."
                            : "Multiple interviewer-controlled sessions; each candidate attends once."}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Field>
              {form.exam_type === "SINGLE_SESSION" ? (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                  <Field label="Date *" error={errors.date} theme={theme}>
                    <DatePicker
                      theme={theme}
                      value={form.date}
                      minDate={todayStr()}
                      onChange={(val) => {
                        if (val) setTimetableDate(val);
                        const conflict = findGlobalConflictInSchedules(existingSchedules, val, form.start_time, form.end_time, currentInterviewerId, form.candidate_id);
                        if (conflict) {
                          setConflictModal(conflict);
                          setErrors((prev) => ({ ...prev, start_time: conflict.message }));
                        }
                        set("date", val);
                        setErrors((prev) => ({ ...prev, date: val && val < todayStr() ? "Cannot be in the past" : undefined, start_time: conflict ? conflict.message : val === todayStr() && form.start_time && form.start_time < nowTimeStr() ? "Cannot be in the past" : undefined }));
                      }}
                    />
                  </Field>
                  <Field label="Start *" error={errors.start_time} theme={theme}>
                    <WheelTimePicker theme={theme} value={form.start_time} onChange={setStartTime} minValue={form.date === todayStr() ? nowTimeStr() : undefined} />
                  </Field>
                  <Field label="End *" error={errors.end_time} theme={theme}>
                    <WheelTimePicker theme={theme} value={form.end_time} onChange={setEndTime} minValue={form.start_time || undefined} />
                  </Field>
                </div>
              ) : (
                <div style={{ marginBottom: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <div style={{ fontSize: 11.5, color: t.label, fontWeight: 700, letterSpacing: 0.5, textTransform: "uppercase" }}>
                      Available Timeframes *
                    </div>
                    <span style={{ fontSize: 10.5, color: t.textMuted }}>{form.timeframes.length}/4</span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    {form.timeframes.map((frame, index) => (
                      <div key={`timeframe-${index}`} style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr auto", gap: 8, alignItems: "end", padding: 10, borderRadius: 12, border: `1px solid ${t.border}`, background: t.surfaceGlass }}>
                        <Field label={`Date ${index + 1}`} theme={theme}>
                          <DatePicker theme={theme} value={frame.date} minDate={todayStr()} onChange={(value) => updateTimeframe(index, "date", value)} />
                        </Field>
                        <Field label="Start" theme={theme}>
                          <WheelTimePicker theme={theme} value={frame.start_time} onChange={(value) => updateTimeframe(index, "start_time", value)} minValue={frame.date === todayStr() ? nowTimeStr() : undefined} />
                        </Field>
                        <Field label={index === 0 ? "End" : "End (Auto)"} theme={theme}>
                          {index === 0 ? (
                            <WheelTimePicker theme={theme} value={frame.end_time} onChange={(value) => updateTimeframe(index, "end_time", value)} minValue={frame.start_time || undefined} />
                          ) : (
                            <div
                              title={frame.end_time ? "Calculated from Timeframe 1 duration" : "Set Timeframe 1 duration and choose a start time"}
                              style={{
                                minHeight: 36,
                                boxSizing: "border-box",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 8,
                                padding: "9px 12px",
                                borderRadius: 9,
                                border: `1px solid ${t.border}`,
                                background: t.inputReadonly,
                                color: frame.end_time ? t.textPrimary : t.textMuted,
                                fontSize: 14,
                                fontFamily: frame.end_time ? "'Space Grotesk', sans-serif" : "'Inter', sans-serif",
                                fontWeight: frame.end_time ? 700 : 400,
                                cursor: "not-allowed",
                              }}
                            >
                              <span>{frame.end_time ? formatDisplay(frame.end_time) : "Auto-calculated"}</span>
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={t.textMuted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                              </svg>
                            </div>
                          )}
                        </Field>
                        <div style={{ display: "flex", gap: 6, paddingBottom: 14 }}>
                          {index === form.timeframes.length - 1 && form.timeframes.length < 4 ? (
                            <button type="button" title="Add timeframe" onClick={addTimeframe} style={{ width: 34, height: 34, borderRadius: 9, border: `1px solid ${t.borderAccent}`, background: t.accentSoft, color: t.accent, fontSize: 20, cursor: "pointer" }}>+</button>
                          ) : null}
                          {form.timeframes.length > 1 ? (
                            <button type="button" title="Remove timeframe" onClick={() => removeTimeframe(index)} style={{ width: 34, height: 34, borderRadius: 9, border: `1px solid ${t.danger}55`, background: t.dangerBg, color: t.danger, fontSize: 18, cursor: "pointer" }}>×</button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                  {errors.timeframes ? <div style={{ fontSize: 11, color: t.danger, marginTop: 6, fontWeight: 600 }}>{errors.timeframes}</div> : null}
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Field label="Duration (min)" error={errors.duration_minutes} theme={theme} hint={form.exam_type === "MULTI_SESSION" ? "Defined by Timeframe 1 and applied to every session" : "Auto from start & end time"}>
                  <input type="number" value={form.duration_minutes} readOnly tabIndex={-1} style={{ ...inputStyle("duration"), background: t.inputReadonly, cursor: "not-allowed", opacity: 0.9, fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700 }} />
                </Field>
                <Field label="Violation Threshold" error={errors.violation_threshold} theme={theme} hint="Flags interviewer review at this count">
                  <Stepper
                    theme={theme}
                    value={form.violation_threshold}
                    min={1}
                    max={100}
                    onChange={(v) => set("violation_threshold", v)}
                  />
                </Field>
              </div>
            </div>
          </SectionCard>

          <div
            role="button"
            tabIndex={0}
            aria-pressed={form.interview_mode === "NATIVE_LIVE"}
            onClick={() =>
              set(
                "interview_mode",
                form.interview_mode === "NATIVE_LIVE" ? "EXTERNAL" : "NATIVE_LIVE",
              )
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                set(
                  "interview_mode",
                  form.interview_mode === "NATIVE_LIVE" ? "EXTERNAL" : "NATIVE_LIVE",
                );
              }
            }}
            style={{
              gridColumn: "1 / -1",
              padding: "16px 20px",
              borderRadius: 16,
              border: `1px solid ${
                form.interview_mode === "NATIVE_LIVE" ? t.borderAccent : t.border
              }`,
              background:
                form.interview_mode === "NATIVE_LIVE"
                  ? t.accentGradientSoft
                  : t.cardSurface,
              backdropFilter: "blur(18px)",
              WebkitBackdropFilter: "blur(18px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              cursor: "pointer",
              userSelect: "none",
              boxShadow:
                t.name === "light"
                  ? "0 6px 20px rgba(20,28,60,0.06)"
                  : "0 4px 20px rgba(0,0,0,0.10)",
              transition: "background 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 11,
                  background:
                    form.interview_mode === "NATIVE_LIVE" ? t.accentSoft : t.surfaceGlass,
                  border: `1px solid ${
                    form.interview_mode === "NATIVE_LIVE" ? t.borderAccent : t.borderStrong
                  }`,
                  color:
                    form.interview_mode === "NATIVE_LIVE" ? t.accent : t.textSecondary,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M23 7l-7 5 7 5V7z" />
                  <rect x="1" y="5" width="15" height="14" rx="2" />
                </svg>
              </div>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: t.textPrimary,
                    fontFamily: "'Space Grotesk', sans-serif",
                    letterSpacing: -0.2,
                  }}
                >
                  Use 3rdEyeZ360 Native Live Interview
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: t.textMuted,
                    marginTop: 3,
                    lineHeight: 1.45,
                  }}
                >
                  Native mode uses the built-in interview workspace. No external website is required.
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: 0.4,
                  textTransform: "uppercase",
                  color:
                    form.interview_mode === "NATIVE_LIVE" ? t.accent : t.textMuted,
                }}
              >
                {form.interview_mode === "NATIVE_LIVE" ? "Enabled" : "Off"}
              </span>
              <span
                aria-hidden="true"
                style={{
                  position: "relative",
                  width: 46,
                  height: 26,
                  borderRadius: 999,
                  background:
                    form.interview_mode === "NATIVE_LIVE"
                      ? t.accentGradient
                      : t.surfaceGlassHover,
                  border: `1px solid ${
                    form.interview_mode === "NATIVE_LIVE" ? "transparent" : t.borderStrong
                  }`,
                  boxShadow:
                    form.interview_mode === "NATIVE_LIVE" ? t.glowAccent : "none",
                  transition: "background 0.25s ease, box-shadow 0.25s ease",
                  display: "inline-block",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    top: 2,
                    left: form.interview_mode === "NATIVE_LIVE" ? 22 : 2,
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    background: "#ffffff",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.35)",
                    transition: "left 0.25s cubic-bezier(0.2, 0.8, 0.2, 1)",
                  }}
                />
              </span>
            </div>
          </div>

          <div style={{ gridRow: "1 / 2", minHeight: 0, display: "flex", flexDirection: "column", gap: 16, overflow: "hidden" }}>
            <SectionCard
              theme={theme}
              danger={Boolean(errors.websites)}
              style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: "1.25 1 0" }}
              title={<SectionHeading theme={theme} desc="Each added website is captured by Electron Chromium and shown below as a small visual preview.">Allowed Websites *</SectionHeading>}
            >
              {form.interview_mode === "NATIVE_LIVE" ? <p style={{padding:14,color:t.textMuted}}>External website entry is disabled for native interviews.</p> : <div style={{display:"contents"}}>
              {errors.websites && <div style={{ fontSize: 11, color: t.danger, marginBottom: 8, fontWeight: 600 }}>{errors.websites}</div>}

              <div style={{ display: "flex", gap: 8, marginBottom: 12, flexShrink: 0 }}>
                <input
                  value={websiteInput}
                  onChange={(e) => setWebsiteInput(e.target.value)}
                  onFocus={() => setFocusField("web")}
                  onBlur={() => setFocusField("")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addWebsite();
                    }
                  }}
                  placeholder="meet.company.com"
                  style={{ ...inputStyle("web"), flex: 1 }}
                />
                <button type="button" onClick={addWebsite} style={{ padding: "9px 18px", fontSize: 13, fontWeight: 700, borderRadius: 9, background: t.accentGradient, color: "#fff", border: "none", cursor: "pointer", fontFamily: "'Inter', sans-serif", boxShadow: t.glowAccent, flexShrink: 0 }}>
                  Add
                </button>
              </div>

              <div style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingRight: 4 }}>
                {form.allowed_websites.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: t.textMuted, padding: "8px 0" }}>
                    No websites added yet.
                  </div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
                    {form.allowed_websites.map((url) => {
                      const preview = websitePreviews[url];
                      const isLoading = Boolean(previewLoading[url]);

                      return (
                        <div
                          key={url}
                          style={{
                            minWidth: 0,
                            overflow: "hidden",
                            borderRadius: 11,
                            border: `1px solid ${preview?.error ? `${t.danger}66` : t.borderStrong}`,
                            background: t.surfaceGlass,
                          }}
                        >
                          <div style={{ height: 88, position: "relative", overflow: "hidden", background: t.inputReadonly }}>
                            {preview?.dataUrl ? (
                              <img
                                src={preview.dataUrl}
                                alt={`Preview of ${websiteHost(url)}`}
                                style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", display: "block" }}
                              />
                            ) : (
                              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 7, padding: 10, color: preview?.error ? t.danger : t.textMuted, textAlign: "center", fontSize: 10.5 }}>
                                {isLoading ? (
                                  <>
                                    <span style={{ width: 18, height: 18, border: `2px solid ${t.borderStrong}`, borderTopColor: t.accent, borderRadius: "50%", animation: "spin 0.75s linear infinite" }} />
                                    Capturing preview...
                                  </>
                                ) : (
                                  <>
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="4" width="18" height="16" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /></svg>
                                    {preview?.error || "Preview not captured"}
                                  </>
                                )}
                              </div>
                            )}
                          </div>

                          <div style={{ padding: "8px 9px", display: "flex", alignItems: "center", gap: 8, borderTop: `1px solid ${t.border}` }}>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div title={preview?.title || websiteHost(url)} style={{ fontSize: 10.5, fontWeight: 700, color: t.textPrimary, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {preview?.title || websiteHost(url)}
                              </div>
                              <div title={url} style={{ marginTop: 2, fontSize: 9, color: t.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {websiteHost(url)}
                              </div>
                            </div>

                            <button type="button" disabled={isLoading} onClick={() => capturePreview(url)} title="Refresh preview" style={{ width: 26, height: 26, borderRadius: 7, border: `1px solid ${t.border}`, background: t.surfaceGlass, color: t.textSecondary, cursor: isLoading ? "wait" : "pointer", padding: 0, flexShrink: 0 }}>
                              ↻
                            </button>

                            <button type="button" onClick={() => removeWebsite(url)} title="Remove website" style={{ width: 26, height: 26, borderRadius: 7, border: `1px solid ${t.danger}44`, background: t.dangerBg, color: t.danger, cursor: "pointer", padding: 0, flexShrink: 0 }}>
                              ×
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              </div>}
            </SectionCard>

            <SectionCard
              theme={theme}
              style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: "0.75 1 0" }}
              title={<SectionHeading theme={theme} desc="Shown to candidates on the Instructions screen before the interview begins.">Candidate Instructions</SectionHeading>}
            >
              <textarea
                value={form.instructions}
                onChange={(e) => set("instructions", e.target.value)}
                onFocus={() => setFocusField("instr")}
                onBlur={() => setFocusField("")}
                placeholder="e.g. This is a 1-hour technical interview. Keep your camera on at all times. Read all instructions carefully..."
                style={{ ...inputStyle("instr"), resize: "none", lineHeight: 1.65, flex: 1, minHeight: 0 }}
              />
            </SectionCard>
          </div>

          <SectionCard
            theme={theme}
            style={{ gridColumn: "1 / -1", overflow: "visible" }}
            title={
              <SectionHeading
                theme={theme}
                desc={
                  form.candidate_id
                    ? "Shows your reserved slots and the selected candidate's busy slots. Click any available time frame to assign it directly."
                    : "Choose a temporary candidate above to load available and reserved time slots."
                }
              >
                Availability Timetable
              </SectionHeading>
            }
          >
            {!form.candidate_id ? (
              <div
                style={{
                  padding: "28px 20px",
                  borderRadius: 14,
                  border: `1px dashed ${t.borderStrong}`,
                  background: t.surfaceGlass,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: t.accentSoft,
                    border: `1px solid ${t.borderAccent}`,
                    color: t.accent,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: t.textPrimary, fontFamily: "'Space Grotesk', sans-serif" }}>
                  Select a temporary candidate first
                </div>
                <div style={{ fontSize: 12, color: t.textMuted, maxWidth: 420, lineHeight: 1.5 }}>
                  The availability timetable will appear once you choose a candidate, showing your schedule alongside that candidate's existing bookings.
                </div>
              </div>
            ) : (() => {
              const lockedMultiDuration =
                form.exam_type === "MULTI_SESSION" && timeframeDuration(form.timeframes?.[0]) > 0
                  ? timeframeDuration(form.timeframes[0])
                  : null;
              const activeDuration = lockedMultiDuration || timetableSlotDuration;
              const dayStartMin = timetableFullDay ? 0 : 6 * 60;
              const dayEndMin = timetableFullDay ? 24 * 60 : 23 * 60;

              const relevantSchedules = filterRelevantSchedules(
                existingSchedules,
                currentInterviewerId,
                form.candidate_id,
              );
              const reservedOnDate = [];
              const reservedDatesSet = new Set();
              for (const sched of relevantSchedules) {
                for (const slot of sched?.slots || []) {
                  if (slot.date) reservedDatesSet.add(slot.date);
                  if (slot.date === timetableDate) {
                    reservedOnDate.push({
                      sched,
                      slot,
                      details: buildConflictDetails(sched, slot, currentInterviewerId),
                    });
                  }
                }
              }
              reservedOnDate.sort((a, b) => a.slot.startMin - b.slot.startMin);

              const nowMinToday =
                timetableDate === todayStr()
                  ? Math.ceil(((new Date().getHours() * 60 + new Date().getMinutes()) + 5) / 15) * 15
                  : 0;
              const freeWindows = computeFreeWindowsForDate(
                reservedOnDate.map((r) => r.slot),
                dayStartMin,
                dayEndMin,
                nowMinToday,
              );

              const clickableSlots = [];
              for (const win of freeWindows) {
                let cursor = Math.ceil(win.startMin / 30) * 30;
                if (cursor + activeDuration > win.endMin && win.endMin - win.startMin >= activeDuration) {
                  cursor = win.startMin;
                }
                while (cursor + activeDuration <= win.endMin) {
                  clickableSlots.push({
                    startMin: cursor,
                    endMin: cursor + activeDuration,
                  });
                  cursor += activeDuration;
                }
              }

              const isSlotSelectedInForm = (sMin, eMin) => {
                const sStr = minutesToHHMM(sMin);
                const eStr = minutesToHHMM(eMin);
                if (form.exam_type === "SINGLE_SESSION") {
                  return form.date === timetableDate && form.start_time === sStr && form.end_time === eStr;
                }
                return (form.timeframes || []).some(
                  (f) => f.date === timetableDate && f.start_time === sStr && f.end_time === eStr,
                );
              };

              const quickDays = getNextDays(7);

              return (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                      {quickDays.map((day) => {
                        const activeDay = timetableDate === day.ymd;
                        const hasBookings = reservedDatesSet.has(day.ymd);
                        return (
                          <button
                            key={day.ymd}
                            type="button"
                            onClick={() => setTimetableDate(day.ymd)}
                            style={{
                              padding: "7px 11px",
                              borderRadius: 10,
                              border: `1px solid ${activeDay ? t.borderAccent : t.border}`,
                              background: activeDay ? t.accentSoft : t.surfaceGlass,
                              color: activeDay ? t.accent : t.textSecondary,
                              cursor: "pointer",
                              fontSize: 12,
                              fontWeight: activeDay ? 800 : 600,
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                              fontFamily: "'Inter', sans-serif",
                            }}
                          >
                            <span>{day.weekday}</span>
                            <span style={{ opacity: 0.75, fontSize: 11 }}>{day.shortDate}</span>
                            {hasBookings ? (
                              <span
                                title="Has reserved slots"
                                style={{
                                  width: 6,
                                  height: 6,
                                  borderRadius: "50%",
                                  background: t.danger,
                                  display: "inline-block",
                                }}
                              />
                            ) : null}
                          </button>
                        );
                      })}
                      <div style={{ width: 175 }}>
                        <DatePicker
                          theme={theme}
                          value={timetableDate}
                          minDate={todayStr()}
                          onChange={(val) => {
                            if (val) setTimetableDate(val);
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: t.textMuted, textTransform: "uppercase", letterSpacing: 0.4 }}>
                        Slot length:
                      </span>
                      {lockedMultiDuration ? (
                        <span
                          style={{
                            padding: "5px 10px",
                            borderRadius: 8,
                            background: t.accentSoft,
                            border: `1px solid ${t.borderAccent}`,
                            color: t.accent,
                            fontSize: 11.5,
                            fontWeight: 700,
                          }}
                        >
                          {lockedMultiDuration} min (Timeframe 1)
                        </span>
                      ) : (
                        [30, 60, 90, 120].map((mins) => {
                          const activeDur = timetableSlotDuration === mins;
                          return (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => setTimetableSlotDuration(mins)}
                              style={{
                                padding: "5px 10px",
                                borderRadius: 8,
                                border: `1px solid ${activeDur ? t.borderAccent : t.border}`,
                                background: activeDur ? t.accentSoft : t.surfaceGlass,
                                color: activeDur ? t.accent : t.textSecondary,
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {mins}m
                            </button>
                          );
                        })
                      )}
                      <button
                        type="button"
                        onClick={() => setTimetableFullDay((v) => !v)}
                        style={{
                          padding: "5px 10px",
                          borderRadius: 8,
                          border: `1px solid ${t.border}`,
                          background: t.surfaceGlass,
                          color: t.textMuted,
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {timetableFullDay ? "24h view" : "6 AM - 11 PM"}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.55fr) minmax(0, 1fr)", gap: 14 }}>
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        border: `1px solid ${t.border}`,
                        background: t.surfaceGlass,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: t.success }}>
                          Available Timeframes on {formatDateDisplay(timetableDate) || timetableDate}
                        </div>
                        <span style={{ fontSize: 11, color: t.textMuted }}>
                          Click any slot to {form.exam_type === "MULTI_SESSION" ? "add/toggle" : "select"}
                        </span>
                      </div>

                      {freeWindows.length > 0 ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                          {freeWindows.map((w, idx) => (
                            <span
                              key={`fw-${idx}`}
                              style={{
                                fontSize: 10.5,
                                fontWeight: 600,
                                padding: "3px 8px",
                                borderRadius: 999,
                                background: t.successBg,
                                color: t.success,
                              }}
                            >
                              Open: {formatMinutes12h(w.startMin)} – {formatMinutes12h(w.endMin)}
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {clickableSlots.length === 0 ? (
                        <div style={{ fontSize: 12, color: t.textMuted, padding: "10px 0" }}>
                          No {activeDuration}-minute open slots left on this date. Try another date or shorter duration.
                        </div>
                      ) : (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
                          {clickableSlots.map((s) => {
                            const selected = isSlotSelectedInForm(s.startMin, s.endMin);
                            return (
                              <button
                                key={`${s.startMin}-${s.endMin}`}
                                type="button"
                                onClick={() => handleTimetableSlotClick(timetableDate, s.startMin, s.endMin)}
                                style={{
                                  padding: "9px 10px",
                                  borderRadius: 10,
                                  border: `1px solid ${selected ? t.borderAccent : `${t.success}55`}`,
                                  background: selected ? t.accentGradient : t.successBg,
                                  color: selected ? "#ffffff" : t.textPrimary,
                                  cursor: "pointer",
                                  fontSize: 12,
                                  fontWeight: 700,
                                  fontFamily: "'Space Grotesk', sans-serif",
                                  boxShadow: selected ? t.glowAccent : "none",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 6,
                                }}
                              >
                                <span>{formatMinutes12h(s.startMin)} – {formatMinutes12h(s.endMin)}</span>
                                {selected ? <span>✓</span> : null}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        border: `1px solid ${t.border}`,
                        background: t.surfaceGlass,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: t.danger, marginBottom: 10 }}>
                        Reserved Slots ({reservedOnDate.length})
                      </div>
                      {reservedOnDate.length === 0 ? (
                        <div style={{ fontSize: 12, color: t.textMuted, padding: "8px 0" }}>
                          No conflicting interviews reserved on this date.
                        </div>
                      ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto" }}>
                          {reservedOnDate.map((entry, idx) => (
                            <button
                              key={`${entry.sched.assignmentId || idx}-${entry.slot.startMin}`}
                              type="button"
                              onClick={() => setConflictModal(entry.details)}
                              style={{
                                width: "100%",
                                textAlign: "left",
                                padding: "9px 11px",
                                borderRadius: 10,
                                border: `1px solid ${t.danger}55`,
                                background: t.dangerBg,
                                color: t.textPrimary,
                                cursor: "pointer",
                                fontFamily: "'Inter', sans-serif",
                              }}
                            >
                              <div style={{ fontSize: 12, fontWeight: 800, color: t.danger }}>
                                {entry.details.timeRange} ({entry.details.durationMinutes} min)
                              </div>
                              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 3 }}>
                                {entry.details.interviewName}
                              </div>
                              <div style={{ fontSize: 11, color: t.textSecondary, marginTop: 2, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                                <span>Candidate: {entry.details.candidateName}</span>
                                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 999, background: t.surfaceGlass, color: entry.details.isOwnSchedule ? t.accent : t.danger }}>
                                  {entry.details.isOwnSchedule ? "Your schedule" : "Candidate busy"}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </SectionCard>

          <div style={{ gridColumn: "1 / -1", display: "flex", gap: 12, justifyContent: "flex-end", alignItems: "center", flexShrink: 0 }}>
            <button
              onClick={() => handleSave("Published")}
              disabled={loading}
              style={{ padding: "12px 28px", fontSize: 14, fontWeight: 700, borderRadius: 12, background: t.accentGradient, color: "#fff", border: "none", cursor: loading ? "not-allowed" : "pointer", fontFamily: "'Inter', sans-serif", letterSpacing: 0.3, boxShadow: loading ? "none" : t.glowAccent, opacity: loading ? 0.7 : 1, display: "inline-flex", alignItems: "center", gap: 8 }}
            >
              {loading ? (
                <>
                  <span style={{ width: 15, height: 15, border: "2px solid rgba(255,255,255,0.35)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
                  {selectedExistingInterview ? "Assigning..." : "Creating..."}
                </>
              ) : (
                selectedExistingInterview ? "Assign Candidate to Interview" : "Publish Interview"
              )}
            </button>
          </div>
        </div>
      </div>

      {conflictModal ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setConflictModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2500,
            background: "rgba(4, 7, 15, 0.72)",
            backdropFilter: "blur(8px)",
            WebkitBackdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(100%, 480px)",
              background: t.surfaceElevated,
              border: `1px solid ${t.danger}66`,
              borderRadius: 18,
              padding: 24,
              boxShadow: "0 28px 70px rgba(0,0,0,0.55)",
              animation: "pickerIn 0.2s ease",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: t.dangerBg,
                  border: `1px solid ${t.danger}66`,
                  color: t.danger,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: t.textPrimary, fontFamily: "'Space Grotesk', sans-serif" }}>
                  Time Frame Already Reserved
                </div>
                <div style={{ fontSize: 12, color: t.textMuted }}>
                  This time frame overlaps with your schedule or the selected candidate's schedule.
                </div>
              </div>
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: t.dangerBg,
                border: `1px solid ${t.danger}44`,
                color: t.textPrimary,
                fontSize: 13.5,
                lineHeight: 1.6,
                fontWeight: 600,
              }}
            >
              {conflictModal.message}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 18 }}>
              <button
                type="button"
                onClick={() => setConflictModal(null)}
                style={{
                  padding: "10px 20px",
                  borderRadius: 10,
                  border: "none",
                  background: t.accentGradient,
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: t.glowAccent,
                }}
              >
                Choose Another Time
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
