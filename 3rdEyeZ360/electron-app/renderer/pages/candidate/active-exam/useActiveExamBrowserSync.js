import { useEffect } from "react";

export function useActiveExamBrowserSync({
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
}) {
  useEffect(() => {
    let mounted = true;
    document.documentElement.dataset.examMode = "true";

    window.electronAPI
      ?.enterExamWindowMode?.()
      .then((result) => {
        if (mounted && result?.success === false) {
          console.error("Unable to enter secured exam window mode:", result.error);
        }
      })
      .catch((error) => {
        if (mounted) console.error("Unable to enter secured exam window mode:", error);
      });

    return () => {
      mounted = false;
      delete document.documentElement.dataset.examMode;
      window.electronAPI?.exitExamWindowMode?.().catch?.((error) => {
        console.error("Unable to restore the application window:", error);
      });
    };
  }, []);

  useEffect(
    () => () => {
      window.electronAPI?.closeBrowser?.().catch?.((error) => {
        console.warn("closeBrowser on unmount failed:", error);
      });
    },
    [],
  );

  useEffect(() => {
    if (!browserOpenedRef.current || completedRef.current || !window.electronAPI) return;
    if (isPaused || identityBlocked || violationsOpen) {
      void hideBrowserForPause();
    } else {
      void showBrowserForActiveState();
    }
  }, [
    browserOpenedRef,
    completedRef,
    isPaused,
    identityBlocked,
    violationsOpen,
    hideBrowserForPause,
    showBrowserForActiveState,
  ]);

  useEffect(() => {
    if (
      !activeUrl ||
      !browserOpenedRef.current ||
      completedRef.current ||
      isPaused ||
      identityBlocked ||
      violationsOpen
    ) {
      return undefined;
    }
    if (lastNavigatedUrlRef.current === activeUrl) return undefined;

    let cancelled = false;
    const navigate = async () => {
      const ok = await safeElectron(
        () => window.electronAPI.navigateBrowser(activeUrl),
        "Failed to navigate secured browser.",
      );
      if (!cancelled && ok) {
        lastNavigatedUrlRef.current = activeUrl;
        if (!browserVisibleRef.current) {
          await showBrowserForActiveState();
        }
      }
    };
    void navigate();
    return () => {
      cancelled = true;
    };
  }, [
    activeUrl,
    browserOpenedRef,
    browserVisibleRef,
    completedRef,
    lastNavigatedUrlRef,
    isPaused,
    identityBlocked,
    violationsOpen,
    safeElectron,
    showBrowserForActiveState,
  ]);

  useEffect(() => {
    const target = browserAreaRef.current;
    if (!target || typeof ResizeObserver === "undefined") return undefined;

    let frameId = null;
    const observer = new ResizeObserver(() => {
      if (!browserOpenedRef.current || completedRef.current || isPaused || violationsOpen) return;
      if (frameId) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => {
        void resizeBrowserToArea();
      });
    });
    observer.observe(target);

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [browserAreaRef, browserOpenedRef, completedRef, isPaused, violationsOpen, resizeBrowserToArea]);

  useEffect(() => {
    const onResize = () => {
      if (
        !browserOpenedRef.current ||
        completedRef.current ||
        isPaused ||
        identityBlocked ||
        violationsOpen
      ) {
        return;
      }
      void resizeBrowserToArea();
    };

    const id = window.setTimeout(onResize, 150);
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("resize", onResize);
    };
  }, [browserOpenedRef, completedRef, isPaused, identityBlocked, violationsOpen, resizeBrowserToArea]);
}
