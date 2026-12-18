import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import useSocket, { getSocket } from "../../hooks/useSocket";
import { LocationMap } from "../../components/interview/InterviewLocation";
import InterviewLiveMonitor, {
  InterviewAlertsPanel,
  useInterviewMonitor,
} from "../../components/interview/InterviewLiveMonitor";
import InterviewReportView from "../../components/interview/InterviewReportView";

const API = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000");
const ALL_PROJECTS_ID = "ALL";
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

function GlobalStyles({ theme }) {
  const t = THEMES[theme];
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
      @keyframes spin { to { transform: rotate(360deg); } }
      @keyframes pulseDot { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(1.4); } }
      @keyframes cardEnter { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes gradientShift { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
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
      .avatar-gradient { background: ${t.accentGradient}; background-size: 200% 200%; animation: gradientShift 6s ease infinite; }
      input::placeholder, textarea::placeholder { color: ${t.textMuted}; opacity: 0.85; }
      button, a, input, textarea { transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.25s ease, opacity 0.25s ease; }
    `}</style>
  );
}

function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";
  const t = THEMES[theme];
  return (
    <button
      type="button"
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
      type="button"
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
        opacity: disabled ? 0.55 : 1,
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

function statusPillMeta(status, t) {
  const s = String(status || "ASSIGNED").toUpperCase();
  if (s === "STARTED" || s === "RUNNING") {
    return { label: "Live", color: t.success, gradient: t.successGradient, live: true };
  }
  if (s === "PAUSED") {
    return { label: "Paused", color: t.warning, gradient: t.warningGradient, live: false };
  }
  if (s === "COMPLETED") {
    return {
      label: "Completed",
      color: t.textSecondary,
      gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
      live: false,
    };
  }
  if (s === "TERMINATED") {
    return { label: "Terminated", color: t.danger, gradient: t.dangerGradient, live: false };
  }
  if (s === "SCHEDULED") {
    return { label: "Scheduled", color: t.accent, gradient: t.accentGradient, live: false };
  }
  return {
    label: s === "ASSIGNED" ? "Assigned" : s,
    color: t.info,
    gradient: `linear-gradient(135deg, ${t.info}, ${t.accent2})`,
    live: false,
  };
}

function StatusPill({ status, theme }) {
  const t = THEMES[theme];
  const meta = statusPillMeta(status, t);
  return (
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
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        flexShrink: 0,
      }}
    >
      {meta.live && (
        <span
          style={{
            width: 5,
            height: 5,
            borderRadius: "50%",
            background: "#fff",
            animation: "pulseDot 1.4s ease-in-out infinite",
          }}
        />
      )}
      {meta.label}
    </span>
  );
}

/* ============= Main InterviewCandidates component ============= */

export default function InterviewCandidates({ interview, onBack }) {
  const { theme, toggleTheme } = useTheme();
  const t = THEMES[theme];

  const { accessToken } = useAuthStore();
  const socket = useSocket(accessToken);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  const [rows, setRows] = useState([]);
  const [users, setUsers] = useState([]);
  const [chosen, setChosen] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [opened, setOpened] = useState(null);
  const [reportAssignmentId, setReportAssignmentId] = useState(null);
  const [showReport, setShowReport] = useState(false);
  const [starting, setStarting] = useState(false);
  const [controlBusy, setControlBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [candidateSearch, setCandidateSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showDetails, setShowDetails] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState("details");
  const [alertsSubTab, setAlertsSubTab] = useState("violations");
  const [panelWide, setPanelWide] = useState(false);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [resumeData, setResumeData] = useState(null);
  const [resumeBlobUrl, setResumeBlobUrl] = useState("");

  const monitor = useInterviewMonitor(opened?.assignment_id || null);
  const isSplitPanel = rightPanelTab === "resume" || rightPanelTab === "alerts";
  const totalAlertsCount =
    (monitor.violations?.length || 0) + (monitor.warnings?.length || 0);

  useEffect(() => {
    return () => {
      if (resumeBlobUrl) URL.revokeObjectURL(resumeBlobUrl);
    };
  }, [resumeBlobUrl]);

  const closeRightPanel = useCallback(() => {
    setShowDetails(false);
    setRightPanelTab("details");
    setResumeError("");
  }, []);

  const openAlertsPanel = useCallback((subTab = "violations") => {
    setShowDetails(true);
    setRightPanelTab("alerts");
    setAlertsSubTab(subTab);
  }, []);

  const openResumePanel = useCallback(
    async (assignmentId) => {
      if (!assignmentId) return;
      setShowDetails(true);
      setRightPanelTab("resume");
      // Reuse already-loaded resume for the same assignment
      if (resumeData && resumeData.assignment_id === assignmentId && resumeBlobUrl) {
        return;
      }
      setResumeLoading(true);
      setResumeError("");
      setResumeData(null);
      if (resumeBlobUrl) {
        URL.revokeObjectURL(resumeBlobUrl);
        setResumeBlobUrl("");
      }
      try {
        const res = await axios.get(
          `${API}/api/interviews/assignments/${assignmentId}/resume`,
          { headers },
        );
        const doc = res.data || {};
        setResumeData(doc);
        if (doc.data_url && typeof doc.data_url === "string") {
          const blobRes = await fetch(doc.data_url);
          const blob = await blobRes.blob();
          const url = URL.createObjectURL(blob);
          setResumeBlobUrl(url);
        }
      } catch (e) {
        setResumeError(
          e.response?.data?.detail ||
            e.message ||
            "No resume is available for this candidate.",
        );
      } finally {
        setResumeLoading(false);
      }
    },
    [headers, resumeBlobUrl, resumeData],
  );

  const downloadResume = useCallback(() => {
    if (!resumeData) return;
    const href = resumeBlobUrl || resumeData.data_url;
    if (!href) return;
    const link = document.createElement("a");
    link.href = href;
    link.download = resumeData.filename || "candidate-resume.pdf";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [resumeData, resumeBlobUrl]);

  const formatResumeSize = (bytes) => {
    const n = Number(bytes) || 0;
    if (!n) return "";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDob = (dobStr) => {
    if (!dobStr) return "Not provided";
    const parsed = new Date(`${dobStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dobStr;
    const formatted = parsed.toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const today = new Date();
    let age = today.getFullYear() - parsed.getFullYear();
    const m = today.getMonth() - parsed.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) age -= 1;
    return age >= 0 && age < 130 ? `${formatted} (${age} yrs)` : formatted;
  };

  const projectId = String(interview?.project_id || "").trim();
  const isProjectScoped =
    Boolean(projectId) &&
    projectId.toUpperCase() !== ALL_PROJECTS_ID &&
    !interview?.is_global;
  const projectLabel =
    interview?.project_name || (isProjectScoped ? projectId : "All Projects");

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const a = await axios.get(
          `${API}/api/interviews/${interview.interview_id}/candidates`,
          { headers },
        );
        const assignedRows = Array.isArray(a.data)
          ? a.data
          : a.data?.candidates || [];
        setRows(assignedRows);

        if (assignedRows.length === 0) {
          try {
            if (isProjectScoped) {
              const b = await axios.get(
                `${API}/api/projects/${projectId}/eligible/TemporaryCandidate`,
                { headers },
              );
              setUsers(Array.isArray(b.data) ? b.data : b.data?.users || []);
            } else {
              const b = await axios.get(
                `${API}/api/interviews/eligible-candidates`,
                { headers },
              );
              const groups = Array.isArray(b.data?.groups) ? b.data.groups : [];
              const flat = [];
              const seen = new Set();
              for (const g of groups) {
                for (const c of g.candidates || []) {
                  if (c.id && !seen.has(c.id)) {
                    seen.add(c.id);
                    flat.push({ user_id: c.id, name: c.name, email: c.email });
                  }
                }
              }
              setUsers(flat);
            }
          } catch {
            setUsers([]);
          }
        } else {
          setUsers([]);
          setChosen([]);
        }
      } catch (e) {
        setError(
          e.response?.data?.detail || "Unable to load interview candidates.",
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [interview.interview_id, isProjectScoped, projectId, headers],
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleAssignmentUpdate = (payload) => {
      if (!payload?.assignment_id) return;
      if (
        payload.interview_id &&
        String(payload.interview_id) !== String(interview.interview_id)
      ) {
        return;
      }

      setRows((prev) => {
        const idx = prev.findIndex(
          (item) => item.assignment_id === payload.assignment_id,
        );
        if (idx >= 0) {
          return prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  ...payload,
                  candidate: payload.candidate || item.candidate,
                }
              : item,
          );
        }
        return [payload, ...prev];
      });

      setOpened((current) =>
        current && current.assignment_id === payload.assignment_id
          ? {
              ...current,
              ...payload,
              candidate: payload.candidate || current.candidate,
            }
          : current,
      );
    };

    const handleReconnect = () => {
      load({ silent: true });
    };

    socket.on("interview_assignment_updated", handleAssignmentUpdate);
    socket.on("interview_assignment_created", handleAssignmentUpdate);
    socket.on("interview_status_updated", handleAssignmentUpdate);
    socket.on("connect", handleReconnect);

    return () => {
      socket.off("interview_assignment_updated", handleAssignmentUpdate);
      socket.off("interview_assignment_created", handleAssignmentUpdate);
      socket.off("interview_status_updated", handleAssignmentUpdate);
      socket.off("connect", handleReconnect);
    };
  }, [socket, interview.interview_id, load]);

  const [admission, setAdmission] = useState(null);
  const [locationInfo, setLocationInfo] = useState(null);
  const [reasonDrafts, setReasonDrafts] = useState({});
  const [reasonBusy, setReasonBusy] = useState(false);

  useEffect(() => {
    if (!opened?.assignment_id) return;
    let live = true;
    const loadLocation = async () => {
      try {
        const r = await axios.get(
          `${API}/api/interviews/assignments/${opened.assignment_id}/location`,
          { headers },
        );
        if (live) setLocationInfo(r.data);
      } catch (e) {
        console.warn("Location unavailable", e);
      }
    };
    loadLocation();
    const timer = setInterval(loadLocation, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [opened?.assignment_id, headers]);

  useEffect(() => {
    if (!opened?.assignment_id) return;
    let alive = true;
    const poll = async () => {
      try {
        const r = await axios.get(
          `${API}/api/interviews/assignments/${opened.assignment_id}/admission`,
          { headers },
        );
        if (alive) setAdmission(r.data);
      } catch (e) {
        if (alive) console.error("Admission polling failed", e);
      }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [opened?.assignment_id, headers]);

  const decideAdmission = async (decision) => {
    if (!opened) return;
    setControlBusy(true);
    try {
      await axios.post(
        `${API}/api/interviews/assignments/${opened.assignment_id}/admission-decision`,
        { decision },
        { headers },
      );
      setAdmission((x) => ({
        ...x,
        admission_status: decision === "APPROVE" ? "APPROVED" : "REJECTED",
      }));
      setNotice(
        decision === "APPROVE"
          ? "Candidate entry approved."
          : "Candidate entry declined.",
      );
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setControlBusy(false);
    }
  };

  const saveReentryReason = async (requestNumber) => {
    const reason = String(reasonDrafts[requestNumber] || "").trim();
    if (reason.length < 5) {
      setError("Enter the candidate's explanation (at least 5 characters).");
      return;
    }
    if (!opened) return;
    setReasonBusy(true);
    setError("");
    try {
      await axios.patch(
        `${API}/api/interviews/assignments/${opened.assignment_id}/reentry/${requestNumber}/reason`,
        { reason },
        { headers },
      );
      const response = await axios.get(
        `${API}/api/interviews/assignments/${opened.assignment_id}/admission`,
        { headers },
      );
      setAdmission(response.data);
      setNotice(`Reason saved for re-entry #${requestNumber}.`);
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setReasonBusy(false);
    }
  };

  const assigned = useMemo(
    () => new Set(rows.map((x) => x.candidate_id)),
    [rows],
  );
  const available = users.filter((x) => !assigned.has(x.user_id || x.userid));

  const assign = async () => {
    if (!chosen.length) return;
    setSaving(true);
    setError("");
    try {
      await axios.post(
        `${API}/api/interviews/${interview.interview_id}/assign`,
        { candidate_ids: chosen },
        { headers },
      );
      setChosen([]);
      await load();
    } catch (e) {
      setError(e.response?.data?.detail || "Candidate assignment failed.");
    } finally {
      setSaving(false);
    }
  };

  const start = async () => {
    if (!opened) return;
    setStarting(true);
    setError("");
    setNotice("");

    try {
      const sock = getSocket();
      if (!sock) {
        throw new Error("Interview socket is unavailable. Reload the dashboard.");
      }

      if (!sock.connected) {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error("Interview socket connection timed out.")),
            10000,
          );
          sock.once("connect", () => {
            clearTimeout(timer);
            resolve();
          });
          sock.connect();
        });
      }

      await axios.post(
        `${API}/api/interviews/assignments/${opened.assignment_id}/status`,
        { status: "STARTED" },
        { headers },
      );

      await new Promise((resolve, reject) => {
        sock
          .timeout(12000)
          .emit(
            "start_interview",
            { assignment_id: opened.assignment_id },
            (ackError, ack) => {
              if (ackError) {
                reject(
                  new Error("Interview server did not acknowledge the start request."),
                );
                return;
              }
              if (!ack?.success) {
                reject(
                  new Error(
                    ack?.error || "Interview start was rejected by the server.",
                  ),
                );
                return;
              }
              resolve(ack);
            },
          );
      });

      setOpened((current) => ({
        ...current,
        interview_status: "STARTED",
      }));

      setNotice(
        "Interview started. Candidate is being moved into the live interview.",
      );
      setTimeout(() => load({ silent: true }), 700);
    } catch (e) {
      setError(
        e.response?.data?.detail ||
          e.message ||
          "Unable to start the interview.",
      );
    } finally {
      setStarting(false);
    }
  };

  const control = async (action) => {
    if (!opened) return;
    setControlBusy(true);
    setError("");
    setNotice("");
    try {
      const sock = getSocket();
      if (!sock?.connected) {
        throw new Error("Interview socket is disconnected. Reopen the dashboard.");
      }
      const nextStatus =
        action === "pause"
          ? "PAUSED"
          : action === "resume"
            ? "STARTED"
            : "COMPLETED";

      await axios.post(
        `${API}/api/interviews/assignments/${opened.assignment_id}/status`,
        { status: nextStatus },
        { headers },
      );

      sock.emit("interview_control", {
        assignment_id: opened.assignment_id,
        action,
      });

      setOpened((current) => ({ ...current, interview_status: nextStatus }));
      setNotice(
        action === "terminate"
          ? "Interview terminated."
          : `Interview ${action} command sent.`,
      );
      if (action === "terminate") setTimeout(() => setOpened(null), 900);
    } catch (e) {
      setError(e.message || "Interview control failed.");
    } finally {
      setControlBusy(false);
    }
  };

  if (showReport) {
    return (
      <InterviewReportView
        interview={interview}
        initialAssignmentId={reportAssignmentId}
        onBack={() => {
          setShowReport(false);
          setReportAssignmentId(null);
        }}
      />
    );
  }

  /* ============= MONITOR VIEW (opened candidate — matched to ExaminerDashboard monitor) ============= */
  if (opened) {
    const c = opened.candidate || {};
    const name = c.name || c.full_name || "Candidate";
    const state = String(opened.interview_status || "SCHEDULED").toUpperCase();
    const canStart = !["STARTED", "PAUSED", "COMPLETED"].includes(state);

    return (
      <div
        style={{
          height: "100vh",
          maxHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          background: t.canvas,
          backgroundImage: t.canvasTint,
          color: t.textPrimary,
          fontFamily:
            "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          overflow: "hidden",
        }}
      >
        <GlobalStyles theme={theme} />

        {/* TOP CONTROL BAR (ExaminerDashboard monitor bar style & button positions) */}
        <header
          style={{
            minHeight: 62,
            background: t.surface,
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            borderBottom: `1px solid ${t.border}`,
            display: "flex",
            alignItems: "center",
            padding: "8px 20px",
            gap: 12,
            flexShrink: 0,
            flexWrap: "wrap",
            position: "relative",
            zIndex: 200,
          }}
        >
          <GhostButton
            theme={theme}
            onClick={() => {
              setOpened(null);
              setShowDetails(false);
              setRightPanelTab("details");
              setError("");
              setNotice("");
              load({ silent: true });
            }}
            style={{ padding: "8px 14px" }}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Back
          </GhostButton>

          <div style={{ display: "flex", flexDirection: "column", minWidth: 160 }}>
            <span
              style={{
                fontWeight: 700,
                fontSize: 15.5,
                color: t.textPrimary,
                fontFamily: "'Space Grotesk', sans-serif",
                letterSpacing: -0.3,
              }}
            >
              {interview.name}
            </span>
            <span style={{ fontSize: 11, color: t.textMuted, fontWeight: 600 }}>
              {name} • {opened.assignment_id} • Live monitor
            </span>
          </div>

          <StatusPill status={state} theme={theme} />

          {notice ? (
            <span style={{ fontSize: 12, color: t.success, fontWeight: 700 }}>
              {notice}
            </span>
          ) : null}

          <div
            style={{
              marginLeft: "auto",
              display: "flex",
              gap: 10,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <ThemeToggle theme={theme} onToggle={toggleTheme} />

            {canStart ? (
              <GradientButton
                theme={theme}
                onClick={start}
                disabled={starting || controlBusy}
                gradient={t.successGradient}
                glow={t.glowSuccess}
              >
                {starting ? "Starting..." : "Start Interview"}
              </GradientButton>
            ) : state === "STARTED" ? (
              <GradientButton theme={theme} disabled gradient={t.successGradient}>
                Running
              </GradientButton>
            ) : null}

            <GhostButton
              theme={theme}
              disabled={controlBusy || state !== "STARTED"}
              onClick={() => control("pause")}
            >
              Pause
            </GhostButton>

            <GradientButton
              theme={theme}
              disabled={controlBusy || state !== "PAUSED"}
              onClick={() => control("resume")}
              gradient={t.successGradient}
              glow={t.glowSuccess}
            >
              Resume
            </GradientButton>

            <GradientButton
              theme={theme}
              disabled={controlBusy || state === "COMPLETED"}
              onClick={() => control("terminate")}
              gradient={t.dangerGradient}
              glow={t.glowDanger}
            >
              Terminate
            </GradientButton>

            <GhostButton
              theme={theme}
              onClick={() => {
                if (showDetails && rightPanelTab === "alerts") {
                  closeRightPanel();
                } else {
                  openAlertsPanel(alertsSubTab);
                }
              }}
              style={
                showDetails && rightPanelTab === "alerts"
                  ? {
                      background: t.dangerBg,
                      borderColor: `${t.danger}88`,
                      color: t.danger,
                    }
                  : undefined
              }
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              Violation &amp; Warning
              {totalAlertsCount > 0 ? (
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: "0 5px",
                    borderRadius: 999,
                    background:
                      (monitor.violations?.length || 0) > 0
                        ? t.dangerGradient
                        : t.warningGradient,
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {totalAlertsCount}
                </span>
              ) : null}
            </GhostButton>

            <GhostButton
              theme={theme}
              onClick={() => {
                if (showDetails && rightPanelTab === "details") {
                  closeRightPanel();
                } else {
                  setRightPanelTab("details");
                  setShowDetails(true);
                }
              }}
              style={
                showDetails && rightPanelTab === "details"
                  ? {
                      background: t.accentSoft,
                      borderColor: t.borderAccent,
                      color: t.accent,
                    }
                  : undefined
              }
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <line x1="15" y1="3" x2="15" y2="21" />
              </svg>
              {showDetails && rightPanelTab === "details"
                ? "Hide Details"
                : "Candidate Details"}
              {(!showDetails || rightPanelTab !== "details") &&
              Number(admission?.reasons_pending || 0) > 0 ? (
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: "0 5px",
                    borderRadius: 999,
                    background: t.warningGradient,
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {admission.reasons_pending}
                </span>
              ) : null}
            </GhostButton>

            <GhostButton theme={theme} onClick={() => load({ silent: true })}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Refresh
            </GhostButton>

            <LogoutButton theme={theme} />
          </div>
        </header>

        {error ? (
          <div
            style={{
              flexShrink: 0,
              padding: "10px 20px",
              background: t.dangerBg,
              borderBottom: `1px solid ${t.danger}55`,
              color: t.danger,
              fontSize: 12.5,
              fontWeight: 700,
            }}
          >
            {error}
          </div>
        ) : null}

        {/* SPLIT BODY (Left: Live Monitor, Right: Candidate Details Panel) */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            overflow: "hidden",
          }}
        >
          {/* LEFT: Live Monitoring Workspace */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 0,
              overflowY: "auto",
              padding: "20px 22px 28px",
            }}
          >
            {admission?.admission_status === "REJOIN_PENDING" && (
              <div
                style={{
                  marginBottom: 18,
                  padding: 18,
                  borderRadius: 16,
                  border: `1px solid ${t.warning}88`,
                  background: t.warningBg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div
                    style={{
                      fontSize: 15.5,
                      fontWeight: 800,
                      color: t.warning,
                      fontFamily: "'Space Grotesk', sans-serif",
                      marginBottom: 5,
                    }}
                  >
                    Candidate requests to rejoin (Request #
                    {admission.pending_request?.request_number ||
                      admission.request_count}
                    )
                  </div>
                  <div style={{ fontSize: 12.5, color: t.textSecondary, lineHeight: 1.5 }}>
                    Allow the candidate to rejoin first, then ask for the explanation during the live interview and record it in the right panel.
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <GradientButton
                    theme={theme}
                    disabled={controlBusy}
                    onClick={() => decideAdmission("APPROVE")}
                    gradient={t.successGradient}
                    glow={t.glowSuccess}
                  >
                    Allow Entry
                  </GradientButton>
                  <GradientButton
                    theme={theme}
                    disabled={controlBusy}
                    onClick={() => decideAdmission("REJECT")}
                    gradient={t.dangerGradient}
                    glow={t.glowDanger}
                  >
                    Reject
                  </GradientButton>
                </div>
              </div>
            )}

            <InterviewLiveMonitor
              assignmentId={opened.assignment_id}
              theme={theme}
              compactMode={showDetails && isSplitPanel}
              monitor={monitor}
              hideInlineAlerts={true}
              onOpenAlerts={openAlertsPanel}
            />
          </div>

          {/* RIGHT: Docked Candidate Details / Side-by-Side Resume / Violation & Warning Split Panel */}
          {showDetails ? (
            <aside
              style={{
                width: isSplitPanel
                  ? panelWide
                    ? "min(680px, 52vw)"
                    : "min(540px, 44vw)"
                  : 390,
                maxWidth: isSplitPanel ? "54vw" : "36vw",
                minWidth: isSplitPanel ? 400 : 330,
                flexShrink: 0,
                borderLeft: `1px solid ${t.border}`,
                background: t.panelBg,
                display: "flex",
                flexDirection: "column",
                height: "100%",
                minHeight: 0,
                overflow: "hidden",
                boxSizing: "border-box",
                transition: "width 0.25s ease",
              }}
            >
              {/* Docked Panel Header with Details | Resume | Violation & Warning Switcher */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "12px 16px",
                  borderBottom: `1px solid ${t.border}`,
                  flexShrink: 0,
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    display: "inline-flex",
                    padding: 3,
                    borderRadius: 10,
                    background: t.surfaceGlass,
                    border: `1px solid ${t.border}`,
                    gap: 3,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("details")}
                    style={{
                      padding: "5px 10px",
                      borderRadius: 7,
                      border: "none",
                      background:
                        rightPanelTab === "details" ? t.accentSoft : "transparent",
                      color:
                        rightPanelTab === "details" ? t.accent : t.textMuted,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      fontFamily: "'Inter', sans-serif",
                    }}
                  >
                    Details
                  </button>
                  {opened.has_resume ? (
                    <button
                      type="button"
                      onClick={() => openResumePanel(opened.assignment_id)}
                      style={{
                        padding: "5px 10px",
                        borderRadius: 7,
                        border: "none",
                        background:
                          rightPanelTab === "resume" ? t.accentSoft : "transparent",
                        color:
                          rightPanelTab === "resume" ? t.accent : t.textMuted,
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer",
                        fontFamily: "'Inter', sans-serif",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      Resume
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("alerts")}
                    style={{
                      padding: "5px 10px",
                      borderRadius: 7,
                      border: "none",
                      background:
                        rightPanelTab === "alerts" ? t.dangerBg : "transparent",
                      color:
                        rightPanelTab === "alerts" ? t.danger : t.textMuted,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      fontFamily: "'Inter', sans-serif",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <span>Violation &amp; Warning</span>
                    {totalAlertsCount > 0 ? (
                      <span
                        style={{
                          minWidth: 16,
                          height: 16,
                          padding: "0 4px",
                          borderRadius: 999,
                          background:
                            rightPanelTab === "alerts"
                              ? t.danger
                              : t.surfaceGlassHover,
                          color:
                            rightPanelTab === "alerts"
                              ? "#fff"
                              : t.textSecondary,
                          fontSize: 9.5,
                          fontWeight: 800,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {totalAlertsCount}
                      </span>
                    ) : null}
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {(rightPanelTab === "resume" && resumeData) ||
                  rightPanelTab === "alerts" ? (
                    <button
                      type="button"
                      onClick={() => setPanelWide((w) => !w)}
                      title={panelWide ? "Compact width" : "Expand width"}
                      style={{
                        height: 28,
                        padding: "0 9px",
                        borderRadius: 8,
                        border: `1px solid ${t.border}`,
                        background: t.surfaceGlass,
                        color: t.textSecondary,
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {panelWide ? "Compact" : "Wide"}
                    </button>
                  ) : null}
                  {rightPanelTab === "resume" && resumeData ? (
                    <button
                      type="button"
                      onClick={downloadResume}
                      title="Download resume"
                      style={{
                        height: 28,
                        padding: "0 10px",
                        borderRadius: 8,
                        border: "none",
                        background: t.accentGradient,
                        color: "#fff",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Download
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={closeRightPanel}
                    aria-label="Hide panel"
                    title="Hide panel"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      border: `1px solid ${t.border}`,
                      background: t.surfaceGlass,
                      color: t.textSecondary,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 16,
                      lineHeight: 1,
                    }}
                  >
                    ×
                  </button>
                </div>
              </div>

              {rightPanelTab === "resume" ? (
                <div
                  style={{
                    flex: 1,
                    minHeight: 0,
                    display: "flex",
                    flexDirection: "column",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      padding: "8px 16px",
                      borderBottom: `1px solid ${t.border}`,
                      background: t.surfaceGlass,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: t.textPrimary,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={resumeData?.filename || opened.resume_filename || "Resume"}
                    >
                      {resumeData?.filename || opened.resume_filename || "Candidate Resume"}
                    </span>
                    {resumeData?.size_bytes ? (
                      <span style={{ fontSize: 11, color: t.textMuted, flexShrink: 0 }}>
                        {formatResumeSize(resumeData.size_bytes)}
                      </span>
                    ) : null}
                  </div>

                  <div
                    style={{
                      flex: 1,
                      minHeight: 0,
                      background: "#090c14",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding:
                        resumeData &&
                        (String(resumeData.content_type || "").toLowerCase().includes("pdf") ||
                          String(resumeData.filename || "").toLowerCase().endsWith(".pdf"))
                          ? 0
                          : 20,
                    }}
                  >
                    {resumeLoading ? (
                      <div style={{ color: t.textMuted, fontSize: 13 }}>
                        Loading candidate resume...
                      </div>
                    ) : resumeError ? (
                      <div
                        style={{
                          padding: "14px 18px",
                          borderRadius: 12,
                          background: t.dangerBg,
                          border: `1px solid ${t.danger}55`,
                          color: t.danger,
                          fontSize: 12.5,
                          fontWeight: 600,
                        }}
                      >
                        {resumeError}
                      </div>
                    ) : resumeBlobUrl &&
                      (String(resumeData?.content_type || "").toLowerCase().includes("pdf") ||
                        String(resumeData?.filename || "").toLowerCase().endsWith(".pdf")) ? (
                      <iframe
                        title="Candidate Resume PDF"
                        src={`${resumeBlobUrl}#navpanes=0&toolbar=1&view=FitH`}
                        style={{ width: "100%", height: "100%", border: 0 }}
                      />
                    ) : resumeData ? (
                      <div
                        style={{
                          maxWidth: 340,
                          textAlign: "center",
                          padding: 22,
                          borderRadius: 14,
                          background: t.cardSurface,
                          border: `1px solid ${t.border}`,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 14.5,
                            fontWeight: 700,
                            color: t.textPrimary,
                            marginBottom: 8,
                          }}
                        >
                          {resumeData.filename}
                        </div>
                        <p
                          style={{
                            fontSize: 12.5,
                            color: t.textSecondary,
                            lineHeight: 1.5,
                            margin: "0 0 14px",
                          }}
                        >
                          Inline preview is available for PDF files. Click Download above to open this file.
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : rightPanelTab === "alerts" ? (
                <InterviewAlertsPanel
                  monitor={monitor}
                  theme={theme}
                  activeSubTab={alertsSubTab}
                  onSubTabChange={setAlertsSubTab}
                  isWide={panelWide}
                />
              ) : (
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  padding: "14px 20px 26px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 16,
                }}
              >
            {/* Candidate Identity Card */}
            <div
              style={{
                paddingBottom: 16,
                borderBottom: `1px solid ${t.border}`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {opened.profile_picture_url ? (
                  <img
                    src={opened.profile_picture_url}
                    alt={name}
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      objectFit: "cover",
                      border: `1px solid ${t.borderAccent}`,
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    className="avatar-gradient"
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 14,
                      color: "#fff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 19,
                      fontWeight: 800,
                      flexShrink: 0,
                      fontFamily: "'Space Grotesk', sans-serif",
                    }}
                  >
                    {name.slice(0, 1).toUpperCase()}
                  </div>
                )}

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 17,
                      fontWeight: 700,
                      color: t.textPrimary,
                      fontFamily: "'Space Grotesk', sans-serif",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {name}
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: t.textMuted,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      marginTop: 2,
                    }}
                  >
                    {c.email || "Email unavailable"}
                  </div>
                </div>

                <StatusPill status={state} theme={theme} />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 8,
                  marginTop: 14,
                }}
              >
                {[
                  ["Date of Birth", formatDob(opened.date_of_birth || c.date_of_birth)],
                  ["Project", projectLabel],
                  [
                    "Session",
                    opened.selected_session_id ||
                      opened.session?.session_id ||
                      "—",
                  ],
                  [
                    "Scheduled",
                    opened.scheduled_start_at
                      ? new Date(opened.scheduled_start_at).toLocaleString([], {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—",
                  ],
                  ["Profile Setup", opened.profile_setup_status || "—"],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    style={{
                      padding: "9px 11px",
                      borderRadius: 11,
                      background: t.surfaceGlass,
                      border: `1px solid ${t.border}`,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 9,
                        color: t.textMuted,
                        fontWeight: 800,
                        letterSpacing: 0.5,
                        textTransform: "uppercase",
                      }}
                    >
                      {label}
                    </div>
                    <div
                      style={{
                        marginTop: 4,
                        fontSize: 12,
                        fontWeight: 700,
                        color: t.textPrimary,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                      title={String(val)}
                    >
                      {val}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Candidate Resume Card */}
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: t.surfaceGlass,
                border: `1px solid ${opened.has_resume ? `${t.success}55` : t.border}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span
                  style={{
                    fontSize: 12.5,
                    fontWeight: 800,
                    color: t.textPrimary,
                    fontFamily: "'Space Grotesk', sans-serif",
                  }}
                >
                  Candidate Resume
                </span>
                <span
                  style={{
                    padding: "3px 9px",
                    borderRadius: 999,
                    fontSize: 10,
                    fontWeight: 800,
                    color: opened.has_resume ? t.success : t.textMuted,
                    background: opened.has_resume ? t.successBg : t.surfaceGlass,
                  }}
                >
                  {opened.has_resume ? "Uploaded" : "Not Uploaded"}
                </span>
              </div>
              {opened.has_resume ? (
                <>
                  <div
                    style={{
                      fontSize: 12,
                      color: t.textSecondary,
                      fontWeight: 600,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      marginBottom: 10,
                    }}
                    title={opened.resume_filename || "Resume"}
                  >
                    {opened.resume_filename || "Candidate Resume"}
                    {opened.resume_size_bytes
                      ? ` · ${formatResumeSize(opened.resume_size_bytes)}`
                      : ""}
                  </div>
                  <GradientButton
                    theme={theme}
                    onClick={() => openResumePanel(opened.assignment_id)}
                    style={{ width: "100%", padding: "8px 12px" }}
                  >
                    View Resume
                  </GradientButton>
                </>
              ) : (
                <div style={{ fontSize: 12, color: t.textMuted }}>
                  The candidate did not upload a resume during setup.
                </div>
              )}
            </div>

            {/* Candidate Location Verification */}
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: t.surfaceGlass,
                border: `1px solid ${t.border}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span
                  style={{
                    fontSize: 12.5,
                    fontWeight: 800,
                    color: t.textPrimary,
                    fontFamily: "'Space Grotesk', sans-serif",
                  }}
                >
                  Location Verification
                </span>
                <span
                  style={{
                    padding: "3px 9px",
                    borderRadius: 999,
                    fontSize: 10,
                    fontWeight: 800,
                    color:
                      locationInfo?.verification?.status === "MATCH"
                        ? t.success
                        : locationInfo?.verification?.status === "MISMATCH"
                          ? t.danger
                          : t.warning,
                    background:
                      locationInfo?.verification?.status === "MATCH"
                        ? t.successBg
                        : locationInfo?.verification?.status === "MISMATCH"
                          ? t.dangerBg
                          : t.warningBg,
                  }}
                >
                  {locationInfo?.verification?.status === "MATCH"
                    ? "Same location"
                    : locationInfo?.verification?.status === "MISMATCH"
                      ? "Different location"
                      : "Unable to verify"}
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: t.textMuted, marginBottom: 10 }}>
                Distance: {locationInfo?.verification?.distance_meters ?? "Unavailable"} m • Tolerance: 200 m
              </div>

              <div style={{ fontSize: 10.5, fontWeight: 700, color: t.textSecondary, textTransform: "uppercase", letterSpacing: 0.6 }}>
                Setup Location
              </div>
              <LocationMap point={locationInfo?.setup_location} theme={theme} />

              <div style={{ fontSize: 10.5, fontWeight: 700, color: t.textSecondary, textTransform: "uppercase", letterSpacing: 0.6, marginTop: 14 }}>
                Interview Entry Location
              </div>
              <LocationMap point={locationInfo?.entry_location} theme={theme} />
            </div>

            {/* Re-entry History */}
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                background: t.surfaceGlass,
                border: `1px solid ${t.border}`,
              }}
            >
              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 800,
                  color: t.textPrimary,
                  fontFamily: "'Space Grotesk', sans-serif",
                  marginBottom: 4,
                }}
              >
                Re-entry History
              </div>
              <div style={{ fontSize: 11.5, color: t.textMuted }}>
                Requests: {admission?.request_count || 0} • Approved: {admission?.successful_reentries || 0} • Reasons pending: {admission?.reasons_pending || 0}
              </div>

              {(admission?.request_history || []).length === 0 ? (
                <div
                  style={{
                    marginTop: 10,
                    padding: 12,
                    borderRadius: 10,
                    border: `1px dashed ${t.border}`,
                    color: t.textMuted,
                    fontSize: 12,
                    textAlign: "center",
                  }}
                >
                  No re-entry requests recorded.
                </div>
              ) : (
                (admission?.request_history || []).slice(0, 15).map((x) => (
                  <div
                    key={x.request_number}
                    style={{
                      padding: 12,
                      marginTop: 10,
                      border: `1px solid ${t.border}`,
                      borderRadius: 11,
                      background: t.cardSurface,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: 12,
                        fontWeight: 800,
                      }}
                    >
                      <span>Re-entry #{x.request_number}</span>
                      <span
                        style={{
                          color:
                            x.status === "APPROVED"
                              ? t.success
                              : x.status === "REJECTED"
                                ? t.danger
                                : t.warning,
                        }}
                      >
                        {x.status}
                      </span>
                    </div>

                    {x.status === "APPROVED" && x.reason_status !== "RECORDED" ? (
                      <div style={{ marginTop: 10 }}>
                        <div style={{ fontSize: 11.5, color: t.textMuted, marginBottom: 6 }}>
                          Record the candidate's explanation for the previous disconnect:
                        </div>
                        <textarea
                          rows={3}
                          value={reasonDrafts[x.request_number] || ""}
                          onChange={(e) =>
                            setReasonDrafts((d) => ({
                              ...d,
                              [x.request_number]: e.target.value,
                            }))
                          }
                          placeholder="Reason provided verbally by the candidate..."
                          style={{
                            width: "100%",
                            boxSizing: "border-box",
                            padding: 10,
                            borderRadius: 9,
                            background: t.inputBg,
                            color: t.textPrimary,
                            border: `1px solid ${t.border}`,
                            fontSize: 12.5,
                            outline: "none",
                            fontFamily: "'Inter', sans-serif",
                            marginBottom: 8,
                          }}
                        />
                        <GradientButton
                          theme={theme}
                          disabled={
                            reasonBusy ||
                            String(reasonDrafts[x.request_number] || "").trim().length < 5
                          }
                          onClick={() => saveReentryReason(x.request_number)}
                          style={{ width: "100%", padding: "8px 12px" }}
                        >
                          Save Reason
                        </GradientButton>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: t.textSecondary, marginTop: 6 }}>
                        {x.reason_status === "RECORDED"
                          ? `Recorded reason: ${x.reason}`
                          : x.status === "REJECTED"
                            ? "Entry declined"
                            : "Awaiting admission"}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
              </div>
              )}
            </aside>
          ) : null}
        </div>
      </div>
    );
  }

  /* ============= ASSIGNED CANDIDATES LIST VIEW (matched to ExaminerDashboard) ============= */
  const counts = {
    all: rows.length,
    ready: rows.filter((a) => a.profile_setup_status === "COMPLETED").length,
    live: rows.filter((a) =>
      ["STARTED", "PAUSED"].includes(String(a.interview_status || "").toUpperCase()),
    ).length,
    pending: rows.filter((a) => a.profile_setup_status !== "COMPLETED").length,
    completed: rows.filter(
      (a) => String(a.interview_status || "").toUpperCase() === "COMPLETED",
    ).length,
  };

  const filteredRows = rows.filter((a) => {
    const st = String(a.interview_status || "ASSIGNED").toUpperCase();
    const done = a.profile_setup_status === "COMPLETED";
    if (statusFilter === "ready" && !done) return false;
    if (statusFilter === "live" && !["STARTED", "PAUSED"].includes(st)) return false;
    if (statusFilter === "pending" && done) return false;
    if (statusFilter === "completed" && st !== "COMPLETED") return false;
    const q = candidateSearch.trim().toLowerCase();
    if (!q) return true;
    const c = a.candidate || {};
    return [c.name, c.full_name, c.email, a.assignment_id, a.selected_session_id, st]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  const filterChips = [
    { key: "all", label: "All", count: counts.all, color: t.accent },
    { key: "ready", label: "Ready", count: counts.ready, color: t.success },
    { key: "live", label: "Live", count: counts.live, color: t.info },
    { key: "pending", label: "Setup Pending", count: counts.pending, color: t.warning },
    { key: "completed", label: "Completed", count: counts.completed, color: t.textSecondary },
  ];

  return (
    <div
      style={{
        height: "100vh",
        maxHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background: t.canvas,
        backgroundImage: t.canvasTint,
        color: t.textPrimary,
        fontFamily:
          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        overflow: "hidden",
      }}
    >
      <GlobalStyles theme={theme} />

      {/* TOP CONTROL BAR */}
      <header
        style={{
          minHeight: 62,
          background: t.surface,
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          borderBottom: `1px solid ${t.border}`,
          display: "flex",
          alignItems: "center",
          padding: "8px 20px",
          gap: 14,
          flexShrink: 0,
          position: "relative",
          zIndex: 50,
        }}
      >
        <GhostButton theme={theme} onClick={onBack} style={{ padding: "8px 14px" }}>
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Back
        </GhostButton>

        <div style={{ display: "flex", flexDirection: "column", minWidth: 160 }}>
          <span
            style={{
              fontWeight: 700,
              fontSize: 16,
              color: t.textPrimary,
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: -0.3,
            }}
          >
            {interview.name}
          </span>
          <span style={{ fontSize: 11, color: t.textMuted, fontWeight: 600 }}>
            {rows.length} candidate{rows.length !== 1 ? "s" : ""} • Project: {projectLabel}
          </span>
        </div>

        <div
          style={{
            marginLeft: "auto",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <GhostButton
            theme={theme}
            onClick={() => {
              setReportAssignmentId(null);
              setShowReport(true);
            }}
          >
            Report
          </GhostButton>
          <GhostButton theme={theme} onClick={() => load()}>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refresh
          </GhostButton>
          <LogoutButton theme={theme} />
        </div>
      </header>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          padding: "26px 28px 36px",
        }}
      >
        <div style={{ maxWidth: 1400, margin: "0 auto", display: "grid", gap: 20 }}>
          {error && (
            <div
              style={{
                padding: "12px 16px",
                borderRadius: 12,
                background: t.dangerBg,
                border: `1px solid ${t.danger}55`,
                color: t.danger,
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {error}
            </div>
          )}

          {/* Legacy assign fallback if no candidate assigned */}
          {!loading && rows.length === 0 && (
            <div
              style={{
                background: t.cardSurface,
                backdropFilter: "blur(24px)",
                WebkitBackdropFilter: "blur(24px)",
                border: `1px solid ${t.border}`,
                borderRadius: 20,
                padding: 22,
              }}
            >
              <h2
                style={{
                  margin: "0 0 6px",
                  fontSize: 19,
                  fontFamily: "'Space Grotesk', sans-serif",
                }}
              >
                Assign Temporary Candidate
              </h2>
              <p style={{ margin: "0 0 16px", fontSize: 13, color: t.textMuted }}>
                {isProjectScoped
                  ? `Select one active temporary candidate mapped to ${projectLabel}.`
                  : "Select one active temporary candidate for this interview."}
              </p>

              {available.length === 0 ? (
                <div style={{ fontSize: 13, color: t.textMuted, marginBottom: 14 }}>
                  No unassigned temporary candidates available.
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                    gap: 10,
                    marginBottom: 16,
                  }}
                >
                  {available.map((u) => {
                    const uid = u.user_id || u.userid;
                    const active = chosen[0] === uid;
                    return (
                      <label
                        key={uid}
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          padding: "12px 14px",
                          borderRadius: 12,
                          border: `1px solid ${active ? t.borderAccent : t.border}`,
                          background: active ? t.accentSoft : t.surfaceGlass,
                          cursor: "pointer",
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      >
                        <input
                          type="radio"
                          name="interview-single-candidate"
                          checked={active}
                          onChange={() => setChosen([uid])}
                          style={{ accentColor: t.accent }}
                        />
                        <span>{u.name || u.full_name || u.email}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <GradientButton
                theme={theme}
                disabled={saving || !chosen.length}
                onClick={assign}
              >
                {saving ? "Assigning..." : "Assign Candidate"}
              </GradientButton>
            </div>
          )}

          {/* Search & filter row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div style={{ position: "relative", flex: "1 1 280px", maxWidth: 400 }}>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke={t.textMuted}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  position: "absolute",
                  left: 13,
                  top: "50%",
                  transform: "translateY(-50%)",
                  pointerEvents: "none",
                }}
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                value={candidateSearch}
                onChange={(e) => setCandidateSearch(e.target.value)}
                placeholder="Search candidates by name, email, or session..."
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "10px 14px 10px 38px",
                  fontSize: 13,
                  background: t.inputBg,
                  border: `1px solid ${t.border}`,
                  borderRadius: 11,
                  color: t.textPrimary,
                  outline: "none",
                  fontFamily: "'Inter', sans-serif",
                }}
              />
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {filterChips.map((chip) => {
                const active = statusFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setStatusFilter(chip.key)}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                      padding: "7px 12px",
                      borderRadius: 999,
                      border: `1px solid ${active ? "transparent" : t.border}`,
                      background: active
                        ? `linear-gradient(135deg, ${chip.color} 0%, ${chip.color}cc 100%)`
                        : t.surfaceGlass,
                      color: active ? "#ffffff" : t.textSecondary,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      boxShadow: active ? `0 4px 12px ${chip.color}55` : "none",
                    }}
                  >
                    {chip.label}
                    <span
                      style={{
                        fontSize: 9.5,
                        padding: "1px 7px",
                        borderRadius: 999,
                        background: active ? "rgba(255,255,255,0.28)" : t.surfaceGlassHover,
                        color: active ? "#ffffff" : t.textMuted,
                        fontWeight: 800,
                      }}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Assigned candidates cards */}
          {loading ? (
            <div style={{ padding: 60, textAlign: "center", color: t.textMuted }}>
              Loading assigned candidates...
            </div>
          ) : filteredRows.length === 0 ? (
            <div
              style={{
                padding: 50,
                borderRadius: 18,
                border: `1px dashed ${t.borderStrong}`,
                background: t.cardSurface,
                textAlign: "center",
                color: t.textMuted,
                fontSize: 13.5,
              }}
            >
              No candidates match the current filter.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                gap: 18,
              }}
            >
              {filteredRows.map((a, idx) => {
                const c = a.candidate || {};
                const name = c.name || c.full_name || "Candidate";
                const done = a.profile_setup_status === "COMPLETED";
                const st = String(a.interview_status || "ASSIGNED").toUpperCase();
                const meta = statusPillMeta(st, t);

                return (
                  <article
                    key={a.assignment_id}
                    style={{
                      background: t.cardSurface,
                      backdropFilter: "blur(24px)",
                      WebkitBackdropFilter: "blur(24px)",
                      border: `1px solid ${t.border}`,
                      borderRadius: 20,
                      padding: 20,
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                      position: "relative",
                      overflow: "hidden",
                      animation: `cardEnter 0.45s ease ${idx * 0.04}s both`,
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 12,
                        right: 12,
                        height: 3,
                        borderRadius: 999,
                        background: meta.gradient,
                      }}
                    />

                    <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
                      {a.profile_picture_url ? (
                        <img
                          src={a.profile_picture_url}
                          alt={name}
                          style={{
                            width: 52,
                            height: 52,
                            borderRadius: "50%",
                            objectFit: "cover",
                            border: `2px solid ${t.borderAccent}`,
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <div
                          className="avatar-gradient"
                          style={{
                            width: 52,
                            height: 52,
                            borderRadius: "50%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "#fff",
                            fontSize: 19,
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          {name.slice(0, 1).toUpperCase()}
                        </div>
                      )}

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 16,
                            fontWeight: 700,
                            color: t.textPrimary,
                            fontFamily: "'Space Grotesk', sans-serif",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {name}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: t.textMuted,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            marginTop: 2,
                          }}
                        >
                          {c.email || "Email unavailable"}
                        </div>
                      </div>

                      <StatusPill status={st} theme={theme} />
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          padding: "9px 11px",
                          borderRadius: 11,
                          background: t.surfaceGlass,
                          border: `1px solid ${t.border}`,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 9.5,
                            color: t.textMuted,
                            fontWeight: 700,
                            textTransform: "uppercase",
                            letterSpacing: 0.5,
                          }}
                        >
                          Session
                        </div>
                        <div
                          style={{
                            marginTop: 4,
                            fontSize: 12.5,
                            fontWeight: 700,
                            color: t.textPrimary,
                            fontFamily: "'JetBrains Mono', monospace",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {a.selected_session_id || "Not selected"}
                        </div>
                      </div>

                      <div
                        style={{
                          padding: "9px 11px",
                          borderRadius: 11,
                          background: t.surfaceGlass,
                          border: `1px solid ${t.border}`,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 9.5,
                            color: t.textMuted,
                            fontWeight: 700,
                            textTransform: "uppercase",
                            letterSpacing: 0.5,
                          }}
                        >
                          Scheduled
                        </div>
                        <div
                          style={{
                            marginTop: 4,
                            fontSize: 12,
                            fontWeight: 700,
                            color: t.textPrimary,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {a.scheduled_start_at
                            ? new Date(a.scheduled_start_at).toLocaleString([], {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Not scheduled"}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {(a.date_of_birth || c.date_of_birth) ? (
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "5px 10px",
                            borderRadius: 9,
                            background: t.accentSoft,
                            border: `1px solid ${t.borderAccent}`,
                            color: t.accent,
                            fontSize: 11.5,
                            fontWeight: 700,
                          }}
                        >
                          DOB: {formatDob(a.date_of_birth || c.date_of_birth)}
                        </div>
                      ) : null}
                      {a.has_resume ? (
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "5px 10px",
                            borderRadius: 9,
                            background: t.successBg,
                            border: `1px solid ${t.success}44`,
                            color: t.success,
                            fontSize: 11.5,
                            fontWeight: 700,
                          }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                          PDF Resume: {a.resume_filename || "Uploaded"}
                        </div>
                      ) : null}
                    </div>

                    <div style={{ display: "flex", gap: 8 }}>
                      <GradientButton
                        theme={theme}
                        disabled={!done}
                        onClick={() => {
                          setOpened(a);
                          setError("");
                          setNotice("");
                        }}
                        style={{ flex: 1, padding: "11px 0" }}
                      >
                        {done ? "Open Interview" : "Awaiting Profile Setup"}
                        {done && (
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
                        )}
                      </GradientButton>
                      <GhostButton
                        theme={theme}
                        onClick={() => {
                          setReportAssignmentId(a.assignment_id);
                          setShowReport(true);
                        }}
                        style={{ padding: "11px 16px" }}
                      >
                        Report
                      </GhostButton>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}