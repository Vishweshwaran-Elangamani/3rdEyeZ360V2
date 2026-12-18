import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import useSocket from "../../hooks/useSocket";
import CreateInterview from "./CreateInterview";
import InterviewCandidates from "./InterviewCandidates";
import InterviewReportView from "../../components/interview/InterviewReportView";

const API = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000");
const THEME_STORAGE_KEY = "3rdeyez360.theme";

/* ============= Theme system (matched to ExaminerDashboard.jsx) ============= */

const THEMES = {
  dark: {
    name: "dark",
    canvas: "#07080d",
    canvasTint:
      "radial-gradient(ellipse at top left, #10152a 0%, #07080d 50%), radial-gradient(ellipse at bottom right, #1a0f2e 0%, #07080d 60%)",
    surface: "rgba(22, 26, 40, 0.6)",
    surfaceSolid: "#141826",
    surfaceElevated: "rgba(30, 34, 50, 0.85)",
    surfaceGlass: "rgba(255, 255, 255, 0.05)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.08)",
    cardSurface: "rgba(28, 32, 48, 0.72)",
    cardSurfaceHover: "rgba(34, 38, 56, 0.82)",
    panelBg: "#0f1220",
    border: "rgba(255, 255, 255, 0.09)",
    borderStrong: "rgba(255, 255, 255, 0.16)",
    borderAccent: "rgba(91, 140, 255, 0.45)",
    textPrimary: "#ffffff",
    textSecondary: "#d5daea",
    textMuted: "#98a0ba",
    textFaint: "#6b7286",
    accent: "#5b8cff",
    accent2: "#a065ff",
    accent3: "#ff6ec7",
    accentGradient:
      "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
    accentGradientSoft:
      "linear-gradient(135deg, rgba(91,140,255,0.15) 0%, rgba(160,101,255,0.15) 50%, rgba(255,110,199,0.15) 100%)",
    accentSoft: "rgba(91,140,255,0.12)",
    success: "#57e0a0",
    successGradient: "linear-gradient(135deg, #3ecf8e 0%, #22a37a 100%)",
    successBg: "rgba(62,207,142,0.14)",
    warning: "#f0bd63",
    warningGradient: "linear-gradient(135deg, #ffc94b 0%, #e8850b 100%)",
    warningBg: "rgba(232,176,75,0.14)",
    danger: "#ff8686",
    dangerGradient: "linear-gradient(135deg, #ff7a7a 0%, #d94a4a 100%)",
    dangerBg: "rgba(239,106,106,0.14)",
    info: "#7fb0ff",
    infoBg: "rgba(109,165,255,0.14)",
    overlay: "rgba(3,5,10,0.78)",
    glowAccent:
      "0 8px 32px rgba(91,140,255,0.28), 0 0 60px rgba(160,101,255,0.15)",
    glowSuccess: "0 6px 24px rgba(62,207,142,0.28)",
    glowWarning: "0 6px 24px rgba(232,176,75,0.28)",
    glowDanger: "0 6px 24px rgba(239,106,106,0.28)",
    inputBg: "rgba(255,255,255,0.06)",
  },
  light: {
    name: "light",
    canvas: "#eef1fb",
    canvasTint:
      "radial-gradient(ellipse at top left, #dbe4ff 0%, #eef1fb 45%), radial-gradient(ellipse at bottom right, #ffd9ec 0%, #eef1fb 55%)",
    surface: "rgba(255, 255, 255, 0.82)",
    surfaceSolid: "#ffffff",
    surfaceElevated: "rgba(255, 255, 255, 0.94)",
    surfaceGlass: "rgba(255, 255, 255, 0.65)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.9)",
    cardSurface: "#ffffff",
    cardSurfaceHover: "#fbfcff",
    panelBg: "#ffffff",
    border: "rgba(20, 28, 60, 0.10)",
    borderStrong: "rgba(20, 28, 60, 0.18)",
    borderAccent: "rgba(75, 96, 232, 0.45)",
    textPrimary: "#0b1024",
    textSecondary: "#2a3150",
    textMuted: "#5a6280",
    textFaint: "#98a0ba",
    accent: "#4b60e8",
    accent2: "#7c3aed",
    accent3: "#e94aa8",
    accentGradient:
      "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
    accentGradientSoft:
      "linear-gradient(135deg, rgba(75,96,232,0.12) 0%, rgba(124,58,237,0.12) 50%, rgba(233,74,168,0.12) 100%)",
    accentSoft: "rgba(75,96,232,0.12)",
    success: "#0b8f57",
    successGradient: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    successBg: "rgba(14,165,100,0.16)",
    warning: "#c47908",
    warningGradient: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
    warningBg: "rgba(217,119,6,0.16)",
    danger: "#c81e1e",
    dangerGradient: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
    dangerBg: "rgba(220,38,38,0.14)",
    info: "#2563eb",
    infoBg: "rgba(37,99,235,0.14)",
    overlay: "rgba(20, 28, 60, 0.4)",
    glowAccent:
      "0 12px 40px rgba(75,96,232,0.25), 0 0 60px rgba(124,58,237,0.15)",
    glowSuccess: "0 8px 28px rgba(14,165,100,0.28)",
    glowWarning: "0 8px 28px rgba(217,119,6,0.28)",
    glowDanger: "0 8px 28px rgba(220,38,38,0.28)",
    inputBg: "#ffffff",
  },
};

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch {}
    return "dark";
  });

  useEffect(() => {
    const handler = (e) => {
      if (
        e.key === THEME_STORAGE_KEY &&
        (e.newValue === "light" || e.newValue === "dark")
      ) {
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
      } catch {}
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}

/* ============= Shared UI (matched to ExaminerDashboard.jsx) ============= */

function GlobalStyles({ theme }) {
  const t = THEMES[theme];
  return (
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
        background: ${t.accentGradient}; background-size: 200% 200%; animation: gradientShift 6s ease infinite;
        -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; display: inline-block;
      }
      .clock-gradient {
        background: ${t.accentGradient}; background-size: 200% 200%; animation: gradientShift 6s ease infinite;
        -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; display: inline-block; line-height: 1;
      }
      .avatar-gradient { background: ${t.accentGradient}; background-size: 200% 200%; animation: gradientShift 6s ease infinite; }
      input::placeholder { color: ${t.textMuted}; opacity: 0.85; }
      button, a, input, textarea { transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.25s ease, opacity 0.25s ease; }
    `}</style>
  );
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
        width: 58,
        height: 30,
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
        { top: 18, left: 15, size: 1.5, o: isDark ? 0.6 : 0 },
        { top: 9, left: 20, size: 1.5, o: isDark ? 0.7 : 0 },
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
          left: isDark ? 31 : 3,
          width: 22,
          height: 22,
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
          width="12"
          height="12"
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
          width="13"
          height="13"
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
      title="Refresh"
      style={{
        position: "relative",
        width: 40,
        height: 40,
        borderRadius: 12,
        background: active
          ? t.accentGradient
          : hover
            ? t.surfaceGlassHover
            : t.surfaceGlass,
        border: `1px solid ${active ? "transparent" : hover ? t.borderStrong : t.border}`,
        cursor: active ? "wait" : "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: active ? "#ffffff" : t.textSecondary,
        transition: "all 0.3s ease",
        overflow: "hidden",
        flexShrink: 0,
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
          animation: active
            ? "spinFluid 0.9s cubic-bezier(0.4, 0, 0.2, 1) infinite"
            : "none",
        }}
      >
        <polyline points="23 4 23 10 17 10" />
        <polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    </button>
  );
}

function LogoutButton({ theme }) {
  const t = THEMES[theme];
  const [loading, setLoading] = useState(false);
  const [hover, setHover] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const { refreshToken } = useAuthStore.getState();
      if (refreshToken) {
        try {
          await axios.post(`${API}/api/auth/logout`, {
            refreshtoken: refreshToken,
          });
        } catch {}
      }
    } finally {
      localStorage.removeItem("app-screen");
      localStorage.removeItem("auth-storage");
      localStorage.removeItem("exam-storage");
      useAuthStore.getState().clearAuth();
      window.location.hash = "";
      window.location.reload();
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
        flexShrink: 0,
      }}
    >
      {loading ? (
        <span
          style={{
            width: 14,
            height: 14,
            border: `2px solid ${t.textMuted}44`,
            borderTopColor: t.textPrimary,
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

function GhostButton({ children, onClick, disabled, theme, style }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        padding: "8px 14px",
        fontSize: 12.5,
        fontWeight: 600,
        borderRadius: 10,
        background: hover && !disabled ? t.surfaceGlassHover : t.surfaceGlass,
        color: t.textSecondary,
        border: `1px solid ${hover && !disabled ? t.borderStrong : t.border}`,
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "'Inter', sans-serif",
        transition: "all 0.2s ease",
        opacity: disabled ? 0.5 : 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function GradientButton({
  children,
  onClick,
  disabled,
  theme,
  gradient,
  glow,
  style,
}) {
  const t = THEMES[theme];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="cta-shine"
      style={{
        padding: "9px 18px",
        fontSize: 12.5,
        fontWeight: 700,
        borderRadius: 10,
        background: disabled ? t.borderStrong : gradient || t.accentGradient,
        color: "#ffffff",
        border: "none",
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "'Inter', sans-serif",
        letterSpacing: 0.3,
        boxShadow: disabled ? "none" : glow || t.glowAccent,
        transition: "all 0.2s ease",
        opacity: disabled ? 0.6 : 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
    >
      <span
        style={{
          position: "relative",
          zIndex: 2,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        {children}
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
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={t.border}
          strokeWidth={stroke}
          fill="none"
        />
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

function StatOrb({ label, value, total, subtitle, color, gradient, theme, icon }) {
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
          {subtitle ?? (total > 0 ? `${value} of ${total}` : "No data")}
        </div>
      </div>
    </div>
  );
}

function interviewStatusMeta(item, t) {
  const total = Number(item.candidate_count) || 0;
  const done = Number(item.setup_completed_count) || 0;
  const rawStatus = String(item.status || "PUBLISHED").toUpperCase();
  if (rawStatus === "RUNNING" || rawStatus === "STARTED") {
    return { label: "Running", color: t.success, gradient: t.successGradient, key: "running" };
  }
  if (rawStatus === "COMPLETED" || rawStatus === "TERMINATED") {
    return {
      label: "Completed",
      color: t.textSecondary,
      gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
      key: "completed",
    };
  }
  if (total > 0 && done >= total) {
    return { label: "Ready", color: t.success, gradient: t.successGradient, key: "ready" };
  }
  if (total > 0 && done < total) {
    return { label: "Pending Setup", color: t.warning, gradient: t.warningGradient, key: "pending" };
  }
  return { label: "Published", color: t.accent, gradient: t.accentGradient, key: "published" };
}

function InterviewCard({ item, theme, index, onOpen, onReport }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const cardRef = useRef(null);

  const meta = interviewStatusMeta(item, t);
  const total = Number(item.candidate_count) || 0;
  const done = Number(item.setup_completed_count) || 0;
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const isNative = String(item.interview_mode || "").toUpperCase() === "NATIVE_LIVE";
  const sessionTypeLabel = String(item.session_type || "SINGLE_SESSION").replaceAll("_", " ");
  const durationMinutes = Number(item.duration_minutes) || 0;

  const handleMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMouse({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    });
  };

  return (
    <article
      ref={cardRef}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => {
        setHover(false);
        setMouse({ x: 0.5, y: 0.5 });
      }}
      onMouseMove={handleMove}
      onClick={() => onOpen(item)}
      style={{
        background: hover ? t.cardSurfaceHover : t.cardSurface,
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        border: `1px solid ${hover ? t.borderStrong : t.border}`,
        borderRadius: 22,
        padding: 22,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        cursor: "pointer",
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
          left: 12,
          right: 12,
          height: 3,
          borderRadius: 999,
          background: meta.gradient,
          opacity: hover ? 1 : 0.65,
          transition: "opacity 0.35s ease",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 12,
          position: "relative",
          zIndex: 1,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: t.textPrimary,
              marginBottom: 7,
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: -0.4,
              lineHeight: 1.25,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {item.name}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
              fontSize: 12,
              color: t.textMuted,
              fontWeight: 500,
            }}
          >
            <span>{sessionTypeLabel}</span>
            <span style={{ color: t.borderStrong }}>•</span>
            <span style={{ color: isNative ? t.success : t.info, fontWeight: 600 }}>
              {isNative ? "Native Live" : "External"}
            </span>
            {item.project_name ? (
              <>
                <span style={{ color: t.borderStrong }}>•</span>
                <span style={{ color: t.accent, fontWeight: 600 }}>
                  {item.project_name}
                </span>
              </>
            ) : null}
          </div>
        </div>

        <span
          style={{
            background: meta.gradient,
            color: "#ffffff",
            padding: "4px 12px",
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 0.3,
            whiteSpace: "nowrap",
            boxShadow: `0 4px 12px ${meta.color}44`,
            flexShrink: 0,
          }}
        >
          {meta.label}
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 8,
          position: "relative",
          zIndex: 1,
        }}
      >
        <div
          style={{
            background: t.surfaceGlass,
            border: `1px solid ${t.border}`,
            borderRadius: 12,
            padding: "10px 12px",
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: t.textMuted,
              marginBottom: 4,
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: "uppercase",
            }}
          >
            Profiles Ready
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: t.textPrimary,
              fontFamily: "'Space Grotesk', sans-serif",
            }}
          >
            {done}
            <span style={{ fontSize: 11, color: t.textMuted, fontWeight: 500, marginLeft: 4 }}>
              of {total}
            </span>
          </div>
        </div>

        <div
          style={{
            background: t.surfaceGlass,
            border: `1px solid ${t.border}`,
            borderRadius: 12,
            padding: "10px 12px",
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: t.textMuted,
              marginBottom: 4,
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: "uppercase",
            }}
          >
            Duration
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: t.textPrimary,
              fontFamily: "'Space Grotesk', sans-serif",
            }}
          >
            {durationMinutes || "—"}
            {durationMinutes ? (
              <span style={{ fontSize: 10, color: t.textMuted, fontWeight: 500, marginLeft: 4 }}>
                min
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div style={{ position: "relative", zIndex: 1 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 11,
            color: t.textMuted,
            marginBottom: 6,
            fontWeight: 600,
          }}
        >
          <span>Candidate readiness</span>
          <span style={{ color: t.textSecondary }}>{pct}%</span>
        </div>
        <div
          style={{
            height: 7,
            borderRadius: 999,
            background: t.surfaceGlass,
            border: `1px solid ${t.border}`,
            overflow: "hidden",
          }}
        >
          <span
            style={{
              display: "block",
              height: "100%",
              width: `${pct}%`,
              background: t.accentGradient,
              borderRadius: 999,
              transition: "width 0.45s ease",
            }}
          />
        </div>
      </div>

      <div style={{ display: "flex", gap: 8, position: "relative", zIndex: 1 }}>
        <GradientButton
          theme={theme}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(item);
          }}
          style={{ flex: 1, padding: "11px 0" }}
        >
          Monitor
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </GradientButton>
        <GhostButton
          theme={theme}
          onClick={(e) => {
            e.stopPropagation();
            onReport?.(item);
          }}
          style={{ flex: 1, justifyContent: "center", padding: "11px 0" }}
        >
          Report
        </GhostButton>
      </div>
    </article>
  );
}

/* ============= Main InterviewerDashboard ============= */

export default function InterviewerDashboard() {
  const { theme, toggleTheme } = useTheme();
  const t = THEMES[theme];

  const { accessToken, user } = useAuthStore();
  const socket = useSocket(accessToken);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  const [tab, setTab] = useState("interviews");
  const [items, setItems] = useState([]);
  const [today, setToday] = useState([]);
  const [selected, setSelected] = useState(null);
  const [reportInterview, setReportInterview] = useState(null);
  const [scheduleView, setScheduleView] = useState("list");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [clock, setClock] = useState(new Date());
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const projectDropdownRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!projectDropdownOpen) return undefined;
    const onOutside = (e) => {
      if (!projectDropdownRef.current?.contains(e.target)) {
        setProjectDropdownOpen(false);
      }
    };
    const onEscape = (e) => {
      if (e.key === "Escape") setProjectDropdownOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [projectDropdownOpen]);

  const loadInterviews = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError("");
      try {
        const response = await axios.get(`${API}/api/interviews/mine`, {
          headers,
        });
        setItems(Array.isArray(response.data) ? response.data : []);
      } catch (e) {
        setError(e.response?.data?.detail || "Unable to load your interviews.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [headers],
  );

  const loadToday = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/api/interviews/schedule/today`, {
        headers,
      });
      setToday(Array.isArray(response.data) ? response.data : []);
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to load today's schedule.");
    }
  }, [headers]);

  useEffect(() => {
    loadInterviews();
    loadToday();
  }, [loadInterviews, loadToday]);

  useEffect(() => {
    if (tab === "today") loadToday();
  }, [tab, loadToday]);

  useEffect(() => {
    if (!socket) return undefined;
    const syncDashboard = () => {
      loadInterviews(true);
      loadToday();
    };
    socket.on("interview_assignment_updated", syncDashboard);
    socket.on("interview_assignment_created", syncDashboard);
    socket.on("interview_status_updated", syncDashboard);
    socket.on("connect", syncDashboard);
    return () => {
      socket.off("interview_assignment_updated", syncDashboard);
      socket.off("interview_assignment_created", syncDashboard);
      socket.off("interview_status_updated", syncDashboard);
      socket.off("connect", syncDashboard);
    };
  }, [socket, loadInterviews, loadToday]);

  const availableProjects = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      const pid = String(item.project_id || "").trim();
      if (!pid || pid.toUpperCase() === "ALL" || item.is_global) continue;
      if (!map.has(pid)) {
        map.set(pid, {
          project_id: pid,
          project_name: item.project_name || pid,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      String(a.project_name).localeCompare(String(b.project_name)),
    );
  }, [items]);

  const projectItems = useMemo(() => {
    if (projectFilter === "ALL") return items;
    return items.filter(
      (item) => String(item.project_id || "").trim() === String(projectFilter),
    );
  }, [items, projectFilter]);

  const completed = items.reduce(
    (sum, item) => sum + (Number(item.setup_completed_count) || 0),
    0,
  );
  const assigned = items.reduce(
    (sum, item) => sum + (Number(item.candidate_count) || 0),
    0,
  );

  const counts = useMemo(() => {
    let ready = 0;
    let pending = 0;
    let nativeCount = 0;
    for (const item of projectItems) {
      const meta = interviewStatusMeta(item, t);
      if (meta.key === "ready" || meta.key === "running") ready += 1;
      else if (meta.key === "pending") pending += 1;
      if (String(item.interview_mode || "").toUpperCase() === "NATIVE_LIVE") {
        nativeCount += 1;
      }
    }
    return {
      all: projectItems.length,
      ready,
      pending,
      native: nativeCount,
    };
  }, [projectItems, t]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projectItems.filter((item) => {
      const meta = interviewStatusMeta(item, t);
      if (statusFilter === "ready" && meta.key !== "ready" && meta.key !== "running") return false;
      if (statusFilter === "pending" && meta.key !== "pending") return false;
      if (
        statusFilter === "native" &&
        String(item.interview_mode || "").toUpperCase() !== "NATIVE_LIVE"
      ) {
        return false;
      }
      if (!q) return true;
      return [
        item.name,
        item.interview_id,
        item.project_name,
        item.session_type,
        item.interview_mode,
        meta.label,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
        .join(" ")
        .includes(q);
    });
  }, [projectItems, search, statusFilter, t]);

  if (tab === "create") {
    return (
      <CreateInterview
        onBack={() => setTab("interviews")}
        onCreated={() => {
          setTab("interviews");
          loadInterviews();
          loadToday();
        }}
      />
    );
  }

  if (reportInterview) {
    return (
      <InterviewReportView
        interview={reportInterview}
        onBack={() => {
          setReportInterview(null);
          loadInterviews(true);
        }}
      />
    );
  }

  if (selected && tab === "interviews") {
    return (
      <InterviewCandidates
        interview={selected}
        onBack={() => {
          setSelected(null);
          loadInterviews(true);
          loadToday();
        }}
      />
    );
  }

  const hour = clock.getHours();
  const greeting =
    hour < 5
      ? "Good night"
      : hour < 12
        ? "Good morning"
        : hour < 17
          ? "Good afternoon"
          : hour < 21
            ? "Good evening"
            : "Good night";
  const timeText = clock.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateText = clock.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const statusChips = [
    { key: "all", label: "All", count: counts.all, color: t.accent },
    { key: "ready", label: "Ready", count: counts.ready, color: t.success },
    { key: "pending", label: "Pending Setup", count: counts.pending, color: t.warning },
    { key: "native", label: "Native Live", count: counts.native, color: t.accent2 },
  ];

  const selectedProjectLabel =
    projectFilter === "ALL"
      ? "All Projects"
      : availableProjects.find((p) => p.project_id === projectFilter)
          ?.project_name || "All Projects";
  const projectOptions = [
    { project_id: "ALL", project_name: "All Projects" },
    ...availableProjects,
  ];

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
        fontFamily:
          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        transition: "background 0.7s ease, color 0.6s ease",
        position: "relative",
      }}
    >
      <GlobalStyles theme={theme} />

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

      {/* TOP HEADER (matched to ExaminerDashboard.jsx) */}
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
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
            <span
              style={{
                fontWeight: 700,
                fontSize: 16,
                color: t.textPrimary,
                fontFamily: "'Space Grotesk', sans-serif",
                letterSpacing: -0.3,
              }}
            >
              3rdEyeZ360
            </span>
            <span
              style={{
                fontSize: 9,
                color: t.textMuted,
                letterSpacing: 1.2,
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              Interviewer Workspace
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {(user?.name || user?.email) && (
            <div
              style={{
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
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {String(user?.name || user?.email || "I").charAt(0).toUpperCase()}
              </div>
              <span style={{ fontSize: 13, color: t.textPrimary, fontWeight: 600 }}>
                {user?.name || user?.email}
              </span>
            </div>
          )}
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <IconMorphButton
            theme={theme}
            refreshing={refreshing}
            loading={loading}
            onClick={() => {
              loadInterviews(false);
              loadToday();
            }}
          />
          <LogoutButton theme={theme} />
          <GradientButton
            theme={theme}
            onClick={() => setTab("create")}
            style={{ padding: "10px 18px" }}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create Interview
          </GradientButton>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          padding: "32px 32px 40px",
          position: "relative",
          zIndex: 1,
        }}
      >
        <div style={{ maxWidth: 1440, margin: "0 auto" }}>
          {/* HERO + LOCAL TIME */}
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
                boxShadow:
                  t.name === "light" ? "0 8px 30px rgba(20,28,60,0.08)" : "none",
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
                  <span
                    style={{
                      display: "inline-block",
                      width: 24,
                      height: 1,
                      background: t.accentGradient,
                    }}
                  />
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
                  {user?.name ? (
                    <span className="gradient-text">
                      , {user.name.split(" ")[0]}
                    </span>
                  ) : null}
                </h1>
                <p
                  style={{
                    fontSize: 14.5,
                    color: t.textSecondary,
                    margin: 0,
                    lineHeight: 1.65,
                    maxWidth: 560,
                  }}
                >
                  Create and monitor your interviews, review candidate readiness,
                  and manage live sessions — all from one place.
                </p>
                <div
                  style={{
                    display: "flex",
                    gap: 12,
                    marginTop: 22,
                    flexWrap: "wrap",
                  }}
                >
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
                    <span
                      style={{
                        fontSize: 12,
                        color: t.textSecondary,
                        fontWeight: 600,
                      }}
                    >
                      Live monitoring active
                    </span>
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
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={t.textMuted}
                      strokeWidth="2.2"
                    >
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    <span
                      style={{
                        fontSize: 12,
                        color: t.textSecondary,
                        fontWeight: 600,
                      }}
                    >
                      Secured proctoring
                    </span>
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
                boxShadow:
                  t.name === "light" ? "0 8px 30px rgba(20,28,60,0.08)" : "none",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: t.accentGradientSoft,
                  opacity: 0.7,
                }}
              />
              <div style={{ position: "relative", zIndex: 1 }}>
                <div
                  style={{
                    fontSize: 9,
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
                <div
                  style={{
                    fontSize: 13,
                    color: t.textSecondary,
                    marginTop: 8,
                    fontWeight: 500,
                    letterSpacing: 0.3,
                  }}
                >
                  {clock.toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 4 STAT ORBS */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 16,
              marginBottom: 24,
              animation: "cardEnter 0.55s ease",
            }}
          >
            <StatOrb
              theme={theme}
              label="Total Interviews"
              value={items.length}
              total={Math.max(items.length, 1)}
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
              label="Assigned Candidates"
              value={assigned}
              total={Math.max(assigned, 1)}
              color={t.info}
              gradient={`linear-gradient(135deg, ${t.info}, ${t.accent2})`}
              icon={
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              }
            />
            <StatOrb
              theme={theme}
              label="Profiles Ready"
              value={completed}
              total={Math.max(assigned, 1)}
              subtitle={`${completed} of ${assigned} ready`}
              color={t.success}
              gradient={t.successGradient}
              icon={
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              }
            />
            <StatOrb
              theme={theme}
              label="Today's Schedule"
              value={today.length}
              total={Math.max(assigned, 1)}
              subtitle={today.length ? `${today.length} scheduled today` : "No interviews today"}
              color={t.warning}
              gradient={t.warningGradient}
              icon={
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              }
            />
          </div>

          {error && (
            <div
              style={{
                background: t.dangerBg,
                border: `1px solid ${t.danger}55`,
                color: t.danger,
                borderRadius: 14,
                padding: 14,
                fontSize: 13.5,
                marginBottom: 18,
              }}
            >
              {error}
            </div>
          )}

          {/* SECTION SWITCHER (Your Interviews vs Today's Schedule) */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 10,
              marginBottom: 22,
              padding: 6,
              borderRadius: 18,
              background: t.cardSurface,
              border: `1px solid ${t.border}`,
            }}
          >
            {[
              {
                key: "interviews",
                label: "Your Interviews",
                count: items.length,
                description: "Select an interview to view and monitor assigned candidates",
              },
              {
                key: "today",
                label: "Today's Schedule",
                count: today.length,
                description: "View candidates scheduled for interview sessions today",
              },
            ].map((section) => {
              const active = tab === section.key;
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => setTab(section.key)}
                  aria-pressed={active}
                  style={{
                    minHeight: 74,
                    padding: "13px 16px",
                    borderRadius: 13,
                    border: `1px solid ${active ? t.borderAccent : "transparent"}`,
                    background: active ? t.accentGradientSoft : "transparent",
                    color: active ? t.textPrimary : t.textSecondary,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-start",
                    textAlign: "left",
                    fontFamily: "'Inter', sans-serif",
                  }}
                >
                  <span style={{ minWidth: 0 }}>
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        fontFamily: "'Space Grotesk', sans-serif",
                      }}
                    >
                      <span style={{ fontSize: 19, lineHeight: 1.2, fontWeight: 700, letterSpacing: -0.4 }}>
                        {section.label}
                      </span>
                      <span
                        style={{
                          minWidth: 28,
                          height: 24,
                          padding: "0 8px",
                          borderRadius: 999,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          background: active ? t.accentGradient : t.surfaceGlass,
                          color: active ? "#fff" : t.textMuted,
                          fontSize: 11,
                          fontWeight: 900,
                        }}
                      >
                        {section.count}
                      </span>
                    </span>
                    <span
                      style={{
                        display: "block",
                        marginTop: 4,
                        color: t.textMuted,
                        fontSize: 12,
                        lineHeight: 1.4,
                      }}
                    >
                      {section.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {tab === "interviews" ? (
            <>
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
                  <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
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

                    <div ref={projectDropdownRef} style={{ position: "relative", zIndex: 120 }}>
                      <button
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={projectDropdownOpen}
                        onClick={() => setProjectDropdownOpen((open) => !open)}
                        style={{
                          height: 38,
                          minWidth: 158,
                          padding: "0 12px",
                          borderRadius: 11,
                          border: `1px solid ${projectDropdownOpen ? t.borderAccent : t.border}`,
                          background: projectDropdownOpen ? t.surfaceGlassHover : t.inputBg,
                          color: t.textPrimary,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          cursor: "pointer",
                          fontFamily: "'Inter', sans-serif",
                          fontSize: 12,
                          fontWeight: 700,
                          boxShadow: projectDropdownOpen ? `0 0 0 3px ${t.accentSoft}` : "none",
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={t.accent} strokeWidth="2.2">
                            <path d="M3 7h6l2 2h10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                            <path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2" />
                          </svg>
                          <span style={{ maxWidth: 130, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {selectedProjectLabel}
                          </span>
                        </span>
                        <svg
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.4"
                          style={{
                            transform: projectDropdownOpen ? "rotate(180deg)" : "rotate(0deg)",
                            transition: "transform .2s ease",
                          }}
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>

                      {projectDropdownOpen && (
                        <div
                          role="listbox"
                          style={{
                            position: "absolute",
                            top: "calc(100% + 7px)",
                            left: 0,
                            zIndex: 1200,
                            width: 220,
                            maxHeight: 240,
                            overflowY: "auto",
                            padding: 6,
                            borderRadius: 12,
                            background: t.surfaceSolid,
                            border: `1px solid ${t.borderStrong}`,
                            boxShadow:
                              t.name === "dark"
                                ? "0 20px 46px rgba(0,0,0,.58)"
                                : "0 20px 46px rgba(20,28,60,.2)",
                          }}
                        >
                          {projectOptions.map((p) => {
                            const active = String(projectFilter) === String(p.project_id);
                            return (
                              <button
                                key={p.project_id}
                                type="button"
                                onClick={() => {
                                  setProjectFilter(p.project_id);
                                  setProjectDropdownOpen(false);
                                }}
                                style={{
                                  width: "100%",
                                  minHeight: 36,
                                  padding: "0 10px",
                                  border: 0,
                                  borderRadius: 9,
                                  background: active ? t.accentSoft : "transparent",
                                  color: active ? t.accent : t.textSecondary,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  cursor: "pointer",
                                  fontFamily: "'Inter', sans-serif",
                                  fontSize: 12,
                                  fontWeight: active ? 800 : 600,
                                  textAlign: "left",
                                }}
                              >
                                <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {p.project_name}
                                </span>
                                {active ? <span>✓</span> : null}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <span
                      style={{
                        minHeight: 28,
                        padding: "0 10px",
                        borderRadius: 999,
                        display: "inline-flex",
                        alignItems: "center",
                        color: t.textMuted,
                        background: t.surfaceGlass,
                        border: `1px solid ${t.border}`,
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    >
                      {filteredItems.length}
                      {filteredItems.length !== items.length ? ` of ${items.length}` : ""}
                    </span>
                  </div>
                  <p style={{ fontSize: 12.5, color: t.textMuted, margin: "4px 0 0" }}>
                    Select an interview to inspect candidates and launch live monitoring.
                  </p>
                </div>
              </div>

              <div
                style={{
                  marginBottom: 18,
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ position: "relative", flex: "1 1 300px", maxWidth: 420 }}>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={searchFocused ? t.accent : t.textMuted}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      position: "absolute",
                      left: 14,
                      top: "50%",
                      transform: "translateY(-50%)",
                      pointerEvents: "none",
                    }}
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setSearchFocused(false)}
                    placeholder="Search interviews by name, project, or mode..."
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "11px 14px 11px 40px",
                      fontSize: 13.5,
                      color: t.textPrimary,
                      background: t.inputBg,
                      border: `1px solid ${searchFocused ? t.accent : t.border}`,
                      borderRadius: 12,
                      outline: "none",
                      fontFamily: "'Inter', sans-serif",
                      boxShadow: searchFocused ? `0 0 0 3px ${t.accentSoft}` : "none",
                    }}
                  />
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {statusChips.map((c) => {
                    const active = statusFilter === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setStatusFilter(c.key)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 7,
                          padding: "8px 13px",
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
                        }}
                      >
                        {c.label}
                        <span
                          style={{
                            fontSize: 9.5,
                            padding: "1px 7px",
                            borderRadius: 999,
                            background: active ? "rgba(255,255,255,0.28)" : t.surfaceGlassHover,
                            color: active ? "#ffffff" : t.textMuted,
                            fontWeight: 800,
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

              {loading ? (
                <div
                  style={{
                    textAlign: "center",
                    color: t.textMuted,
                    padding: 60,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 14,
                  }}
                >
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      border: `3px solid ${t.border}`,
                      borderTopColor: t.accent,
                      borderRadius: "50%",
                      animation: "spin 0.8s linear infinite",
                    }}
                  />
                  Loading interviews...
                </div>
              ) : filteredItems.length === 0 ? (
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
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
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
                    {search || statusFilter !== "all" || projectFilter !== "ALL"
                      ? "No matching interviews"
                      : "No interviews yet"}
                  </div>
                  <div>
                    {search || statusFilter !== "all" || projectFilter !== "ALL"
                      ? "Try adjusting your search or filter criteria."
                      : "Create your first interview to schedule and monitor candidates."}
                  </div>
                  {!search && statusFilter === "all" && projectFilter === "ALL" ? (
                    <div style={{ marginTop: 18 }}>
                      <GradientButton
                        theme={theme}
                        onClick={() => setTab("create")}
                        style={{ padding: "10px 24px", fontSize: 13.5 }}
                      >
                        Create your first interview
                      </GradientButton>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                    gap: 20,
                    alignItems: "start",
                  }}
                >
                  {filteredItems.map((item, idx) => (
                    <InterviewCard
                      key={item.interview_id}
                      item={item}
                      index={idx}
                      theme={theme}
                      onOpen={setSelected}
                      onReport={setReportInterview}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            /* TODAY'S SCHEDULE */
            <section
              style={{
                background: t.cardSurface,
                backdropFilter: "blur(24px)",
                WebkitBackdropFilter: "blur(24px)",
                border: `1px solid ${t.border}`,
                borderRadius: 22,
                padding: 24,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                  marginBottom: 18,
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: "0 0 4px",
                      fontSize: 20,
                      fontWeight: 700,
                      color: t.textPrimary,
                      fontFamily: "'Space Grotesk', sans-serif",
                    }}
                  >
                    Today's Schedule
                  </h2>
                  <span style={{ fontSize: 12.5, color: t.textMuted }}>
                    Candidates scheduled for interviews today.
                  </span>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {["list", "calendar"].map((mode) => {
                    const active = scheduleView === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setScheduleView(mode)}
                        style={{
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: `1px solid ${active ? t.borderAccent : t.border}`,
                          background: active ? t.accentSoft : t.surfaceGlass,
                          color: active ? t.accent : t.textSecondary,
                          fontSize: 12.5,
                          fontWeight: 700,
                          cursor: "pointer",
                          fontFamily: "'Inter', sans-serif",
                        }}
                      >
                        {mode === "list" ? "List" : "Timeline"}
                      </button>
                    );
                  })}
                  <GhostButton theme={theme} onClick={loadToday}>
                    Refresh
                  </GhostButton>
                </div>
              </div>

              {today.length === 0 ? (
                <div
                  style={{
                    padding: "44px 20px",
                    border: `1px dashed ${t.borderStrong}`,
                    borderRadius: 16,
                    textAlign: "center",
                    color: t.textMuted,
                    fontSize: 13.5,
                  }}
                >
                  No interviews scheduled for today.
                </div>
              ) : (
                <div style={{ display: "grid", gap: 10 }}>
                  {today.map((entry, index) => {
                    const candName = entry.candidate?.name || "Candidate";
                    const st = String(entry.interview_status || "SCHEDULED").toUpperCase();
                    const pillColor =
                      st === "STARTED"
                        ? t.success
                        : st === "PAUSED"
                          ? t.warning
                          : st === "COMPLETED"
                            ? t.textMuted
                            : t.accent;
                    return (
                      <div
                        key={entry.assignment_id || index}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 14,
                          padding: "14px 16px",
                          background: t.surfaceGlass,
                          border: `1px solid ${t.border}`,
                          borderRadius: 14,
                          flexWrap: "wrap",
                        }}
                      >
                        {entry.profile_picture_url ? (
                          <img
                            src={entry.profile_picture_url}
                            alt={candName}
                            style={{
                              width: 42,
                              height: 42,
                              borderRadius: "50%",
                              objectFit: "cover",
                              border: `1px solid ${t.borderAccent}`,
                            }}
                          />
                        ) : (
                          <div
                            className="avatar-gradient"
                            style={{
                              width: 42,
                              height: 42,
                              borderRadius: "50%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "#fff",
                              fontWeight: 800,
                              fontSize: 15,
                            }}
                          >
                            {candName.slice(0, 1).toUpperCase()}
                          </div>
                        )}

                        <div style={{ flex: 1, minWidth: 160 }}>
                          <div style={{ fontWeight: 700, fontSize: 14.5, color: t.textPrimary }}>
                            {candName}
                          </div>
                          <div style={{ fontSize: 12, color: t.textMuted, marginTop: 2 }}>
                            {entry.interview?.name || "Interview"}
                          </div>
                        </div>

                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: t.textPrimary,
                            fontFamily: "'JetBrains Mono', monospace",
                          }}
                        >
                          {entry.scheduled_start_at
                            ? scheduleView === "list"
                              ? new Date(entry.scheduled_start_at).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : new Date(entry.scheduled_start_at).toLocaleString()
                            : "Time pending"}
                        </div>

                        <span
                          style={{
                            padding: "4px 11px",
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 800,
                            color: pillColor,
                            background: `${pillColor}1a`,
                            border: `1px solid ${pillColor}55`,
                          }}
                        >
                          {st}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
