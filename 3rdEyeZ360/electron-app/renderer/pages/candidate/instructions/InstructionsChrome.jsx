import React, { useEffect, useState } from "react";
import { BUBBLE_VARIANTS, INTERVIEW_LAUNCH_PHASES, LAUNCH_PHASES } from "./instructionsData";

export function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function InstructionsThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      className="instructions__theme-toggle"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
    >
      <span className="instructions__theme-thumb" aria-hidden="true">
        {isDark ? "☾" : "☀"}
      </span>
    </button>
  );
}

export function InstructionsLogoutButton({ onLogout }) {
  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      await onLogout?.();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      type="button"
      className="instructions__logout"
      onClick={handleLogout}
      disabled={isLoading}
      aria-label="Sign out"
      title="Sign out"
    >
      {isLoading ? <span className="instructions__spinner" /> : <span aria-hidden="true">↪</span>}
    </button>
  );
}

export function InstructionsBackground() {
  return (
    <div className="instructions__background" aria-hidden="true">
      <span className="instructions__glow instructions__glow--one" />
      <span className="instructions__glow instructions__glow--two" />
      {BUBBLE_VARIANTS.map((variant) => (
        <span key={variant} className={`instructions__bubble instructions__bubble--${variant}`} />
      ))}
    </div>
  );
}

export function LaunchOverlay({ examName, isInterview = false }) {
  const phases = isInterview ? INTERVIEW_LAUNCH_PHASES : LAUNCH_PHASES;
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setPhase((currentPhase) => Math.min(currentPhase + 1, phases.length - 1));
    }, 1400);
    return () => window.clearInterval(intervalId);
  }, [phases.length]);

  return (
    <div
      className="launch-overlay"
      role="status"
      aria-live="polite"
      aria-label={isInterview ? "Preparing interview workspace" : "Preparing exam workspace"}
    >
      <section className="launch-overlay__card">
        <div className="launch-overlay__shield" aria-hidden="true">
          ✓
        </div>
        <h2>Preparing your workspace</h2>
        <p>{examName}</p>
        <ol className="launch-overlay__phases">
          {phases.map((label, index) => {
            const status = index < phase ? "done" : index === phase ? "active" : "pending";
            return (
              <li key={label} className={`launch-overlay__phase launch-overlay__phase--${status}`}>
                <span className="launch-overlay__phase-icon" aria-hidden="true">
                  {status === "done" ? (
                    "✓"
                  ) : status === "active" ? (
                    <span className="instructions__spinner" />
                  ) : (
                    ""
                  )}
                </span>
                {label}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
