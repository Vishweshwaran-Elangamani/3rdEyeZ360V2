import React, { useState } from "react";
import useAuthStore from "../../../store/authStore";
import useExamStore from "../../../store/examStore";
import { logoutCandidateSession } from "../../../services/api/candidateApi";
import "../../../styles/candidate/CandidateDashboardUI.css";

export function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`cd-theme-toggle ${isDark ? "cd-theme-toggle--dark" : "cd-theme-toggle--light"}`}
    >
      <span className="cd-theme-toggle__star cd-theme-toggle__star--alpha" aria-hidden="true" />
      <span className="cd-theme-toggle__star cd-theme-toggle__star--beta" aria-hidden="true" />
      <span className="cd-theme-toggle__star cd-theme-toggle__star--gamma" aria-hidden="true" />
      <span className="cd-theme-toggle__knob" aria-hidden="true">
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="cd-theme-toggle__icon cd-theme-toggle__icon--moon"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="cd-theme-toggle__icon cd-theme-toggle__icon--sun"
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

export function RingProgress({ value, total, color, size = 76, stroke = 6 }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(1, value / total) : 0;
  const offset = circumference - pct * circumference;

  return (
    <div
      className="cd-ring"
      style={{ "--ring-size": `${size}px`, "--ring-color": color || "var(--t-accent)" }}
    >
      <svg width={size} height={size} className="cd-ring__svg" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          className="cd-ring__track"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="cd-ring__progress"
        />
      </svg>
      <div className="cd-ring__center">
        <div className="cd-ring__value">{value}</div>
      </div>
    </div>
  );
}

export function StatOrb({ label, value, total, color, gradient, icon }) {
  return (
    <div
      className="cd-stat-orb"
      style={{
        "--orb-color": color || "var(--t-accent)",
        "--orb-gradient": gradient || "var(--t-accent-gradient)",
      }}
    >
      <div className="cd-stat-orb__glow" aria-hidden="true" />
      <RingProgress value={value} total={total} color={color} />
      <div className="cd-stat-orb__body">
        <div className="cd-stat-orb__label">
          <span className="cd-stat-orb__icon">{icon}</span>
          {label}
        </div>
        <div className="cd-stat-orb__meta">
          {total > 0 ? `${value} of ${total}` : "No data"}
        </div>
      </div>
    </div>
  );
}

export function IconMorphButton({ refreshing, loading, onClick }) {
  const isActive = Boolean(loading || refreshing);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isActive}
      aria-label="Refresh"
      title="Refresh assessments"
      className={`cd-icon-btn ${isActive ? "cd-icon-btn--active" : ""}`}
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
        className={`cd-icon-btn__glyph ${isActive ? "cd-icon-btn__glyph--spinning" : ""}`}
      >
        <polyline points="23 4 23 10 17 10" />
        <polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    </button>
  );
}

async function cleanupAssessmentSession() {
  const electronAPI = window.electronAPI;
  if (!electronAPI) return;

  const operations = [
    { name: "stopCapture", execute: () => electronAPI.stopCapture?.() },
    { name: "closeBrowser", execute: () => electronAPI.closeBrowser?.() },
    { name: "disableLockdown", execute: () => electronAPI.disableLockdown?.() },
    { name: "setClosable", execute: () => electronAPI.setClosable?.(true) },
  ];

  for (const operation of operations) {
    try {
      const result = await operation.execute();
      if (result && result.success === false) {
        console.warn(`${operation.name} returned an unsuccessful result:`, result.error);
      }
    } catch (error) {
      console.warn(`${operation.name} cleanup failed:`, error);
    }
  }
}

function clearLocalSession() {
  try {
    useExamStore.getState().reset?.();
    useAuthStore.getState().clearAuth?.();
    localStorage.removeItem("app-screen");
    localStorage.removeItem("auth-storage");
    localStorage.removeItem("exam-storage");
    sessionStorage.removeItem("app-screen");
    sessionStorage.removeItem("auth-storage");
    sessionStorage.removeItem("exam-storage");
  } catch (error) {
    console.warn("Local session cleanup failed:", error);
  }
}

export function LogoutButton({ onLogout }) {
  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    if (isLoading) return;
    setIsLoading(true);
    const { refreshToken } = useAuthStore.getState();

    try {
      await cleanupAssessmentSession();
      if (refreshToken) {
        try {
          await logoutCandidateSession(refreshToken);
        } catch (error) {
          console.warn("Logout API failed. The local session will still be cleared.", error);
        }
      }
    } finally {
      clearLocalSession();
      try {
        if (typeof onLogout === "function") await onLogout();
      } catch (error) {
        console.error("Parent logout navigation failed:", error);
      }
      setIsLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoading}
      aria-label="Sign out"
      title="Sign out"
      className="cd-icon-btn cd-icon-btn--logout"
    >
      {isLoading ? (
        <span className="cd-icon-btn__spinner" aria-hidden="true" />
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
          className="cd-icon-btn__glyph"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}
