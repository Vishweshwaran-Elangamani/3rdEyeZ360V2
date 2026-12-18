import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import useSocket from "../../hooks/useSocket";
import InterviewCandidateRoom from "../../components/interview/InterviewCandidateRoom";
import LocationCapture from "../../components/interview/InterviewLocation";

const API = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000");
const FACE_VALIDATION_API =
  `${import.meta.env.VITE_DETECTION_URL || "http://localhost:5001"}/detect/face/reference/validate`;
const THEME_STORAGE_KEY = "3rdeyez360.theme";

const THEMES = {
  dark: {
    name: "dark",
    canvas: "#07080d",
    canvasTint:
      "radial-gradient(ellipse at top left, #10152a 0%, #07080d 50%), radial-gradient(ellipse at bottom right, #1a0f2e 0%, #07080d 60%)",
    surface: "rgba(22, 26, 40, 0.6)",
    surfaceSolid: "#141826",
    surfaceElevated: "rgba(30, 34, 50, 0.92)",
    surfaceGlass: "rgba(255, 255, 255, 0.03)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.055)",
    cardSurface: "rgba(28, 32, 48, 0.72)",
    cardSurfaceHover: "rgba(34, 38, 56, 0.82)",
    border: "rgba(255, 255, 255, 0.06)",
    borderStrong: "rgba(255, 255, 255, 0.12)",
    borderAccent: "rgba(91, 140, 255, 0.4)",
    textPrimary: "#f1f3fb",
    textSecondary: "#a8afc7",
    textMuted: "#6b7286",
    textFaint: "#464b60",
    accent: "#5b8cff",
    accent2: "#a065ff",
    accent3: "#ff6ec7",
    accentGradient: "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
    accentGradientSoft:
      "linear-gradient(135deg, rgba(91,140,255,0.15) 0%, rgba(160,101,255,0.15) 50%, rgba(255,110,199,0.15) 100%)",
    accentSoft: "rgba(91,140,255,0.12)",
    success: "#3ecf8e",
    successGradient: "linear-gradient(135deg, #3ecf8e 0%, #22a37a 100%)",
    successBg: "rgba(62,207,142,0.1)",
    warning: "#e8b04b",
    warningGradient: "linear-gradient(135deg, #ffc94b 0%, #e8850b 100%)",
    warningBg: "rgba(232,176,75,0.1)",
    danger: "#ef6a6a",
    dangerGradient: "linear-gradient(135deg, #ff7a7a 0%, #d94a4a 100%)",
    dangerBg: "rgba(239,106,106,0.1)",
    info: "#6da5ff",
    infoBg: "rgba(109,165,255,0.1)",
    overlay: "rgba(3,5,10,0.75)",
    glowAccent: "0 8px 32px rgba(91,140,255,0.28), 0 0 60px rgba(160,101,255,0.15)",
    glowSuccess: "0 6px 24px rgba(62,207,142,0.28)",
    glowWarning: "0 6px 24px rgba(232,176,75,0.28)",
    inputBg: "rgba(255,255,255,0.04)",
    selectOptionBg: "#141826",
  },
  light: {
    name: "light",
    canvas: "#eef1fb",
    canvasTint:
      "radial-gradient(ellipse at top left, #dbe4ff 0%, #eef1fb 45%), radial-gradient(ellipse at bottom right, #ffd9ec 0%, #eef1fb 55%)",
    surface: "rgba(255, 255, 255, 0.78)",
    surfaceSolid: "#ffffff",
    surfaceElevated: "rgba(255, 255, 255, 0.96)",
    surfaceGlass: "rgba(255, 255, 255, 0.6)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.85)",
    cardSurface: "#ffffff",
    cardSurfaceHover: "#fbfcff",
    border: "rgba(20, 28, 60, 0.08)",
    borderStrong: "rgba(20, 28, 60, 0.15)",
    borderAccent: "rgba(75, 96, 232, 0.4)",
    textPrimary: "#0b1024",
    textSecondary: "#3a4160",
    textMuted: "#6a7290",
    textFaint: "#a4abc0",
    accent: "#4b60e8",
    accent2: "#7c3aed",
    accent3: "#e94aa8",
    accentGradient: "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
    accentGradientSoft:
      "linear-gradient(135deg, rgba(75,96,232,0.12) 0%, rgba(124,58,237,0.12) 50%, rgba(233,74,168,0.12) 100%)",
    accentSoft: "rgba(75,96,232,0.12)",
    success: "#0ea564",
    successGradient: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    successBg: "rgba(14,165,100,0.14)",
    warning: "#d97706",
    warningGradient: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
    warningBg: "rgba(217,119,6,0.14)",
    danger: "#dc2626",
    dangerGradient: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
    dangerBg: "rgba(220,38,38,0.12)",
    info: "#2563eb",
    infoBg: "rgba(37,99,235,0.12)",
    overlay: "rgba(20, 28, 60, 0.35)",
    glowAccent: "0 12px 40px rgba(75,96,232,0.25), 0 0 60px rgba(124,58,237,0.15)",
    glowSuccess: "0 8px 28px rgba(14,165,100,0.28)",
    glowWarning: "0 8px 28px rgba(217,119,6,0.28)",
    inputBg: "#ffffff",
    selectOptionBg: "#ffffff",
  },
};

function getAssignmentMeta(assignment, t) {
  const setupDone = assignment?.profile_setup_status === "COMPLETED";
  const status = String(assignment?.interview_status || "").toUpperCase();

  if (status === "COMPLETED") {
    return {
      label: "Completed",
      color: t.textSecondary,
      gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
      bucket: "completed",
      isLive: false,
      canEnter: false,
    };
  }
  if (status === "TERMINATED") {
    return {
      label: "Terminated",
      color: t.danger,
      gradient: t.dangerGradient,
      bucket: "completed",
      isLive: false,
      canEnter: false,
    };
  }
  if (!setupDone) {
    return {
      label: "Action Required",
      color: t.warning,
      gradient: t.warningGradient,
      bucket: "action-required",
      isLive: false,
      canEnter: false,
    };
  }
  if (status === "STARTED") {
    return {
      label: "Live Now",
      color: t.success,
      gradient: t.successGradient,
      bucket: "live",
      isLive: true,
      canEnter: true,
    };
  }
  if (status === "PAUSED") {
    return {
      label: "Paused",
      color: t.warning,
      gradient: t.warningGradient,
      bucket: "live",
      isLive: false,
      canEnter: true,
    };
  }
  return {
    label: "Setup Complete",
    color: t.success,
    gradient: t.successGradient,
    bucket: "ready",
    isLive: false,
    canEnter: true,
  };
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
        width: 62,
        height: 32,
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
        { top: 6, left: 10, size: 2, o: isDark ? 0.9 : 0 },
        { top: 20, left: 16, size: 1.5, o: isDark ? 0.6 : 0 },
        { top: 10, left: 22, size: 1.5, o: isDark ? 0.7 : 0 },
      ].map((s, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            top: s.top,
            left: s.left,
            width: s.size,
            height: s.size,
            borderRadius: "50%",
            background: "#ffffff",
            opacity: s.o,
            transition: "opacity 0.6s ease",
          }}
        />
      ))}
      <span
        style={{
          position: "absolute",
          top: 3,
          left: isDark ? 33 : 3,
          width: 24,
          height: 24,
          borderRadius: "50%",
          background: isDark
            ? "linear-gradient(135deg, #e2e6f2 0%, #b0b8d0 100%)"
            : "linear-gradient(135deg, #ffd75c 0%, #ff9640 100%)",
          boxShadow: isDark
            ? "0 2px 10px rgba(0,0,0,0.5), inset -2px -2px 5px rgba(0,0,0,0.2)"
            : "0 2px 12px rgba(255,150,0,0.45), inset -2px -2px 5px rgba(180,90,0,0.2)",
          transition:
            "left 0.5s cubic-bezier(0.68, -0.4, 0.27, 1.4), background 0.5s ease, box-shadow 0.5s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke={isDark ? "#3d4460" : "#7a4a00"}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            opacity: isDark ? 1 : 0,
            transform: isDark ? "rotate(0)" : "rotate(-140deg) scale(0.4)",
            transition: "opacity 0.4s ease, transform 0.5s ease",
            position: "absolute",
          }}
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#7a4a00"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            opacity: isDark ? 0 : 1,
            transform: isDark ? "rotate(140deg) scale(0.4)" : "rotate(0)",
            transition: "opacity 0.4s ease, transform 0.5s ease",
            position: "absolute",
          }}
        >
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

function RingProgress({ value, total, color, size = 76, stroke = 6, theme }) {
  const t = THEMES[theme];
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(1, value / total) : 0;
  const offset = circumference - pct * circumference;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={radius} stroke={t.border} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transition: "stroke-dashoffset 0.9s cubic-bezier(0.2, 0.8, 0.2, 1)",
            filter: `drop-shadow(0 0 6px ${color}66)`,
          }}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          lineHeight: 1,
        }}
      >
        <div
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: t.textPrimary,
            fontFamily: "'Space Grotesk', sans-serif",
            letterSpacing: -0.5,
          }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function StatOrb({ label, value, total, color, gradient, theme, icon }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: t.cardSurface,
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: `1px solid ${hover ? t.borderStrong : t.border}`,
        borderRadius: 20,
        padding: 20,
        display: "flex",
        alignItems: "center",
        gap: 16,
        transition:
          "background 0.55s ease, border-color 0.35s ease, transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.35s ease",
        transform: hover ? "translateY(-4px)" : "translateY(0)",
        boxShadow: hover
          ? `0 20px 40px ${color}22, 0 0 0 1px ${color}22 inset`
          : t.name === "light"
          ? "0 4px 14px rgba(20,28,60,0.06)"
          : "none",
        position: "relative",
        overflow: "hidden",
        cursor: "default",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -30,
          right: -30,
          width: 100,
          height: 100,
          borderRadius: "50%",
          background: gradient,
          opacity: hover ? 0.22 : 0.1,
          filter: "blur(30px)",
          transition: "opacity 0.4s ease",
        }}
      />
      <RingProgress value={value} total={total} color={color} theme={theme} />
      <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0, zIndex: 1 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            color,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 0.8,
            textTransform: "uppercase",
          }}
        >
          <span style={{ display: "inline-flex", opacity: 0.9 }}>{icon}</span>
          {label}
        </div>
        <div style={{ fontSize: 12, color: t.textMuted, lineHeight: 1.4 }}>
          {total > 0 ? `${value} of ${total}` : "No data"}
        </div>
      </div>
    </div>
  );
}

function IconMorphButton({ theme, refreshing, loading, onClick }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  const active = loading || refreshing;
  return (
    <button
      onClick={onClick}
      disabled={active}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-label="Refresh"
      title="Refresh interviews"
      style={{
        position: "relative",
        width: 40,
        height: 40,
        borderRadius: 12,
        background: active ? t.accentGradient : hover ? t.surfaceGlassHover : t.surfaceGlass,
        border: `1px solid ${active ? "transparent" : hover ? t.borderStrong : t.border}`,
        cursor: active ? "wait" : "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: active ? "#ffffff" : t.textSecondary,
        transition: "all 0.3s ease",
        overflow: "hidden",
      }}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          animation: active ? "spinFluid 0.9s cubic-bezier(0.4, 0, 0.2, 1) infinite" : "none",
          transition: "transform 0.4s ease",
        }}
      >
        <polyline points="23 4 23 10 17 10" />
        <polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    </button>
  );
}

function LogoutButton({ onLogout, theme }) {
  const [loading, setLoading] = useState(false);
  const [hover, setHover] = useState(false);
  const t = THEMES[theme];

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    const { refreshToken } = useAuthStore.getState();

    try {
      const electronAPI = window.electronAPI;
      if (electronAPI) {
        try { await electronAPI.stopCapture?.(); } catch {}
        try { await electronAPI.closeBrowser?.(); } catch {}
        try { await electronAPI.disableLockdown?.(); } catch {}
        try { await electronAPI.setClosable?.(true); } catch {}
      }

      if (refreshToken) {
        try {
          await axios.post(`${API}/api/auth/logout`, {
            refreshtoken: refreshToken,
          });
        } catch {}
      }
    } finally {
      try {
        useAuthStore.getState().clearAuth?.();
        localStorage.removeItem("app-screen");
        localStorage.removeItem("auth-storage");
        sessionStorage.removeItem("app-screen");
        sessionStorage.removeItem("auth-storage");
      } catch {}

      if (typeof onLogout === "function") {
        try {
          await onLogout();
        } catch {
          window.location.reload();
        }
      } else {
        window.location.reload();
      }
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-label="Sign out"
      title="Sign out"
      style={{
        width: 40,
        height: 40,
        borderRadius: 12,
        background: hover ? t.dangerBg : t.surfaceGlass,
        border: `1px solid ${hover ? t.danger + "55" : t.border}`,
        cursor: loading ? "wait" : "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: hover ? t.danger : t.textSecondary,
        transition: "all 0.3s ease",
        opacity: loading ? 0.65 : 1,
      }}
    >
      {loading ? (
        <span
          style={{
            width: 15,
            height: 15,
            border: "2px solid currentColor",
            borderTopColor: "transparent",
            borderRadius: "50%",
            animation: "spin 0.7s linear infinite",
          }}
        />
      ) : (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: hover ? "translateX(2px)" : "translateX(0)",
            transition: "transform 0.3s ease",
          }}
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}

function SearchAndFilter({ theme, query, onQuery, filter, onFilter, counts }) {
  const t = THEMES[theme];
  const [focused, setFocused] = useState(false);

  const chips = [
    { key: "all", label: "All", count: counts.all, color: t.accent },
    { key: "action-required", label: "Action Required", count: counts["action-required"], color: t.warning },
    { key: "ready", label: "Ready", count: counts.ready, color: t.success },
    { key: "live", label: "Live", count: counts.live, color: t.info },
    { key: "completed", label: "Completed", count: counts.completed, color: t.textSecondary },
  ];

  return (
    <div
      style={{
        background: t.cardSurface,
        border: `1px solid ${t.border}`,
        borderRadius: 18,
        padding: 14,
        display: "flex",
        alignItems: "center",
        gap: 12,
        flexWrap: "wrap",
        boxShadow: t.name === "light" ? "0 4px 18px rgba(20,28,60,0.06)" : "none",
        transition: "background 0.55s ease, border-color 0.5s ease",
      }}
    >
      <div
        style={{
          position: "relative",
          flex: "1 1 260px",
          minWidth: 240,
          display: "flex",
          alignItems: "center",
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke={focused ? t.accent : t.textMuted}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            position: "absolute",
            left: 14,
            top: "50%",
            transform: "translateY(-50%)",
            transition: "stroke 0.25s ease",
            pointerEvents: "none",
          }}
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Search by interview name, session, or status"
          style={{
            width: "100%",
            padding: "11px 14px 11px 40px",
            fontSize: 13.5,
            color: t.textPrimary,
            background: t.inputBg,
            border: `1px solid ${focused ? t.accent : t.border}`,
            borderRadius: 12,
            outline: "none",
            fontFamily: "'Inter', sans-serif",
            boxSizing: "border-box",
            boxShadow: focused ? `0 0 0 3px ${t.accentSoft}` : "none",
            transition: "border-color 0.2s ease, box-shadow 0.2s ease, background 0.5s ease",
          }}
        />
        {query && (
          <button
            onClick={() => onQuery("")}
            aria-label="Clear search"
            style={{
              position: "absolute",
              right: 8,
              top: "50%",
              transform: "translateY(-50%)",
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: "transparent",
              border: "none",
              color: t.textMuted,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {chips.map((c) => {
          const active = filter === c.key;
          return (
            <button
              key={c.key}
              onClick={() => onFilter(c.key)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 12px",
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: 0.3,
                borderRadius: 999,
                border: `1px solid ${active ? "transparent" : t.border}`,
                background: active
                  ? `linear-gradient(135deg, ${c.color} 0%, ${c.color}cc 100%)`
                  : t.surfaceGlass,
                color: active ? "#ffffff" : t.textSecondary,
                cursor: "pointer",
                fontFamily: "'Inter', sans-serif",
                boxShadow: active ? `0 4px 12px ${c.color}55` : "none",
                transition: "all 0.25s ease",
              }}
            >
              {c.label}
              <span
                style={{
                  fontSize: 10.5,
                  padding: "1px 7px",
                  borderRadius: 999,
                  background: active ? "rgba(255,255,255,0.28)" : t.surfaceGlassHover,
                  color: active ? "#ffffff" : t.textMuted,
                  fontWeight: 700,
                  minWidth: 18,
                  textAlign: "center",
                }}
              >
                {c.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function InterviewCard({ assignment, theme, index, onOpenSetup, onEnterInterview, candidateFallbackName }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const cardRef = useRef(null);

  const meta = getAssignmentMeta(assignment, t);
  const done = assignment.profile_setup_status === "COMPLETED";
  const isCompleted = String(assignment.interview_status || "").toUpperCase() === "COMPLETED";
  const isTerminated = String(assignment.interview_status || "").toUpperCase() === "TERMINATED";
  const interviewMode = String(assignment.interview?.interview_mode || "EXTERNAL").toUpperCase();
  const durationMinutes =
    Number(assignment.duration_minutes) ||
    Number(assignment.interview?.duration_minutes) ||
    0;
  const availableCount = Array.isArray(assignment.sessions) ? assignment.sessions.length : 0;
  const displayName = assignment.candidate?.name || candidateFallbackName || "C";

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMouse({ x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height });
  };

  const ctaBase = {
    width: "100%",
    padding: "13px 0",
    fontSize: 13.5,
    fontWeight: 700,
    borderRadius: 12,
    fontFamily: "'Inter', sans-serif",
    letterSpacing: 0.3,
    cursor: "pointer",
    border: "none",
    transition: "all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    position: "relative",
    overflow: "hidden",
  };

  return (
    <article
      ref={cardRef}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => {
        setHover(false);
        setMouse({ x: 0.5, y: 0.5 });
      }}
      onMouseMove={handleMouseMove}
      style={{
        background: hover ? t.cardSurfaceHover : t.cardSurface,
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        border: `1px solid ${meta.canEnter ? t.borderAccent : hover ? t.borderStrong : t.border}`,
        borderRadius: 22,
        padding: 24,
        display: "flex",
        flexDirection: "column",
        gap: 16,
        boxShadow: hover
          ? `0 24px 48px ${t.name === "light" ? "rgba(20,28,60,0.15)" : "rgba(0,0,0,0.28)"}, 0 0 0 1px ${meta.color}22 inset`
          : t.name === "light"
          ? "0 6px 20px rgba(20,28,60,0.08)"
          : "0 4px 20px rgba(0,0,0,0.12)",
        transition:
          "background 0.5s ease, border-color 0.3s ease, box-shadow 0.4s ease, transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)",
        transform: hover ? "translateY(-6px)" : "translateY(0)",
        position: "relative",
        overflow: "hidden",
        animation: `cardEnter 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) ${index * 0.05}s both`,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: `${mouse.y * 100}%`,
          left: `${mouse.x * 100}%`,
          width: 300,
          height: 300,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${meta.color}22 0%, transparent 70%)`,
          transform: "translate(-50%, -50%)",
          pointerEvents: "none",
          opacity: hover ? 1 : 0,
          transition: "opacity 0.4s ease",
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          background: meta.gradient,
          opacity: hover || meta.canEnter ? 1 : 0.65,
          transition: "opacity 0.35s ease",
        }}
      />

      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 13, minWidth: 0, flex: 1 }}>
          {assignment.profile_picture_url ? (
            <img
              src={assignment.profile_picture_url}
              alt="Profile"
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                objectFit: "cover",
                border: `2px solid ${t.accent}`,
                flexShrink: 0,
              }}
            />
          ) : (
            <div
              className="avatar-gradient"
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                fontWeight: 700,
                color: "#ffffff",
                flexShrink: 0,
              }}
            >
              {displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: t.textPrimary,
                margin: 0,
                fontFamily: "'Space Grotesk', sans-serif",
                letterSpacing: -0.4,
                lineHeight: 1.25,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {assignment.interview?.name || "Interview"}
            </h2>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11.5, color: t.textMuted, fontWeight: 500 }}>
                {interviewMode === "NATIVE_LIVE" ? "Native Live Workspace" : "External Proctored"}
              </span>
              {assignment.project_name ? (
                <>
                  <span style={{ color: t.textFaint }}>·</span>
                  <span style={{ fontSize: 11.5, color: t.accent, fontWeight: 600 }}>
                    {assignment.project_name}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        <div
          style={{
            padding: "6px 12px",
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 0.4,
            color: "#ffffff",
            background: meta.gradient,
            whiteSpace: "nowrap",
            display: "flex",
            alignItems: "center",
            gap: 6,
            boxShadow: `0 4px 12px ${meta.color}44`,
            flexShrink: 0,
          }}
        >
          {meta.isLive && (
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "#ffffff",
                animation: "pulseDot 1.4s ease-in-out infinite",
              }}
            />
          )}
          {meta.label}
        </div>
      </div>

      <div
        style={{
          fontSize: 13,
          color: assignment.interview?.description ? t.textSecondary : t.textFaint,
          lineHeight: 1.55,
          minHeight: 38,
          position: "relative",
          zIndex: 1,
        }}
      >
        {assignment.interview?.description ||
          (done
            ? "Profile setup completed. Join your interview room when the session starts."
            : "Complete your profile photo verification and choose an available session slot.")}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, position: "relative", zIndex: 1 }}>
        <div style={{ background: t.surfaceGlass, border: `1px solid ${t.border}`, borderRadius: 12, padding: "10px 12px" }}>
          <div
            style={{
              fontSize: 10,
              color: t.textMuted,
              marginBottom: 4,
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: "uppercase",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            Profile
          </div>
          <div
            style={{
              fontSize: 13.5,
              fontWeight: 700,
              color: done ? t.success : t.warning,
              fontFamily: "'Space Grotesk', sans-serif",
            }}
          >
            {done ? "Completed" : "Pending Setup"}
          </div>
        </div>

        <div style={{ background: t.surfaceGlass, border: `1px solid ${t.border}`, borderRadius: 12, padding: "10px 12px" }}>
          <div
            style={{
              fontSize: 10,
              color: t.textMuted,
              marginBottom: 4,
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: "uppercase",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {done ? "Scheduled" : "Sessions"}
          </div>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: t.textPrimary,
              fontFamily: "'Space Grotesk', sans-serif",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={
              done && assignment.scheduled_start_at
                ? new Date(assignment.scheduled_start_at).toLocaleString()
                : undefined
            }
          >
            {done
              ? assignment.scheduled_start_at
                ? new Date(assignment.scheduled_start_at).toLocaleString([], {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Session selected"
              : `${availableCount} slot${availableCount === 1 ? "" : "s"} available`}
          </div>
        </div>
      </div>

      {durationMinutes > 0 || assignment.selected_session_id ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "8px 12px",
            borderRadius: 10,
            background: t.surfaceGlass,
            border: `1px solid ${t.border}`,
            fontSize: 11.5,
            color: t.textSecondary,
            position: "relative",
            zIndex: 1,
          }}
        >
          <span>
            {assignment.selected_session_id
              ? `Session ID: ${assignment.selected_session_id}`
              : "Session not selected yet"}
          </span>
          {durationMinutes > 0 ? (
            <strong style={{ color: t.textPrimary, fontFamily: "'Space Grotesk', sans-serif" }}>
              {durationMinutes} min
            </strong>
          ) : null}
        </div>
      ) : null}

      <div style={{ position: "relative", zIndex: 1, marginTop: "auto" }}>
        {done ? (
          isCompleted || isTerminated ? (
            <button
              disabled
              style={{
                ...ctaBase,
                background: t.surfaceGlass,
                color: t.textMuted,
                cursor: "not-allowed",
                border: `1px solid ${t.border}`,
              }}
            >
              {isTerminated ? "Interview Terminated" : "Interview Completed"}
            </button>
          ) : (
            <button
              onClick={() => onEnterInterview(assignment)}
              style={{
                ...ctaBase,
                background: t.accentGradient,
                color: "#ffffff",
                boxShadow: t.glowAccent,
              }}
              className="cta-shine"
            >
              <span style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: 10 }}>
                Enter Interview
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </span>
            </button>
          )
        ) : (
          <button
            onClick={() => onOpenSetup(assignment)}
            style={{
              ...ctaBase,
              background: t.warningGradient,
              color: "#ffffff",
              boxShadow: t.glowWarning,
            }}
            className="cta-shine"
          >
            <span style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: 10 }}>
              Complete Profile Setup
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </span>
          </button>
        )}
      </div>
    </article>
  );
}


const DOB_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DOB_WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function ThemedDobPicker({ value, onChange, maxDate, theme, hasError }) {
  const t = THEMES[theme];
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("days"); // "days" | "years" | "months"
  const rootRef = useRef(null);

  const parsed = value && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? (() => {
        const [y, m, d] = value.split("-").map(Number);
        return new Date(y, m - 1, d);
      })()
    : null;

  const maxD = maxDate && /^\d{4}-\d{2}-\d{2}$/.test(maxDate)
    ? (() => {
        const [y, m, d] = maxDate.split("-").map(Number);
        return new Date(y, m - 1, d);
      })()
    : new Date();

  const [viewYear, setViewYear] = useState(() =>
    parsed ? parsed.getFullYear() : Math.min(2002, maxD.getFullYear() - 18),
  );
  const [viewMonth, setViewMonth] = useState(() =>
    parsed ? parsed.getMonth() : 0,
  );

  useEffect(() => {
    if (open) {
      setMode("days");
      if (parsed) {
        setViewYear(parsed.getFullYear());
        setViewMonth(parsed.getMonth());
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onEscape = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  const pad2 = (n) => String(n).padStart(2, "0");
  const fmtYmd = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
  const display = parsed
    ? parsed.toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDay; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);

  const years = [];
  const maxYear = maxD.getFullYear();
  for (let y = maxYear; y >= 1950; y -= 1) years.push(y);

  const isDisabledDay = (d) => {
    const dt = new Date(viewYear, viewMonth, d);
    dt.setHours(0, 0, 0, 0);
    const limit = new Date(maxD);
    limit.setHours(0, 0, 0, 0);
    return dt >= limit;
  };

  return (
    <div ref={rootRef} style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          padding: "11px 13px",
          borderRadius: 12,
          border: `1px solid ${hasError ? t.danger : open ? t.accent : value ? t.borderAccent : t.borderStrong}`,
          background: t.inputBg,
          color: display ? t.textPrimary : t.textMuted,
          fontSize: 13.5,
          fontWeight: display ? 600 : 400,
          cursor: "pointer",
          outline: "none",
          fontFamily: "'Inter', sans-serif",
          boxShadow: open ? `0 0 0 3px ${t.accentSoft}` : "none",
        }}
      >
        <span>{display || "Select date of birth"}</span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke={open ? t.accent : t.textMuted}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 7px)",
            left: 0,
            zIndex: 1400,
            width: 286,
            padding: 14,
            borderRadius: 16,
            background: t.surfaceSolid,
            border: `1px solid ${t.borderStrong}`,
            boxShadow:
              t.name === "dark"
                ? "0 24px 60px rgba(0,0,0,0.65)"
                : "0 20px 50px rgba(20,28,60,0.2)",
          }}
        >
          {/* Header with Month & Year quick toggles */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 6,
              marginBottom: 12,
            }}
          >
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
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                border: `1px solid ${t.borderStrong}`,
                background: t.surfaceGlass,
                color: t.textSecondary,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ‹
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                onClick={() => setMode((m) => (m === "months" ? "days" : "months"))}
                style={{
                  padding: "4px 9px",
                  borderRadius: 8,
                  border: `1px solid ${mode === "months" ? t.borderAccent : t.border}`,
                  background: mode === "months" ? t.accentSoft : t.surfaceGlass,
                  color: mode === "months" ? t.accent : t.textPrimary,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "'Space Grotesk', sans-serif",
                }}
              >
                {DOB_MONTHS[viewMonth].slice(0, 3)}
              </button>
              <button
                type="button"
                onClick={() => setMode((m) => (m === "years" ? "days" : "years"))}
                style={{
                  padding: "4px 9px",
                  borderRadius: 8,
                  border: `1px solid ${mode === "years" ? t.borderAccent : t.border}`,
                  background: mode === "years" ? t.accentSoft : t.surfaceGlass,
                  color: mode === "years" ? t.accent : t.textPrimary,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "'Space Grotesk', sans-serif",
                }}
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
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                border: `1px solid ${t.borderStrong}`,
                background: t.surfaceGlass,
                color: t.textSecondary,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ›
            </button>
          </div>

          {mode === "years" ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: 6,
                maxHeight: 210,
                overflowY: "auto",
                paddingRight: 2,
              }}
            >
              {years.map((y) => {
                const active = y === viewYear;
                return (
                  <button
                    key={y}
                    type="button"
                    onClick={() => {
                      setViewYear(y);
                      setMode("days");
                    }}
                    style={{
                      padding: "7px 0",
                      borderRadius: 8,
                      border: active ? "none" : `1px solid ${t.border}`,
                      background: active ? t.accentGradient : t.surfaceGlass,
                      color: active ? "#fff" : t.textPrimary,
                      fontSize: 12,
                      fontWeight: active ? 800 : 600,
                      cursor: "pointer",
                      fontFamily: "'Space Grotesk', sans-serif",
                    }}
                  >
                    {y}
                  </button>
                );
              })}
            </div>
          ) : mode === "months" ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
              {DOB_MONTHS.map((mName, idx) => {
                const active = idx === viewMonth;
                return (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => {
                      setViewMonth(idx);
                      setMode("days");
                    }}
                    style={{
                      padding: "9px 0",
                      borderRadius: 8,
                      border: active ? "none" : `1px solid ${t.border}`,
                      background: active ? t.accentGradient : t.surfaceGlass,
                      color: active ? "#fff" : t.textPrimary,
                      fontSize: 12,
                      fontWeight: active ? 800 : 600,
                      cursor: "pointer",
                    }}
                  >
                    {mName.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, marginBottom: 6 }}>
                {DOB_WEEKDAYS.map((w, i) => (
                  <div
                    key={i}
                    style={{
                      textAlign: "center",
                      fontSize: 10,
                      fontWeight: 700,
                      color: t.textMuted,
                    }}
                  >
                    {w}
                  </div>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 3 }}>
                {cells.map((d, idx) => {
                  if (!d) return <div key={`e-${idx}`} style={{ height: 32 }} />;
                  const disabled = isDisabledDay(d);
                  const ymdVal = fmtYmd(viewYear, viewMonth, d);
                  const selected = value === ymdVal;
                  return (
                    <button
                      key={ymdVal}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        onChange(ymdVal);
                        setOpen(false);
                      }}
                      style={{
                        height: 32,
                        borderRadius: 8,
                        border: "none",
                        background: selected ? t.accentGradient : "transparent",
                        color: selected ? "#ffffff" : disabled ? t.textFaint : t.textPrimary,
                        fontSize: 12.5,
                        fontWeight: selected ? 800 : 500,
                        cursor: disabled ? "not-allowed" : "pointer",
                        opacity: disabled ? 0.35 : 1,
                        boxShadow: selected ? t.glowAccent : "none",
                      }}
                      onMouseEnter={(e) => {
                        if (!disabled && !selected) e.currentTarget.style.background = t.surfaceGlassHover;
                      }}
                      onMouseLeave={(e) => {
                        if (!disabled && !selected) e.currentTarget.style.background = "transparent";
                      }}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function ThemedSessionSelect({ value, onChange, sessions, theme }) {
  const t = THEMES[theme];
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onEscape = (e) => {
      if (e.key === "Escape") setOpen(false);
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
    <div ref={rootRef} style={{ position: "relative" }}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        style={{
          width: "100%",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          padding: "11px 13px",
          borderRadius: 12,
          border: `1px solid ${open ? t.accent : value ? t.borderAccent : t.borderStrong}`,
          background: t.inputBg,
          color: selectedItem ? t.textPrimary : t.textMuted,
          fontSize: 13.5,
          fontWeight: selectedItem ? 600 : 400,
          cursor: "pointer",
          outline: "none",
          fontFamily: "'Inter', sans-serif",
          boxShadow: open ? `0 0 0 3px ${t.accentSoft}` : "none",
          textAlign: "left",
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={selectedItem ? t.accent : t.textMuted} strokeWidth="2.1" style={{ flexShrink: 0 }}>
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
          stroke={open ? t.accent : t.textMuted}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            flexShrink: 0,
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease",
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          style={{
            position: "absolute",
            top: "calc(100% + 7px)",
            left: 0,
            right: 0,
            zIndex: 1350,
            maxHeight: 220,
            overflowY: "auto",
            padding: 6,
            borderRadius: 13,
            background: t.surfaceSolid,
            border: `1px solid ${t.borderStrong}`,
            boxShadow:
              t.name === "dark"
                ? "0 22px 52px rgba(0,0,0,0.65)"
                : "0 18px 44px rgba(20,28,60,0.2)",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {list.length === 0 ? (
            <div style={{ padding: "12px 10px", fontSize: 12.5, color: t.textMuted, textAlign: "center" }}>
              No available sessions found.
            </div>
          ) : (
            list.map((item) => {
              const active = String(item.session_id) === String(value);
              return (
                <button
                  key={item.session_id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(item.session_id);
                    setOpen(false);
                  }}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 9,
                    border: active ? `1px solid ${t.borderAccent}` : "1px solid transparent",
                    background: active ? t.accentSoft : "transparent",
                    color: active ? t.accent : t.textPrimary,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: active ? 700 : 500,
                    fontFamily: "'Inter', sans-serif",
                    textAlign: "left",
                  }}
                  onMouseEnter={(e) => {
                    if (!active) e.currentTarget.style.background = t.surfaceGlassHover;
                  }}
                  onMouseLeave={(e) => {
                    if (!active) e.currentTarget.style.background = "transparent";
                  }}
                >
                  <span>{new Date(item.start_at).toLocaleString()}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 999,
                        fontSize: 10,
                        fontWeight: 700,
                        background: t.successBg,
                        color: t.success,
                      }}
                    >
                      Available
                    </span>
                    {active ? <span style={{ fontWeight: 800 }}>✓</span> : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default function TemporaryCandidateDashboard({ onLogout } = {}) {
  const { user, accessToken } = useAuthStore();
  const socket = useSocket(accessToken);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch {}
    return "dark";
  });
  const t = THEMES[theme];
  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setTheme(e.newValue);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const validationTimerRef = useRef(null);
  const validationBusyRef = useRef(false);
  const stableFramesRef = useRef(0);
  const firstLoadResolvedRef = useRef(false);

  const [rows, setRows] = useState([]);
  const [active, setActive] = useState(null);
  const [activeInterview, setActiveInterview] = useState(null);
  const [session, setSession] = useState("");
  const [setupLocation, setSetupLocation] = useState(null);
  const [bypassLocation, setBypassLocation] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [liveValidation, setLiveValidation] = useState(
    "Move your complete face inside the oval.",
  );
  const [canAccept, setCanAccept] = useState(false);
  const [capturedImage, setCapturedImage] = useState("");
  const [photoStatus, setPhotoStatus] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [resumeError, setResumeError] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [dobError, setDobError] = useState("");
  const resumeInputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clock, setClock] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(
    async (silent = false) => {
      if (!accessToken) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const response = await axios.get(`${API}/api/interviews/candidate/mine`, {
          headers,
        });
        setRows(Array.isArray(response.data) ? response.data : []);
        if (!active) setPhotoError("");
      } catch (error) {
        if (!silent) {
          setPhotoError(
            error.response?.data?.detail ||
              "Unable to load your interview assignments.",
          );
        }
      } finally {
        firstLoadResolvedRef.current = true;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, headers, active],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => load(true);
    socket.on("interview_assignment_updated", sync);
    socket.on("interview_assignment_created", sync);
    socket.on("interview_started", sync);
    socket.on("interview_control_command", sync);
    socket.on("connect", sync);
    return () => {
      socket.off("interview_assignment_updated", sync);
      socket.off("interview_assignment_created", sync);
      socket.off("interview_started", sync);
      socket.off("interview_control_command", sync);
      socket.off("connect", sync);
    };
  }, [socket, load]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const openSetup = async (assignment) => {
    setActive(assignment);
    try {
      const refreshed = await axios.get(
        `${API}/api/interviews/candidate/mine`,
        { headers },
      );
      const latest = Array.isArray(refreshed.data)
        ? refreshed.data.find(
            (item) => item.assignment_id === assignment.assignment_id,
          )
        : null;
      if (latest) setActive(latest);
    } catch (error) {
      console.error("Unable to refresh available sessions:", error);
    }
    setSession(assignment.selected_session_id || "");
    setSetupLocation(assignment.setup_location || null);
    setBypassLocation(false);
    setCapturedImage("");
    setPhotoStatus("");
    setPhotoError("");
    setResumeFile(null);
    setResumeError("");
    setDateOfBirth(assignment.date_of_birth || assignment.candidate?.date_of_birth || "");
    setDobError("");
    setCameraOpen(false);
  };

  const startCamera = async () => {
    setPhotoError("");
    setPhotoStatus("Requesting camera permission...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch (error) {
      setPhotoStatus("");
      setPhotoError(
        error.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in Windows and try again."
          : "Unable to access the camera. Check that it is connected and not being used by another app.",
      );
    }
  };

  useEffect(() => {
    if (!cameraOpen || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    video
      .play()
      .then(() => {
        setCameraReady(true);
        setPhotoStatus("Center your face and look directly at the camera.");
      })
      .catch(() =>
        setPhotoError("Could not start the camera preview. Please retry."),
      );
  }, [cameraOpen]);

  const validateLiveFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (
      validationBusyRef.current ||
      !cameraReady ||
      !video ||
      !canvas ||
      video.readyState < 2 ||
      !video.videoWidth
    )
      return;

    validationBusyRef.current = true;

    try {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext("2d");
      if (!context) throw new Error("Unable to inspect camera frame.");

      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = canvas.toDataURL("image/jpeg", 0.78);

      const response = await fetch(FACE_VALIDATION_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frame }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result?.candidate_action ||
            result?.message ||
            "Face validation service unavailable.",
        );
      }

      const accepted =
        result?.accepted === true &&
        String(result?.detail || "").toLowerCase() === "reference_face_ok";

      if (!accepted) {
        stableFramesRef.current = 0;
        setCanAccept(false);
        setLiveValidation(
          result?.candidate_action ||
            result?.message ||
            "Move your complete face inside the oval. Check your lighting.",
        );
      } else {
        stableFramesRef.current += 1;

        if (stableFramesRef.current >= 3) {
          setCanAccept(true);
          setLiveValidation(
            "✓ Face position and lighting are good. You can accept your photo.",
          );
        } else {
          setCanAccept(false);
          setLiveValidation(
            `Face detected. Hold still... (${stableFramesRef.current}/3)`,
          );
        }
      }
    } catch (error) {
      stableFramesRef.current = 0;
      setCanAccept(false);
      setLiveValidation(
        error.message || "Unable to validate your face. Please try again.",
      );
    } finally {
      validationBusyRef.current = false;
    }
  }, [cameraReady]);

  useEffect(() => {
    if (!cameraOpen || !cameraReady) return;

    stableFramesRef.current = 0;
    setCanAccept(false);
    setLiveValidation("Move your complete face inside the oval.");

    validateLiveFrame();
    validationTimerRef.current = window.setInterval(validateLiveFrame, 1100);

    return () => {
      if (validationTimerRef.current) {
        clearInterval(validationTimerRef.current);
        validationTimerRef.current = null;
      }
    };
  }, [cameraOpen, cameraReady, validateLiveFrame]);

  const captureAndValidate = async () => {
    if (!canAccept) {
      setPhotoError(
        "Please position your face inside the oval and wait until live validation passes.",
      );
      return;
    }
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth) {
      setPhotoError(
        "Camera is not ready yet. Wait for the preview and try again.",
      );
      return;
    }

    setSaving(true);
    setPhotoError("");
    setPhotoStatus("Capturing and checking your photo...");
    try {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not capture the camera image.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = canvas.toDataURL("image/jpeg", 0.92);

      const validationResponse = await fetch(FACE_VALIDATION_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frame: imageData }),
      });
      const result = await validationResponse.json().catch(() => ({}));
      if (!validationResponse.ok) {
        const detail =
          typeof result.detail === "object" ? result.detail : result;
        throw new Error(
          detail?.candidate_action ||
            detail?.message ||
            (typeof result.detail === "string"
              ? result.detail
              : "Face validation service failed."),
        );
      }
      if (
        result.accepted !== true ||
        String(result.detail || "").toLowerCase() !== "reference_face_ok"
      ) {
        throw new Error(
          result.candidate_action ||
            result.message ||
            "Photo not accepted. Make sure only your face is visible, well lit, and clearly inside the frame.",
        );
      }

      setCapturedImage(imageData);
      setPhotoStatus(
        "Photo accepted. Select an available session, then complete setup.",
      );
      stopCamera();
      setCameraOpen(false);
    } catch (error) {
      setPhotoStatus("");
      setPhotoError(
        error.message || "Photo validation failed. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResumeChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const ext = file.name.includes(".")
      ? "." + file.name.split(".").pop().toLowerCase()
      : "";
    const isPdfMime =
      !file.type || file.type.toLowerCase() === "application/pdf";
    if (ext !== ".pdf" || !isPdfMime) {
      setResumeError("Only PDF files (.pdf) are allowed.");
      setResumeFile(null);
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setResumeError("Resume is too large. Maximum allowed size is 5 MB.");
      setResumeFile(null);
      event.target.value = "";
      return;
    }
    setResumeError("");
    setResumeFile(file);
  };

  const formatFileSize = (bytes) => {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  };

  const todayIso = new Date().toISOString().split("T")[0];

  const completeSetup = async () => {
    if (
      !active ||
      !capturedImage ||
      (!resumeFile && !active.has_resume) ||
      !dateOfBirth ||
      !session ||
      (!setupLocation && !bypassLocation)
    ) {
      if (!resumeFile && !active.has_resume) {
        setResumeError("Please upload your resume in PDF format.");
      }
      if (!dateOfBirth) {
        setDobError("Date of birth is required.");
      }
      return;
    }
    if (dateOfBirth >= todayIso) {
      setDobError("Please enter a valid date of birth in the past.");
      return;
    }

    setSaving(true);
    setPhotoError("");
    setResumeError("");
    setDobError("");
    try {
      await axios.post(
        `${API}/api/interviews/assignments/${active.assignment_id}/profile`,
        {
          image_url: capturedImage,
          valid: true,
          face_count: 1,
          issues: [],
          suggestions: [],
          date_of_birth: dateOfBirth,
        },
        { headers },
      );

      if (resumeFile) {
        const formData = new FormData();
        formData.append("file", resumeFile);
        await axios.post(
          `${API}/api/interviews/assignments/${active.assignment_id}/resume`,
          formData,
          { headers },
        );
      }

      await axios.post(
        `${API}/api/interviews/assignments/${active.assignment_id}/session`,
        { session_id: session },
        { headers },
      );
      stopCamera();
      setActive(null);
      setCapturedImage("");
      setResumeFile(null);
      setDateOfBirth("");
      await load(true);
    } catch (error) {
      setPhotoError(
        error.response?.data?.detail ||
          error.message ||
          "Could not save your profile and session.",
      );
    } finally {
      setSaving(false);
    }
  };

  const closeSetup = () => {
    stopCamera();
    setActive(null);
    setCapturedImage("");
    setResumeFile(null);
    setResumeError("");
    setDateOfBirth("");
    setDobError("");
    setCameraOpen(false);
    setPhotoError("");
    setPhotoStatus("");
  };

  const candidateName = user?.name || rows[0]?.candidate?.name || "";

  const counts = useMemo(() => {
    const out = {
      all: rows.length,
      "action-required": 0,
      ready: 0,
      live: 0,
      completed: 0,
    };
    for (const item of rows) {
      const meta = getAssignmentMeta(item, t);
      if (Object.prototype.hasOwnProperty.call(out, meta.bucket)) {
        out[meta.bucket] += 1;
      }
    }
    return out;
  }, [rows, t]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((item) => {
      const meta = getAssignmentMeta(item, t);
      if (filter !== "all" && meta.bucket !== filter) return false;
      if (!q) return true;
      const haystack = [
        item.interview?.name,
        item.interview?.description,
        item.assignment_id,
        item.selected_session_id,
        item.interview_status,
        item.profile_setup_status,
        item.project_name,
        meta.label,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
        .join(" ");
      return haystack.includes(q);
    });
  }, [rows, searchQuery, filter, t]);

  if (activeInterview) {
    return (
      <InterviewCandidateRoom
        assignment={activeInterview}
        onExit={() => {
          setActiveInterview(null);
          load(true);
        }}
      />
    );
  }

  if (loading && !firstLoadResolvedRef.current) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: t.canvas,
          color: t.textMuted,
          fontSize: 14,
          fontFamily: "'Inter', sans-serif",
          transition: "background 0.6s ease",
        }}
      >
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
          @keyframes spinFluid { to { transform: rotate(360deg); } }
        `}</style>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ position: "relative", width: 44, height: 44 }}>
            <span
              style={{
                position: "absolute",
                inset: 0,
                border: `3px solid ${t.border}`,
                borderTopColor: t.accent,
                borderRightColor: t.accent2,
                borderRadius: "50%",
                animation: "spinFluid 1s linear infinite",
              }}
            />
          </div>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", letterSpacing: 0.5 }}>
            Preparing your interview workspace
          </div>
        </div>
      </div>
    );
  }

  const hour = clock.getHours();
  const greeting =
    hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Good night";
  const timeText = clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateText = clock.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const readyCount = counts.ready + counts.live;

  return (
    <div
      style={{
        minHeight: "100vh",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        background: t.canvas,
        backgroundImage: t.canvasTint,
        overflow: "hidden",
        color: t.textPrimary,
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        transition: "background 0.7s ease, color 0.6s ease",
        position: "relative",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes spinFluid { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(14px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes pulseDot { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(1.4); } }
        @keyframes cardEnter { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes gradientShift { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
        @keyframes floatBlob {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(30px, -20px) scale(1.08); }
          66% { transform: translate(-20px, 30px) scale(0.94); }
        }
        @keyframes shine {
          0% { transform: translateX(-120%) skewX(-20deg); }
          100% { transform: translateX(220%) skewX(-20deg); }
        }

        .cta-shine::before {
          content: "";
          position: absolute;
          top: 0; left: 0; bottom: 0;
          width: 40%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent);
          transform: translateX(-120%) skewX(-20deg);
          pointer-events: none;
        }
        .cta-shine:hover::before { animation: shine 0.9s ease; }

        ::-webkit-scrollbar { width: 10px; height: 10px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: ${t.borderStrong}; border-radius: 999px; border: 2px solid transparent; background-clip: padding-box; }
        ::-webkit-scrollbar-thumb:hover { background: ${t.accent}; background-clip: padding-box; }

        .gradient-text {
          background: ${t.accentGradient};
          background-size: 200% 200%;
          animation: gradientShift 6s ease infinite;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          color: transparent;
          display: inline-block;
        }
        .clock-gradient {
          background: ${t.accentGradient};
          background-size: 200% 200%;
          animation: gradientShift 6s ease infinite;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          color: transparent;
          display: inline-block;
          line-height: 1;
        }
        .avatar-gradient {
          background: ${t.accentGradient};
          background-size: 200% 200%;
          animation: gradientShift 6s ease infinite;
        }

        button, a, input, select, textarea { transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.25s ease, opacity 0.25s ease; }
      `}</style>

      <div
        style={{
          position: "absolute",
          top: "-10%",
          left: "-10%",
          width: 500,
          height: 500,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${t.accent}22 0%, transparent 65%)`,
          filter: "blur(40px)",
          animation: "floatBlob 22s ease-in-out infinite",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: "-15%",
          right: "-10%",
          width: 620,
          height: 620,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${t.accent3}18 0%, transparent 65%)`,
          filter: "blur(50px)",
          animation: "floatBlob 28s ease-in-out infinite",
          pointerEvents: "none",
        }}
      />

      <header
        style={{
          height: 68,
          padding: "0 28px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
          borderBottom: `1px solid ${t.border}`,
          background: t.surface,
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          position: "relative",
          zIndex: 10,
          transition: "background 0.55s ease, border-color 0.5s ease",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
            <span
              style={{
                fontSize: 10.5,
                color: t.textMuted,
                letterSpacing: 1.2,
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              Interview Workspace
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {candidateName && (
            <div
              style={{
                position: "relative",
                cursor: "default",
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "5px 14px 5px 5px",
                borderRadius: 999,
                background: t.surfaceGlass,
                border: `1px solid ${t.border}`,
              }}
            >
              <div
                className="avatar-gradient"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: 0.3,
                }}
              >
                {String(candidateName).charAt(0).toUpperCase()}
              </div>
              <span style={{ fontSize: 13, color: t.textPrimary, fontWeight: 600, letterSpacing: 0.1 }}>
                {candidateName}
              </span>
            </div>
          )}

          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <IconMorphButton
            theme={theme}
            refreshing={refreshing}
            loading={loading}
            onClick={() => load(false)}
          />
          <LogoutButton onLogout={onLogout} theme={theme} />
        </div>
      </header>

      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "32px 32px 40px", position: "relative", zIndex: 1 }}>
        <div style={{ maxWidth: 1440, margin: "0 auto" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)",
              gap: 24,
              marginBottom: 32,
              animation: "cardEnter 0.5s ease",
            }}
          >
            <div
              style={{
                background: t.cardSurface,
                backdropFilter: "blur(24px)",
                WebkitBackdropFilter: "blur(24px)",
                border: `1px solid ${t.border}`,
                borderRadius: 24,
                padding: "32px 34px",
                position: "relative",
                overflow: "hidden",
                boxShadow: t.name === "light" ? "0 8px 30px rgba(20,28,60,0.08)" : "none",
                transition: "background 0.55s ease, border-color 0.5s ease, box-shadow 0.5s ease",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: -80,
                  right: -80,
                  width: 260,
                  height: 260,
                  borderRadius: "50%",
                  background: t.accentGradient,
                  opacity: t.name === "light" ? 0.18 : 0.14,
                  filter: "blur(60px)",
                  animation: "floatBlob 18s ease-in-out infinite",
                }}
              />
              <div style={{ position: "relative", zIndex: 1 }}>
                <div
                  style={{
                    fontSize: 11,
                    color: t.textMuted,
                    letterSpacing: 1.4,
                    textTransform: "uppercase",
                    fontWeight: 700,
                    marginBottom: 12,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <span style={{ display: "inline-block", width: 24, height: 1, background: t.accentGradient }} />
                  {dateText}
                </div>
                <h1
                  style={{
                    fontSize: 34,
                    fontWeight: 700,
                    margin: 0,
                    marginBottom: 10,
                    color: t.textPrimary,
                    fontFamily: "'Space Grotesk', sans-serif",
                    letterSpacing: -1,
                    lineHeight: 1.15,
                  }}
                >
                  {greeting}
                  {candidateName ? (
                    <span className="gradient-text">, {candidateName.split(" ")[0]}</span>
                  ) : null}
                </h1>
                <p style={{ fontSize: 14.5, color: t.textSecondary, margin: 0, lineHeight: 1.65, maxWidth: 560 }}>
                  Complete your profile photo and choose an available interview session. Once setup is complete, enter your interview room when scheduled.
                </p>
                <div style={{ display: "flex", gap: 12, marginTop: 22, flexWrap: "wrap" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 14px",
                      borderRadius: 999,
                      background: t.surfaceGlass,
                      border: `1px solid ${t.border}`,
                    }}
                  >
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: t.success,
                        boxShadow: `0 0 6px ${t.success}`,
                        animation: "pulseDot 1.5s ease-in-out infinite",
                      }}
                    />
                    <span style={{ fontSize: 12, color: t.textSecondary, fontWeight: 600 }}>Auto-sync active</span>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 14px",
                      borderRadius: 999,
                      background: t.surfaceGlass,
                      border: `1px solid ${t.border}`,
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={t.textMuted} strokeWidth="2.2">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    <span style={{ fontSize: 12, color: t.textSecondary, fontWeight: 600 }}>End-to-end encrypted</span>
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                background: t.cardSurface,
                backdropFilter: "blur(24px)",
                WebkitBackdropFilter: "blur(24px)",
                border: `1px solid ${t.border}`,
                borderRadius: 24,
                padding: 28,
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "center",
                textAlign: "center",
                position: "relative",
                overflow: "hidden",
                boxShadow: t.name === "light" ? "0 8px 30px rgba(20,28,60,0.08)" : "none",
                transition: "background 0.55s ease, border-color 0.5s ease, box-shadow 0.5s ease",
              }}
            >
              <div style={{ position: "absolute", inset: 0, background: t.accentGradientSoft, opacity: 0.7 }} />
              <div style={{ position: "relative", zIndex: 1 }}>
                <div
                  style={{
                    fontSize: 10.5,
                    color: t.textMuted,
                    letterSpacing: 1.5,
                    textTransform: "uppercase",
                    fontWeight: 700,
                    marginBottom: 8,
                  }}
                >
                  Local Time
                </div>
                <div
                  className="clock-gradient"
                  style={{
                    fontSize: 52,
                    fontWeight: 700,
                    fontFamily: "'Space Grotesk', sans-serif",
                    letterSpacing: -2,
                  }}
                >
                  {timeText}
                </div>
                <div style={{ fontSize: 13, color: t.textSecondary, marginTop: 8, fontWeight: 500, letterSpacing: 0.3 }}>
                  {clock.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 16,
              marginBottom: 28,
              animation: "cardEnter 0.55s ease",
            }}
          >
            <StatOrb
              theme={theme}
              label="Total Assigned"
              value={counts.all}
              total={Math.max(counts.all, 1)}
              color={t.accent}
              gradient={t.accentGradient}
              icon={
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="4" y="4" width="16" height="16" rx="2" />
                  <path d="M9 10h6M9 14h4" />
                </svg>
              }
            />
            <StatOrb
              theme={theme}
              label="Ready to Enter"
              value={readyCount}
              total={Math.max(counts.all, 1)}
              color={t.success}
              gradient={t.successGradient}
              icon={
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              }
            />
            <StatOrb
              theme={theme}
              label="Action Required"
              value={counts["action-required"]}
              total={Math.max(counts.all, 1)}
              color={t.warning}
              gradient={t.warningGradient}
              icon={
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
            <StatOrb
              theme={theme}
              label="Completed"
              value={counts.completed}
              total={Math.max(counts.all, 1)}
              color={t.textSecondary}
              gradient={`linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`}
              icon={
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              }
            />
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 14,
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div>
              <h3
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: t.textPrimary,
                  margin: 0,
                  fontFamily: "'Space Grotesk', sans-serif",
                  letterSpacing: -0.4,
                }}
              >
                Your Interviews
              </h3>
              <p style={{ fontSize: 12.5, color: t.textMuted, margin: "4px 0 0", letterSpacing: 0.2 }}>
                Live updates are pushed instantly. Press refresh only if you need to recover after a connection issue.
              </p>
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <SearchAndFilter
              theme={theme}
              query={searchQuery}
              onQuery={setSearchQuery}
              filter={filter}
              onFilter={setFilter}
              counts={counts}
            />
          </div>

          {photoError && !active ? (
            <div
              style={{
                background: t.dangerBg,
                border: `1px solid ${t.danger}55`,
                color: t.danger,
                borderRadius: 14,
                padding: 16,
                fontSize: 14,
                marginBottom: 20,
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, marginTop: 1 }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{photoError}</span>
            </div>
          ) : null}

          {filteredRows.length === 0 ? (
            <div
              style={{
                background: t.cardSurface,
                backdropFilter: "blur(20px)",
                WebkitBackdropFilter: "blur(20px)",
                border: `1px dashed ${t.borderStrong}`,
                borderRadius: 20,
                padding: "56px 24px",
                color: t.textMuted,
                fontSize: 14,
                textAlign: "center",
                boxShadow: t.name === "light" ? "0 6px 20px rgba(20,28,60,0.06)" : "none",
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: "50%",
                  background: t.accentGradientSoft,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                  border: `1px solid ${t.border}`,
                }}
              >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={t.accent} strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <div
                style={{
                  color: t.textPrimary,
                  fontWeight: 700,
                  marginBottom: 4,
                  fontSize: 16,
                  fontFamily: "'Space Grotesk', sans-serif",
                }}
              >
                {searchQuery || filter !== "all"
                  ? "No matching interviews"
                  : "No interview assignments yet"}
              </div>
              <div>
                {searchQuery || filter !== "all"
                  ? "Try adjusting your search or filter."
                  : "Assigned interviews will appear here once scheduled by your interviewer."}
              </div>
              {(searchQuery || filter !== "all") && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setFilter("all");
                  }}
                  style={{
                    marginTop: 16,
                    padding: "8px 18px",
                    fontSize: 12,
                    fontWeight: 700,
                    background: t.accentGradient,
                    color: "#ffffff",
                    border: "none",
                    borderRadius: 999,
                    cursor: "pointer",
                    fontFamily: "'Inter', sans-serif",
                    letterSpacing: 0.4,
                    boxShadow: t.glowAccent,
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))",
                gap: 20,
                alignItems: "stretch",
              }}
            >
              {filteredRows.map((assignment, idx) => (
                <InterviewCard
                  key={assignment.assignment_id}
                  assignment={assignment}
                  theme={theme}
                  index={idx}
                  candidateFallbackName={candidateName}
                  onOpenSetup={openSetup}
                  onEnterInterview={setActiveInterview}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {active && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            background: t.overlay,
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            animation: "fadeIn 0.2s ease",
          }}
        >
          <section
            style={{
              width: "min(1080px, calc(100vw - 32px))",
              maxHeight: "calc(100vh - 32px)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              boxSizing: "border-box",
              borderRadius: 20,
              border: `1px solid ${t.borderStrong}`,
              background: t.surfaceElevated,
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
              animation: "slideUp 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)",
            }}
          >
            {/* MODAL HEADER */}
            <div
              style={{
                padding: "16px 24px",
                borderBottom: `1px solid ${t.border}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 14,
                flexShrink: 0,
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: -40,
                  right: -40,
                  width: 170,
                  height: 170,
                  borderRadius: "50%",
                  background: t.accentGradientSoft,
                  filter: "blur(40px)",
                  pointerEvents: "none",
                }}
              />
              <div style={{ position: "relative", zIndex: 1 }}>
                <div
                  style={{
                    fontSize: 10,
                    letterSpacing: 1.4,
                    textTransform: "uppercase",
                    fontWeight: 700,
                    color: t.accent,
                    marginBottom: 3,
                  }}
                >
                  Profile Setup · {active.interview?.name || "Interview"}
                </div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: 20,
                    fontWeight: 700,
                    color: t.textPrimary,
                    fontFamily: "'Space Grotesk', sans-serif",
                    letterSpacing: -0.3,
                  }}
                >
                  Complete your interview profile
                </h2>
              </div>
              <button
                onClick={closeSetup}
                aria-label="Close setup modal"
                style={{
                  position: "relative",
                  zIndex: 1,
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  border: `1px solid ${t.borderStrong}`,
                  background: t.surfaceGlass,
                  color: t.textPrimary,
                  fontSize: 20,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                ×
              </button>
            </div>

            {/* MODAL BODY — 2-column layout so everything fits on screen */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                padding: "18px 24px",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1.08fr) minmax(0, 0.92fr)",
                  gap: 20,
                  alignItems: "start",
                }}
              >
                {/* LEFT COLUMN: Camera Verification + Resume Upload */}
                <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: 0.7,
                      textTransform: "uppercase",
                      color: t.textMuted,
                    }}
                  >
                    1. Profile Photo Verification *
                  </div>

                  {!capturedImage ? (
                    <div
                      style={{
                        position: "relative",
                        width: "100%",
                        height: 248,
                        overflow: "hidden",
                        borderRadius: 14,
                        border: `1px solid ${t.borderStrong}`,
                        background: "#05070e",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      {cameraOpen ? (
                        <>
                          <video
                            ref={videoRef}
                            autoPlay
                            muted
                            playsInline
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                              transform: "scaleX(-1)",
                            }}
                          />
                          <div
                            style={{
                              position: "absolute",
                              inset: 0,
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "center",
                              pointerEvents: "none",
                            }}
                          >
                            <div
                              style={{
                                width: "min(38%, 155px)",
                                height: "74%",
                                border: `3px solid ${canAccept ? t.success : t.accent}`,
                                borderRadius: "50%",
                                boxShadow: "0 0 0 999px rgba(0,0,0,0.42), inset 0 0 18px rgba(0,0,0,0.35)",
                                transition: "border-color 0.25s ease",
                              }}
                            />
                            <div
                              style={{
                                marginTop: 8,
                                padding: "5px 11px",
                                borderRadius: 999,
                                background: "rgba(7, 12, 24, 0.85)",
                                color: "#ffffff",
                                fontSize: 11.5,
                                fontWeight: 700,
                              }}
                            >
                              Fit your complete face inside the oval
                            </div>
                          </div>
                        </>
                      ) : (
                        <div
                          style={{
                            display: "grid",
                            placeItems: "center",
                            gap: 7,
                            color: "#a8afc7",
                            textAlign: "center",
                            padding: 16,
                          }}
                        >
                          <div
                            style={{
                              width: 46,
                              height: 46,
                              borderRadius: "50%",
                              background: t.accentGradientSoft,
                              border: `1px solid ${t.borderAccent}`,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: t.accent,
                            }}
                          >
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                              <circle cx="12" cy="13" r="4" />
                            </svg>
                          </div>
                          <b style={{ color: "#f1f3fb", fontSize: 13.5 }}>Camera photo required</b>
                          <span style={{ fontSize: 12, maxWidth: 320, lineHeight: 1.45 }}>
                            Only one clearly visible face is allowed. Allow camera access when prompted.
                          </span>
                        </div>
                      )}
                      <canvas ref={canvasRef} style={{ display: "none" }} />
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "grid",
                        justifyItems: "center",
                        gap: 8,
                        padding: 12,
                        borderRadius: 14,
                        background: t.surfaceGlass,
                        border: `1px solid ${t.success}55`,
                      }}
                    >
                      <img
                        src={capturedImage}
                        alt="Validated profile preview"
                        style={{
                          width: "min(100%, 310px)",
                          maxHeight: 185,
                          objectFit: "contain",
                          borderRadius: 10,
                        }}
                      />
                      <div style={{ color: t.success, fontWeight: 700, fontSize: 12.5, display: "flex", alignItems: "center", gap: 6 }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        Photo passed face validation
                      </div>
                    </div>
                  )}

                  {cameraOpen && (
                    <div
                      style={{
                        padding: "8px 12px",
                        borderRadius: 10,
                        background: canAccept ? t.successBg : t.warningBg,
                        border: `1px solid ${canAccept ? `${t.success}55` : `${t.warning}55`}`,
                        color: canAccept ? t.success : t.warning,
                        fontSize: 12.5,
                        fontWeight: 600,
                      }}
                    >
                      {liveValidation}
                    </div>
                  )}

                  {photoStatus && (
                    <div
                      style={{
                        padding: "8px 12px",
                        borderRadius: 10,
                        background: t.infoBg,
                        border: `1px solid ${t.borderAccent}`,
                        color: t.info,
                        fontSize: 12.5,
                      }}
                    >
                      {photoStatus}
                    </div>
                  )}

                  {photoError && (
                    <div
                      style={{
                        padding: "8px 12px",
                        borderRadius: 10,
                        background: t.dangerBg,
                        border: `1px solid ${t.danger}55`,
                        color: t.danger,
                        fontSize: 12.5,
                      }}
                    >
                      {photoError}
                    </div>
                  )}

                  {!capturedImage ? (
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      {!cameraOpen ? (
                        <button
                          type="button"
                          onClick={startCamera}
                          style={{
                            padding: "10px 18px",
                            border: "none",
                            borderRadius: 10,
                            background: t.accentGradient,
                            color: "#ffffff",
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: "pointer",
                            boxShadow: t.glowAccent,
                          }}
                        >
                          Open Camera
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!cameraReady || !canAccept || saving}
                          onClick={captureAndValidate}
                          style={{
                            padding: "10px 18px",
                            border: "none",
                            borderRadius: 10,
                            background: !cameraReady || !canAccept || saving ? t.borderStrong : t.accentGradient,
                            color: "#ffffff",
                            fontWeight: 700,
                            fontSize: 13,
                            cursor: !cameraReady || !canAccept || saving ? "not-allowed" : "pointer",
                            boxShadow: !cameraReady || !canAccept || saving ? "none" : t.glowAccent,
                          }}
                        >
                          {saving ? "Checking photo..." : "Capture and Validate"}
                        </button>
                      )}
                      {cameraOpen && (
                        <button
                          type="button"
                          onClick={() => {
                            stopCamera();
                            setCameraOpen(false);
                            setPhotoStatus("");
                          }}
                          style={{
                            padding: "10px 15px",
                            borderRadius: 10,
                            border: `1px solid ${t.borderStrong}`,
                            background: t.surfaceGlass,
                            color: t.textSecondary,
                            fontWeight: 600,
                            fontSize: 12.5,
                            cursor: "pointer",
                          }}
                        >
                          Turn Camera Off
                        </button>
                      )}
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setCapturedImage("");
                          setPhotoStatus("");
                          startCamera();
                        }}
                        style={{
                          padding: "9px 15px",
                          borderRadius: 10,
                          border: `1px solid ${t.borderStrong}`,
                          background: t.surfaceGlass,
                          color: t.textSecondary,
                          fontWeight: 600,
                          fontSize: 12.5,
                          cursor: "pointer",
                        }}
                      >
                        Retake Photo
                      </button>
                    </div>
                  )}

                  {/* RESUME UPLOAD CARD */}
                  <div
                    style={{
                      marginTop: 4,
                      padding: "13px 14px",
                      borderRadius: 14,
                      border: `1px solid ${resumeFile || active.has_resume ? `${t.success}55` : t.borderStrong}`,
                      background: t.surfaceGlass,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 8,
                            background: resumeFile || active.has_resume ? t.successBg : t.accentSoft,
                            border: `1px solid ${resumeFile || active.has_resume ? `${t.success}55` : t.borderAccent}`,
                            color: resumeFile || active.has_resume ? t.success : t.accent,
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <line x1="16" y1="13" x2="8" y2="13" />
                            <line x1="16" y1="17" x2="8" y2="17" />
                          </svg>
                        </span>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: t.textPrimary, fontFamily: "'Space Grotesk', sans-serif" }}>
                            2. Upload Resume *
                            <span style={{ fontSize: 11, fontWeight: 600, color: t.warning, marginLeft: 6 }}>
                              (Required · PDF only · Max 5 MB)
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <input
                      ref={resumeInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleResumeChange}
                      style={{ display: "none" }}
                    />

                    {resumeFile ? (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          padding: "8px 11px",
                          borderRadius: 10,
                          background: t.successBg,
                          border: `1px solid ${t.success}44`,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 12.5,
                              fontWeight: 700,
                              color: t.textPrimary,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {resumeFile.name}
                          </div>
                          <div style={{ fontSize: 11, color: t.success, fontWeight: 600 }}>
                            {formatFileSize(resumeFile.size)} · Ready to upload
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => resumeInputRef.current?.click()}
                            style={{
                              padding: "6px 10px",
                              borderRadius: 8,
                              border: `1px solid ${t.borderStrong}`,
                              background: t.surfaceGlass,
                              color: t.textSecondary,
                              fontSize: 11.5,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Change
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResumeFile(null);
                              setResumeError("");
                              if (resumeInputRef.current) resumeInputRef.current.value = "";
                            }}
                            style={{
                              padding: "6px 10px",
                              borderRadius: 8,
                              border: `1px solid ${t.danger}55`,
                              background: t.dangerBg,
                              color: t.danger,
                              fontSize: 11.5,
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 12, color: t.textMuted, lineHeight: 1.45, flex: 1 }}>
                          {active.resume_filename
                            ? `Current resume: ${active.resume_filename}`
                            : "Share your resume so your interviewer can review your background and projects."}
                        </span>
                        <button
                          type="button"
                          onClick={() => resumeInputRef.current?.click()}
                          style={{
                            padding: "8px 14px",
                            borderRadius: 9,
                            border: `1px solid ${t.borderAccent}`,
                            background: t.accentSoft,
                            color: t.accent,
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {active.resume_filename ? "Replace Resume" : "Choose File"}
                        </button>
                      </div>
                    )}

                    {resumeError && (
                      <div style={{ fontSize: 12, color: t.danger, fontWeight: 600 }}>
                        {resumeError}
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT COLUMN: Date of Birth + Session Picker + Location Verification */}
                <div style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
                  <div>
                    <label
                      style={{
                        display: "block",
                        marginBottom: 7,
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: 0.7,
                        textTransform: "uppercase",
                        color: t.textMuted,
                      }}
                    >
                      3. Date of Birth *
                    </label>
                    <ThemedDobPicker
                      value={dateOfBirth}
                      maxDate={todayIso}
                      theme={theme}
                      hasError={Boolean(dobError)}
                      onChange={(val) => {
                        setDateOfBirth(val);
                        setDobError("");
                      }}
                    />
                    {dobError && (
                      <div style={{ marginTop: 6, fontSize: 12, color: t.danger, fontWeight: 600 }}>
                        {dobError}
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      style={{
                        display: "block",
                        marginBottom: 7,
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: 0.7,
                        textTransform: "uppercase",
                        color: t.textMuted,
                      }}
                    >
                      4. Choose an available interview session *
                    </label>
                    <ThemedSessionSelect
                      value={session}
                      sessions={active.sessions || []}
                      theme={theme}
                      onChange={setSession}
                    />

                    {!(active.sessions || []).length && (
                      <p
                        style={{
                          marginTop: 8,
                          marginBottom: 0,
                          padding: "9px 12px",
                          borderRadius: 10,
                          background: t.dangerBg,
                          border: `1px solid ${t.danger}55`,
                          color: t.danger,
                          fontSize: 12.5,
                        }}
                      >
                        No available sessions found for this interview. Please ask the interviewer to check the scheduled sessions.
                      </p>
                    )}
                  </div>

                  <div>
                    <div
                      style={{
                        marginBottom: 7,
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: 0.7,
                        textTransform: "uppercase",
                        color: t.textMuted,
                      }}
                    >
                      5. Location Verification *
                    </div>

                    <div
                      style={{
                        padding: "11px 13px",
                        borderRadius: 12,
                        border: `1px solid ${bypassLocation ? t.borderAccent : t.borderStrong}`,
                        background: bypassLocation ? t.accentSoft : t.surfaceGlass,
                        display: "grid",
                        gap: 3,
                      }}
                    >
                      <label
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 9,
                          fontSize: 13,
                          color: t.textPrimary,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={bypassLocation}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setBypassLocation(checked);
                            if (checked) setPhotoError("");
                          }}
                          style={{ width: 16, height: 16, accentColor: t.accent, cursor: "pointer" }}
                        />
                        <span>
                          <b>Bypass location verification</b> (Dev mode)
                        </span>
                      </label>
                      <div style={{ fontSize: 11.5, color: t.textMuted, paddingLeft: 25, lineHeight: 1.4 }}>
                        {bypassLocation
                          ? "Location check bypassed for local testing. You can save without capturing location."
                          : "Toggle on to skip location capture while testing in development."}
                      </div>
                    </div>

                    {!bypassLocation && (
                      <div style={{ marginTop: 12 }}>
                        <LocationCapture
                          assignmentId={active.assignment_id}
                          token={accessToken}
                          stage="setup"
                          onSaved={setSetupLocation}
                          theme={theme}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                padding: "14px 24px",
                borderTop: `1px solid ${t.border}`,
                flexShrink: 0,
              }}
            >
              <div style={{ fontSize: 12, color: t.textMuted }}>
                {!capturedImage
                  ? "Capture & validate your photo to continue."
                  : !resumeFile && !active.has_resume
                    ? "Upload your resume (PDF format required)."
                    : !dateOfBirth
                      ? "Enter your date of birth."
                      : !session
                        ? "Select an available session slot."
                        : !setupLocation && !bypassLocation
                          ? "Confirm your location (or enable dev bypass)."
                          : "All required details are ready."}
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  onClick={closeSetup}
                  disabled={saving}
                  style={{
                    padding: "10px 20px",
                    fontSize: 13,
                    fontWeight: 600,
                    background: "transparent",
                    color: t.textSecondary,
                    border: `1px solid ${t.borderStrong}`,
                    borderRadius: 10,
                    cursor: saving ? "not-allowed" : "pointer",
                    fontFamily: "'Inter', sans-serif",
                  }}
                >
                  Cancel
                </button>
                {(() => {
                  const canSave =
                    Boolean(capturedImage) &&
                    Boolean(resumeFile || active.has_resume) &&
                    Boolean(dateOfBirth) &&
                    Boolean(session) &&
                    Boolean(setupLocation || bypassLocation) &&
                    !saving;
                  return (
                    <button
                      type="button"
                      disabled={!canSave}
                      onClick={completeSetup}
                      style={{
                        padding: "10px 22px",
                        fontSize: 13,
                        fontWeight: 700,
                        background: canSave ? t.accentGradient : t.borderStrong,
                        color: "#ffffff",
                        border: "none",
                        borderRadius: 10,
                        cursor: canSave ? "pointer" : "not-allowed",
                        fontFamily: "'Inter', sans-serif",
                        boxShadow: canSave ? t.glowAccent : "none",
                      }}
                    >
                      {saving ? "Saving..." : "Save Profile & Session"}
                    </button>
                  );
                })()}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
