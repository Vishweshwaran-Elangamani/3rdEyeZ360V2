import { useCallback, useRef, useState } from "react";
import { stopCandidateWebRTC } from "../../../services/media/candidateWebRTC";
import { stopCameraStream } from "../../../services/media/cameraStream";
import { useActiveExamBrowserSync } from "./useActiveExamBrowserSync";

async function invokeCleanup(name, fn) {
  try {
    await fn?.();
  } catch (error) {
    console.warn(`${name} failed:`, error);
  }
}

export function useActiveExamBrowser({
  allowedSites,
  activeUrl,
  nativeLive,
  isExamRunning,
  isPaused,
  identityBlocked,
  violationsOpen,
  isRemovalActive,
  refs,
}) {
  const browserAreaRef = useRef(null);
  const browserOpenedRef = useRef(false);
  const browserOpeningRef = useRef(false);
  const browserVisibleRef = useRef(false);
  const lastBrowserBoundsRef = useRef(null);
  const lastNavigatedUrlRef = useRef(null);

  const [browserError, setBrowserError] = useState("");
  const { completedRef, monitoringStartedRef } = refs;

  const safeElectron = useCallback(async (runner, fallbackMessage, options = {}) => {
    const { silent = false } = options;
    try {
      const result = await runner();
      if (result && typeof result === "object" && "success" in result && result.success !== true) {
        throw new Error(result?.error || fallbackMessage);
      }
      if (!silent) setBrowserError("");
      return true;
    } catch (error) {
      console.warn(fallbackMessage, error);
      if (!silent) setBrowserError(error?.message || fallbackMessage);
      return false;
    }
  }, []);

  const cleanupExamShell = useCallback(async () => {
    monitoringStartedRef.current = false;
    await invokeCleanup("stopCandidateWebRTC", () => stopCandidateWebRTC());
    await invokeCleanup("stopCameraStream", () => stopCameraStream());
    await invokeCleanup("stopCapture", () => window.electronAPI?.stopCapture?.());
    await invokeCleanup("closeBrowser", () => window.electronAPI?.closeBrowser?.());
    await invokeCleanup("disableLockdown", () => window.electronAPI?.disableLockdown?.());
    await invokeCleanup("exitExamWindowMode", () => window.electronAPI?.exitExamWindowMode?.());
    await invokeCleanup("setClosable", () => window.electronAPI?.setClosable?.(true));
    browserOpenedRef.current = false;
    browserOpeningRef.current = false;
    browserVisibleRef.current = false;
    lastBrowserBoundsRef.current = null;
    lastNavigatedUrlRef.current = null;
  }, [monitoringStartedRef]);

  const resizeBrowserToArea = useCallback(
    async (force = false) => {
      if (!browserAreaRef.current || !window.electronAPI || completedRef.current) return false;

      const rect = browserAreaRef.current.getBoundingClientRect();
      const bounds = {
        x: Math.max(0, Math.round(rect.left)),
        y: Math.max(0, Math.round(rect.top)),
        width: Math.max(1, Math.round(rect.width)),
        height: Math.max(1, Math.round(rect.height)),
      };
      if (bounds.width <= 1 || bounds.height <= 1) return false;

      const prev = lastBrowserBoundsRef.current;
      if (
        !force &&
        prev &&
        prev.x === bounds.x &&
        prev.y === bounds.y &&
        prev.width === bounds.width &&
        prev.height === bounds.height
      ) {
        return true;
      }

      try {
        const result = await window.electronAPI.resizeBrowser(bounds);
        const ok = !result || result.success !== false;
        if (ok) lastBrowserBoundsRef.current = bounds;
        return ok;
      } catch (error) {
        console.warn("Failed to resize WebContentsView:", error);
        return false;
      }
    },
    [completedRef],
  );

  const showBrowserForActiveState = useCallback(
    async (force = false) => {
      if (
        !window.electronAPI ||
        !browserOpenedRef.current ||
        completedRef.current ||
        violationsOpen ||
        identityBlocked ||
        isRemovalActive
      ) {
        return false;
      }
      if (!force && browserVisibleRef.current) {
        await resizeBrowserToArea(false);
        return true;
      }

      let shown = await safeElectron(
        () => window.electronAPI.showBrowser(),
        "Failed to show secured browser.",
        { silent: true },
      );
      if (!shown) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        shown = await safeElectron(
          () => window.electronAPI.showBrowser(),
          "Failed to show secured browser.",
          { silent: true },
        );
      }
      if (!shown) return false;

      const resized = await safeElectron(
        () => resizeBrowserToArea(true),
        "Failed to resize BrowserView",
        { silent: false },
      );
      if (!resized) return false;

      await safeElectron(
        () => window.electronAPI.restoreBrowser(),
        "Failed to restore secured browser.",
        { silent: true },
      );
      browserVisibleRef.current = true;
      return true;
    },
    [
      completedRef,
      violationsOpen,
      identityBlocked,
      isRemovalActive,
      resizeBrowserToArea,
      safeElectron,
    ],
  );

  const hideBrowserForPause = useCallback(async () => {
    if (!window.electronAPI || completedRef.current || !browserOpenedRef.current) return false;
    if (!browserVisibleRef.current) return true;
    const ok = await safeElectron(
      () => window.electronAPI.hideBrowser(),
      "Failed to hide secured browser.",
      { silent: true },
    );
    if (ok) browserVisibleRef.current = false;
    return ok;
  }, [completedRef, safeElectron]);

  const hideBrowserImmediately = useCallback(() => {
    browserVisibleRef.current = false;
    void window.electronAPI?.hideBrowser?.();
  }, []);

  const openSecuredBrowser = useCallback(
    async (obtainEntryPermission) => {
      if (
        !window.electronAPI ||
        completedRef.current ||
        browserOpenedRef.current ||
        browserOpeningRef.current
      ) {
        return;
      }
      if (nativeLive || !allowedSites.length) return;
      if (!isExamRunning) {
        setBrowserError("");
        return;
      }

      browserOpeningRef.current = true;
      try {
        const entryAllowed = await obtainEntryPermission();
        if (completedRef.current) return;
        if (!entryAllowed) {
          await cleanupExamShell();
          return;
        }

        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (completedRef.current || browserOpenedRef.current) return;

        const rect = browserAreaRef.current?.getBoundingClientRect();
        const initialBounds = rect
          ? {
              x: Math.max(0, Math.round(rect.left)),
              y: Math.max(0, Math.round(rect.top)),
              width: Math.max(1, Math.round(rect.width)),
              height: Math.max(1, Math.round(rect.height)),
            }
          : null;

        const ok = await safeElectron(
          () =>
            window.electronAPI.openBrowser({
              allowedWebsites: allowedSites,
              bounds: initialBounds,
            }),
          "Failed to open secured browser.",
        );
        if (!completedRef.current && ok) {
          browserOpenedRef.current = true;
          lastBrowserBoundsRef.current = initialBounds;
          lastNavigatedUrlRef.current = allowedSites[0] || null;
          setBrowserError("");
          browserVisibleRef.current = true;
          if (isPaused || identityBlocked) {
            await hideBrowserForPause();
          }
        }
      } finally {
        browserOpeningRef.current = false;
      }
    },
    [
      allowedSites,
      cleanupExamShell,
      completedRef,
      hideBrowserForPause,
      identityBlocked,
      isExamRunning,
      isPaused,
      nativeLive,
      safeElectron,
    ],
  );

  useActiveExamBrowserSync({
    browserAreaRef,
    browserOpenedRef,
    browserVisibleRef,
    lastNavigatedUrlRef,
    completedRef,
    activeUrl,
    isPaused,
    identityBlocked,
    violationsOpen,
    safeElectron,
    resizeBrowserToArea,
    showBrowserForActiveState,
    hideBrowserForPause,
  });

  return {
    browserAreaRef,
    browserOpenedRef,
    browserVisibleRef,
    browserError,
    setBrowserError,
    safeElectron,
    cleanupExamShell,
    showBrowserForActiveState,
    hideBrowserForPause,
    hideBrowserImmediately,
    openSecuredBrowser,
  };
}
