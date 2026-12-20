import { useCallback, useEffect, useRef, useState } from "react";
import useAuthStore from "../store/authStore";
import useExamStore from "../store/examStore";
import { useSocket, disconnectSocket } from "../hooks/useSocket";
import {
  cleanupElectronSession,
  resolveRoleScreen,
  shouldShowStartupSplash,
} from "./appFlowUtils";
import { useCandidateFlow } from "./useCandidateFlow";

function clearStorageKeys(keys) {
  try {
    keys.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
  } catch (error) {
    console.warn("Unable to clear browser storage:", error);
  }
}

export function useAppController() {
  const [showStartupSplash, setShowStartupSplash] = useState(shouldShowStartupSplash);
  const { user, accessToken, hasHydrated, clearAuth } = useAuthStore();
  const clearExam = useExamStore((state) => state.clearExam);
  const resetExam = useExamStore((state) => state.reset);
  const socket = useSocket(accessToken);

  const [screen, setScreen] = useState("login");
  const [bootstrapping, setBootstrapping] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isLoggingOutRef = useRef(false);

  useEffect(() => {
    if (!showStartupSplash) {
      document.documentElement.dataset.windowTheme = "app";
      window.electronAPI?.setTitleBarTheme?.("app");
    }
  }, [showStartupSplash]);

  const navigateTo = useCallback((nextScreen) => {
    setScreen(nextScreen);
  }, []);

  const flow = useCandidateFlow({
    user,
    accessToken,
    socket,
    screen,
    isLoggingOut,
    navigateTo,
  });

  const { clearPrecheckArtifacts } = flow;

  const resetToLogin = useCallback(() => {
    disconnectSocket();
    clearExam?.();
    resetExam?.();
    clearAuth?.();
    navigateTo("login");
    setBootstrapping(false);
    setIsLoggingOut(false);
    clearPrecheckArtifacts();
    isLoggingOutRef.current = false;
  }, [clearAuth, clearExam, clearPrecheckArtifacts, navigateTo, resetExam]);

  const handleLogout = useCallback(async () => {
    if (isLoggingOutRef.current) return;

    isLoggingOutRef.current = true;
    setIsLoggingOut(true);
    clearPrecheckArtifacts();
    navigateTo("login");

    await cleanupElectronSession();
    disconnectSocket();

    useExamStore.getState().clearExam?.();
    useExamStore.getState().reset?.();
    clearStorageKeys(["app-screen", "auth-storage", "exam-storage"]);
    useAuthStore.getState().clearAuth?.();

    setBootstrapping(false);
    setIsLoggingOut(false);
    isLoggingOutRef.current = false;
  }, [clearPrecheckArtifacts, navigateTo]);

  const handleLogin = useCallback(
    async (loggedUser) => {
      isLoggingOutRef.current = false;
      setBootstrapping(true);

      await cleanupElectronSession();
      disconnectSocket();

      useExamStore.getState().clearExam?.();
      useExamStore.getState().reset?.();
      clearStorageKeys(["app-screen", "exam-storage"]);

      const nextScreen = resolveRoleScreen(loggedUser?.role);
      if (nextScreen === "candidate-dashboard") {
        try {
          localStorage.setItem("app-screen", "candidate-dashboard");
        } catch (error) {
          console.warn("Unable to persist dashboard screen:", error);
        }
      }
      navigateTo(nextScreen);
      setBootstrapping(false);
    },
    [navigateTo],
  );

  useEffect(() => {
    if (!hasHydrated || isLoggingOut) return undefined;
    let cancelled = false;

    const bootstrap = async () => {
      try {
        if (!user || !accessToken) {
          if (!cancelled) {
            navigateTo("login");
            setBootstrapping(false);
          }
          return;
        }

        const nextScreen = resolveRoleScreen(user.role);
        if (nextScreen !== "candidate-dashboard") {
          if (!cancelled) {
            navigateTo(nextScreen);
            setBootstrapping(false);
          }
          return;
        }

        await cleanupElectronSession();
        if (cancelled || isLoggingOutRef.current) return;

        useExamStore.getState().clearExam?.();
        useExamStore.getState().reset?.();

        try {
          localStorage.setItem("app-screen", "candidate-dashboard");
          localStorage.removeItem("exam-storage");
          sessionStorage.setItem("app-screen", "candidate-dashboard");
          sessionStorage.removeItem("exam-storage");
        } catch (error) {
          console.warn("Unable to clear bootstrap assessment state:", error);
        }

        navigateTo("candidate-dashboard");
        setBootstrapping(false);
      } catch (error) {
        console.warn("Bootstrap failed:", error);
        if (!cancelled) resetToLogin();
      }
    };

    const timer = window.setTimeout(() => {
      void bootstrap();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [hasHydrated, isLoggingOut, user, accessToken, navigateTo, resetToLogin]);

  return {
    showStartupSplash,
    finishStartupSplash: () => setShowStartupSplash(false),
    hasHydrated,
    isLoggingOut,
    bootstrapping,
    screen,
    setScreen: navigateTo,
    user,
    accessToken,
    handleLogin,
    handleLogout,
    currentExam: flow.currentExam,
    currentAssessment: flow.currentAssessment,
    precheckArtifacts: flow.precheckArtifacts,
    handleEnterExam: flow.handleEnterExam,
    handlePreCheckPass: flow.handlePreCheckPass,
    handleStartMonitoring: flow.handleStartMonitoring,
    handleReturnToDashboard: flow.handleReturnToDashboard,
    handleExamComplete: flow.handleExamComplete,
  };
}
