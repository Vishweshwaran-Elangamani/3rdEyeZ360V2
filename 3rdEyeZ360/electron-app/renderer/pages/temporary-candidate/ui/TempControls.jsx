import React, { useState } from "react";
import useAuthStore from "../../../store/authStore";
import { logoutTempCandidateSession } from "../../../services/api/temporaryCandidateApi";
import "../../../styles/temporary-candidate/TempDashboardUI.css";

async function runLogoutStep(name, fn) {
  try {
    await fn?.();
  } catch (error) {
    console.warn(`[TEMP CANDIDATE LOGOUT] ${name} failed:`, error);
  }
}

export function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`tc-toggle ${isDark ? "tc-toggle--dark" : "tc-toggle--light"}`}
    >
      <span className="tc-toggle__star tc-toggle__star--alpha" aria-hidden="true" />
      <span className="tc-toggle__star tc-toggle__star--beta" aria-hidden="true" />
      <span className="tc-toggle__star tc-toggle__star--gamma" aria-hidden="true" />
      <span className="tc-toggle__knob" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="tc-toggle__icon tc-toggle__icon--moon">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="tc-toggle__icon tc-toggle__icon--sun">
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
      className="tc-ring"
      style={{ "--ring-size": `${size}px`, "--ring-color": color || "var(--t-accent)" }}
    >
      <svg width={size} height={size} className="tc-ring__svg" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} className="tc-ring__track" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="tc-ring__progress"
        />
      </svg>
      <div className="tc-ring__center">
        <div className="tc-ring__value">{value}</div>
      </div>
    </div>
  );
}

export function StatOrb({ label, value, total, color, gradient, icon }) {
  return (
    <div
      className="tc-stat-orb"
      style={{
        "--orb-color": color || "var(--t-accent)",
        "--orb-gradient": gradient || "var(--t-accent-gradient)",
      }}
    >
      <div className="tc-stat-orb__glow" aria-hidden="true" />
      <RingProgress value={value} total={total} color={color} />
      <div className="tc-stat-orb__body">
        <div className="tc-stat-orb__label">
          <span className="tc-stat-orb__icon">{icon}</span>
          {label}
        </div>
        <div className="tc-stat-orb__meta">{total > 0 ? `${value} of ${total}` : "No data"}</div>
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
      title="Refresh interviews"
      className={`tc-icon-btn ${isActive ? "tc-icon-btn--active" : ""}`}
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
        className={`tc-icon-btn__glyph ${isActive ? "tc-icon-btn__glyph--spinning" : ""}`}
      >
        <polyline points="23 4 23 10 17 10" />
        <polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    </button>
  );
}

export function LogoutButton({ onLogout }) {
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    const { refreshToken } = useAuthStore.getState();

    try {
      const electronAPI = window.electronAPI;
      if (electronAPI) {
        await runLogoutStep("stopCapture", () => electronAPI.stopCapture?.());
        await runLogoutStep("closeBrowser", () => electronAPI.closeBrowser?.());
        await runLogoutStep("disableLockdown", () => electronAPI.disableLockdown?.());
        await runLogoutStep("setClosable", () => electronAPI.setClosable?.(true));
      }
      if (refreshToken) {
        await runLogoutStep("logoutApi", () => logoutTempCandidateSession(refreshToken));
      }
    } finally {
      try {
        useAuthStore.getState().clearAuth?.();
        localStorage.removeItem("app-screen");
        localStorage.removeItem("auth-storage");
        sessionStorage.removeItem("app-screen");
        sessionStorage.removeItem("auth-storage");
      } catch (storageError) {
        console.warn("[TEMP CANDIDATE LOGOUT] Unable to clear storage:", storageError);
      }

      if (typeof onLogout === "function") {
        try {
          await onLogout();
        } catch (callbackError) {
          console.warn("[TEMP CANDIDATE LOGOUT] onLogout callback failed:", callbackError);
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
      type="button"
      onClick={handleLogout}
      disabled={loading}
      aria-label="Sign out"
      title="Sign out"
      className="tc-icon-btn tc-icon-btn--logout"
    >
      {loading ? (
        <span className="tc-icon-btn__spinner" aria-hidden="true" />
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
          className="tc-icon-btn__logout-glyph"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}

const FILTER_CHIPS = [
  { key: "all", label: "All", tone: "accent" },
  { key: "action-required", label: "Action Required", tone: "warning" },
  { key: "ready", label: "Ready", tone: "success" },
  { key: "live", label: "Live", tone: "info" },
  { key: "completed", label: "Completed", tone: "neutral" },
];

export function SearchAndFilter({ query, onQuery, filter, onFilter, counts }) {
  return (
    <div className="tc-search-bar">
      <div className="tc-search-bar__field">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="tc-search-bar__icon">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Search by interview name, session, or status"
          className="tc-search-bar__input"
        />
        {query ? (
          <button
            type="button"
            onClick={() => onQuery("")}
            aria-label="Clear search"
            className="tc-search-bar__clear"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        ) : null}
      </div>

      <div className="tc-search-bar__chips">
        {FILTER_CHIPS.map((chip) => {
          const isActive = filter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => onFilter(chip.key)}
              className={`tc-chip tc-chip--${chip.tone} ${isActive ? "tc-chip--active" : ""}`}
            >
              {chip.label}
              <span className="tc-chip__count">{counts[chip.key] ?? 0}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
