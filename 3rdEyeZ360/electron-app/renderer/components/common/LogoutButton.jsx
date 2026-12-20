import React, { useState } from "react";
import useAuthStore from "../../store/authStore";
import useExamStore from "../../store/examStore";
import { logoutAuthSession } from "../../services/api/authApi";
import "../../styles/common/LogoutButton.css";

const SCREEN_STORAGE_KEY = "app-screen";

async function cleanupElectronAssessmentSession() {
  const electronAPI = window.electronAPI;
  if (!electronAPI) return;

  const cleanupOperations = [
    { name: "stopCapture", execute: () => electronAPI.stopCapture?.() },
    { name: "closeBrowser", execute: () => electronAPI.closeBrowser?.() },
    { name: "disableLockdown", execute: () => electronAPI.disableLockdown?.() },
    { name: "setClosable", execute: () => electronAPI.setClosable?.(true) },
  ];

  for (const operation of cleanupOperations) {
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

function clearPersistedSession() {
  try {
    localStorage.removeItem(SCREEN_STORAGE_KEY);
    localStorage.removeItem("auth-storage");
    localStorage.removeItem("exam-storage");

    sessionStorage.removeItem(SCREEN_STORAGE_KEY);
    sessionStorage.removeItem("auth-storage");
    sessionStorage.removeItem("exam-storage");
  } catch (error) {
    console.warn("Storage cleanup failed:", error);
  }
}

export default function LogoutButton({ onLoggedOut, className = "", style }) {
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    const { refreshToken } = useAuthStore.getState();

    try {
      await cleanupElectronAssessmentSession();
      if (refreshToken) {
        try {
          await logoutAuthSession(refreshToken);
        } catch (error) {
          console.warn("Logout API failed. The local session will still be cleared.", error);
        }
      }
    } finally {
      useExamStore.getState().reset?.();
      useAuthStore.getState().clearAuth?.();
      clearPersistedSession();

      try {
        await onLoggedOut?.();
      } catch (error) {
        console.error("Logout navigation failed:", error);
      }

      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className={`btn logout-btn ${className}`.trim()}
      style={style}
    >
      {loading ? "Signing out..." : "Logout"}
    </button>
  );
}
