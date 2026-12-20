import React, { useEffect, useMemo, useState } from "react";
import "../../styles/common/SplashScreen.css";

const TOTAL_DURATION = 4000;
const BLACK_TEXT_DURATION = 500;
const FRAME_DURATION = 250;
const EXIT_DURATION = 450;

const importedSplashImages = import.meta.glob("../../../assets/splash/*.{jpg,jpeg,png,webp}", {
  eager: true,
  import: "default",
});

const SPLASH_IMAGES = Object.entries(importedSplashImages)
  .sort(([pathA], [pathB]) =>
    pathA.localeCompare(pathB, undefined, {
      numeric: true,
      sensitivity: "base",
    }),
  )
  .map(([, imageUrl]) => imageUrl);

export default function StartupSplash({ onFinish }) {
  const [elapsed, setElapsed] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.windowTheme = "splash";
    window.electronAPI?.setTitleBarTheme?.("splash");

    SPLASH_IMAGES.forEach((src) => {
      const image = new Image();
      image.src = src;
    });
  }, []);

  useEffect(() => {
    const startedAt = performance.now();

    const frameTimer = window.setInterval(() => {
      const nextElapsed = performance.now() - startedAt;
      setElapsed(Math.min(nextElapsed, TOTAL_DURATION));
    }, 50);

    const exitTimer = window.setTimeout(() => {
      setIsExiting(true);
    }, TOTAL_DURATION - EXIT_DURATION);

    const finishTimer = window.setTimeout(() => {
      document.documentElement.dataset.windowTheme = "app";
      window.electronAPI?.setTitleBarTheme?.("app");
      onFinish?.();
    }, TOTAL_DURATION);

    return () => {
      window.clearInterval(frameTimer);
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
    };
  }, [onFinish]);

  const currentImage = useMemo(() => {
    if (elapsed < BLACK_TEXT_DURATION || SPLASH_IMAGES.length === 0) {
      return null;
    }
    const frameIndex = Math.floor((elapsed - BLACK_TEXT_DURATION) / FRAME_DURATION);
    return SPLASH_IMAGES[frameIndex % SPLASH_IMAGES.length];
  }, [elapsed]);

  const progress = Math.min((elapsed / TOTAL_DURATION) * 100, 100);
  const isImageVisible = Boolean(currentImage);

  return (
    <div
      className={`startup-splash ${isExiting ? "startup-splash--exit" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="3rdEyeZ360 is starting"
    >
      <div className="startup-splash__content">
        <h1
          className={`startup-splash__wordmark ${
            isImageVisible ? "startup-splash__wordmark--masked" : ""
          }`}
          style={isImageVisible ? { "--splash-image": `url("${currentImage}")` } : undefined}
        >
          3rdEyeZ360
        </h1>
      </div>

      <div className="startup-splash__progress" aria-hidden="true">
        <div
          className="startup-splash__progress-value"
          style={{ "--splash-progress": `${progress}%` }}
        />
      </div>
    </div>
  );
}
