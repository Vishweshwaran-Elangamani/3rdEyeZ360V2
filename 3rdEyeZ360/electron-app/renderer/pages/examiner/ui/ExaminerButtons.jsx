import React, { useState } from "react";
import apiClient from "../../../services/api/apiClient";
import useAuthStore from "../../../store/authStore";
import "../../../styles/examiner/ExaminerUI.css";

export function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`ex-theme-toggle ${isDark ? "ex-theme-toggle--dark" : "ex-theme-toggle--light"}`}
    >
      <span className="ex-theme-toggle__star ex-theme-toggle__star--alpha" aria-hidden="true" />
      <span className="ex-theme-toggle__star ex-theme-toggle__star--beta" aria-hidden="true" />
      <span className="ex-theme-toggle__star ex-theme-toggle__star--gamma" aria-hidden="true" />
      <span className="ex-theme-toggle__knob" aria-hidden="true">
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ex-theme-toggle__icon ex-theme-toggle__icon--moon"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ex-theme-toggle__icon ex-theme-toggle__icon--sun"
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

export function IconMorphButton({ refreshing, loading, onClick }) {
  const isActive = Boolean(loading || refreshing);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isActive}
      aria-label="Refresh"
      title="Refresh"
      className={`ex-icon-btn ${isActive ? "ex-icon-btn--active" : ""}`}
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
        className={`ex-icon-btn__glyph ${isActive ? "ex-icon-btn__glyph--spinning" : ""}`}
      >
        <polyline points="23 4 23 10 17 10" />
        <polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    </button>
  );
}

export function LogoutButton() {
  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const { refreshToken } = useAuthStore.getState();
      if (refreshToken) {
        try {
          await apiClient.post("/api/auth/logout", {
            refreshtoken: refreshToken,
          });
        } catch (error) {
          console.warn("Logout API failed; clearing local session anyway:", error);
        }
      }
    } finally {
      localStorage.removeItem("app-screen");
      localStorage.removeItem("auth-storage");
      localStorage.removeItem("exam-storage");
      useAuthStore.getState().clearAuth();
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
      className="ex-icon-btn ex-icon-btn--logout"
    >
      {isLoading ? (
        <span className="ex-icon-btn__spinner" aria-hidden="true" />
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
          className="ex-icon-btn__glyph"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}

export function GhostButton({ children, onClick, disabled, className = "", style }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`ex-btn ex-btn--ghost ${className}`.trim()}
      style={style}
    >
      {children}
    </button>
  );
}

export function GradientButton({
  children,
  onClick,
  disabled,
  tone,
  gradient,
  glow,
  className = "",
  style,
}) {
  const toneClass = tone ? `ex-btn--${tone}` : "";
  const dynamicVars = {};
  if (gradient) dynamicVars["--btn-bg"] = gradient;
  if (glow) dynamicVars["--btn-glow"] = glow;
  const mergedStyle =
    style || Object.keys(dynamicVars).length > 0 ? { ...dynamicVars, ...style } : undefined;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`cta-shine ex-btn ex-btn--gradient ${toneClass} ${className}`.trim()}
      style={mergedStyle}
    >
      <span className="ex-btn__content">{children}</span>
    </button>
  );
}
