import React, { useState } from "react";
import apiClient from "../../../services/api/apiClient";
import useAuthStore from "../../../store/authStore";
import useExamStore from "../../../store/examStore";
import "../../../styles/common/SharedUI.css";

export function RefreshIconButton({ isLoading = false, onClick, title = "Refresh" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isLoading}
      aria-label={title}
      title={title}
      className={`ui-icon-btn ${isLoading ? "ui-icon-btn--active" : ""}`}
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
        className={`ui-icon-btn__glyph ${isLoading ? "ui-icon-btn__glyph--spinning" : ""}`}
      >
        <polyline points="23 4 23 10 17 10" />
        <polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    </button>
  );
}

export function BackButton({ onClick, label = "Back", disabled = false, isLoading = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isLoading}
      className="ui-back-btn"
    >
      {isLoading ? (
        <span className="ui-btn__spinner" aria-hidden="true" />
      ) : (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="ui-back-btn__arrow"
        >
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
      )}
      {label}
    </button>
  );
}

export function WorkspaceLogoutButton({ onLogout, cleanupElectron = false }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      if (cleanupElectron && window.electronAPI) {
        const ops = [
          () => window.electronAPI.stopCapture?.(),
          () => window.electronAPI.closeBrowser?.(),
          () => window.electronAPI.disableLockdown?.(),
          () => window.electronAPI.setClosable?.(true),
        ];
        for (const run of ops) {
          try {
            await run();
          } catch (cleanupError) {
            console.warn("Electron logout cleanup warning:", cleanupError);
          }
        }
      }

      const { refreshToken } = useAuthStore.getState();
      if (refreshToken) {
        try {
          await apiClient.post("/api/auth/logout", { refreshtoken: refreshToken });
        } catch (logoutError) {
          console.warn("Logout API failed; clearing local session:", logoutError);
        }
      }
    } finally {
      try {
        useExamStore.getState().reset?.();
        useAuthStore.getState().clearAuth?.();
        localStorage.removeItem("app-screen");
        localStorage.removeItem("auth-storage");
        localStorage.removeItem("exam-storage");
        sessionStorage.removeItem("app-screen");
        sessionStorage.removeItem("auth-storage");
        sessionStorage.removeItem("exam-storage");
      } catch (storageError) {
        console.warn("Session storage cleanup failed:", storageError);
      }

      if (typeof onLogout === "function") {
        await onLogout();
      }
      setIsLoggingOut(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoggingOut}
      aria-label="Sign out"
      title="Sign out"
      className="ui-icon-btn ui-icon-btn--danger"
    >
      {isLoggingOut ? (
        <span className="ui-btn__spinner" aria-hidden="true" />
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
          className="ui-icon-btn__glyph"
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}
