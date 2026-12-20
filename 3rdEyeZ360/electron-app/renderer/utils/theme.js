import { useState, useEffect, useCallback } from "react";

export const THEME_STORAGE_KEY = "3rdeyez360.theme";

export const THEMES = {
  dark: {
    name: "dark",
    canvas: "#07080d",
    canvasTint:
      "radial-gradient(ellipse at top left, #10152a 0%, #07080d 50%), radial-gradient(ellipse at bottom right, #1a0f2e 0%, #07080d 60%)",
    surface: "rgba(22, 26, 40, 0.6)",
    surfaceSolid: "#141826",
    surfaceElevated: "rgba(30, 34, 50, 0.85)",
    surfaceGlass: "rgba(255, 255, 255, 0.05)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.08)",
    cardSurface: "rgba(28, 32, 48, 0.72)",
    cardSurfaceHover: "rgba(34, 38, 56, 0.82)",
    panelBg: "#0f1220",
    border: "rgba(255, 255, 255, 0.09)",
    borderStrong: "rgba(255, 255, 255, 0.16)",
    borderAccent: "rgba(91, 140, 255, 0.45)",
    textPrimary: "#ffffff",
    textSecondary: "#d5daea",
    textMuted: "#98a0ba",
    textFaint: "#6b7286",
    label: "#c7cee3",
    accent: "#5b8cff",
    accent2: "#a065ff",
    accent3: "#ff6ec7",
    accentGradient: "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
    accentGradientSoft:
      "linear-gradient(135deg, rgba(91,140,255,0.15) 0%, rgba(160,101,255,0.15) 50%, rgba(255,110,199,0.15) 100%)",
    accentSoft: "rgba(91,140,255,0.12)",
    success: "#57e0a0",
    successGradient: "linear-gradient(135deg, #3ecf8e 0%, #22a37a 100%)",
    successBg: "rgba(62,207,142,0.14)",
    warning: "#f0bd63",
    warningGradient: "linear-gradient(135deg, #ffc94b 0%, #e8850b 100%)",
    warningBg: "rgba(232,176,75,0.14)",
    danger: "#ff8686",
    dangerGradient: "linear-gradient(135deg, #ff7a7a 0%, #d94a4a 100%)",
    dangerBg: "rgba(239,106,106,0.14)",
    info: "#7fb0ff",
    infoBg: "rgba(109,165,255,0.14)",
    overlay: "rgba(3,5,10,0.78)",
    glowAccent: "0 8px 32px rgba(91,140,255,0.28), 0 0 60px rgba(160,101,255,0.15)",
    glowSuccess: "0 6px 24px rgba(62,207,142,0.28)",
    glowWarning: "0 6px 24px rgba(232,176,75,0.28)",
    glowDanger: "0 6px 24px rgba(239,106,106,0.28)",
    inputBg: "rgba(255,255,255,0.06)",
    inputReadonly: "rgba(255,255,255,0.03)",
    wheelMask: "#181c2c",
    iconStroke: "rgba(200, 210, 240, 0.32)",
    bubbleFill: "rgba(255, 255, 255, 0.06)",
    bubbleBorder: "rgba(255, 255, 255, 0.20)",
    bubbleHighlight: "rgba(255, 255, 255, 0.35)",
    sidebarBg: "#0f1220",
    browserBg: "#050609",
    tabBar: "#0f1220",
    timerPillBg: "rgba(20, 24, 38, 0.55)",
    timerPillBorder: "rgba(255, 255, 255, 0.08)",
    timerConsumed: "rgba(255, 255, 255, 0.09)",
    timerGreen: "#52c98d",
    timerYellow: "#d4b356",
    timerRed: "#e07777",
  },
  light: {
    name: "light",
    canvas: "#eef1fb",
    canvasTint:
      "radial-gradient(ellipse at top left, #dbe4ff 0%, #eef1fb 45%), radial-gradient(ellipse at bottom right, #ffd9ec 0%, #eef1fb 55%)",
    surface: "rgba(255, 255, 255, 0.82)",
    surfaceSolid: "#ffffff",
    surfaceElevated: "rgba(255, 255, 255, 0.94)",
    surfaceGlass: "rgba(255, 255, 255, 0.65)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.9)",
    cardSurface: "#ffffff",
    cardSurfaceHover: "#fbfcff",
    panelBg: "#ffffff",
    border: "rgba(20, 28, 60, 0.10)",
    borderStrong: "rgba(20, 28, 60, 0.18)",
    borderAccent: "rgba(75, 96, 232, 0.45)",
    textPrimary: "#0b1024",
    textSecondary: "#2a3150",
    textMuted: "#5a6280",
    textFaint: "#98a0ba",
    label: "#42496a",
    accent: "#4b60e8",
    accent2: "#7c3aed",
    accent3: "#e94aa8",
    accentGradient: "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
    accentGradientSoft:
      "linear-gradient(135deg, rgba(75,96,232,0.12) 0%, rgba(124,58,237,0.12) 50%, rgba(233,74,168,0.12) 100%)",
    accentSoft: "rgba(75,96,232,0.12)",
    success: "#0b8f57",
    successGradient: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    successBg: "rgba(14,165,100,0.16)",
    warning: "#c47908",
    warningGradient: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
    warningBg: "rgba(217,119,6,0.16)",
    danger: "#c81e1e",
    dangerGradient: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
    dangerBg: "rgba(220,38,38,0.14)",
    info: "#2563eb",
    infoBg: "rgba(37,99,235,0.14)",
    overlay: "rgba(20, 28, 60, 0.4)",
    glowAccent: "0 12px 40px rgba(75,96,232,0.25), 0 0 60px rgba(124,58,237,0.15)",
    glowSuccess: "0 8px 28px rgba(14,165,100,0.28)",
    glowWarning: "0 8px 28px rgba(217,119,6,0.28)",
    glowDanger: "0 8px 28px rgba(220,38,38,0.28)",
    inputBg: "#ffffff",
    inputReadonly: "#f2f4fa",
    wheelMask: "#ffffff",
    iconStroke: "rgba(45, 60, 130, 0.32)",
    bubbleFill: "rgba(75, 96, 232, 0.08)",
    bubbleBorder: "rgba(75, 96, 232, 0.24)",
    bubbleHighlight: "rgba(255, 255, 255, 0.9)",
    sidebarBg: "#ffffff",
    browserBg: "#f6f8fd",
    tabBar: "#f6f8fd",
    timerPillBg: "rgba(255, 255, 255, 0.75)",
    timerPillBorder: "rgba(20, 28, 60, 0.10)",
    timerConsumed: "rgba(20, 28, 60, 0.10)",
    timerGreen: "#3ea67a",
    timerYellow: "#b8933f",
    timerRed: "#c85757",
  },
};

export function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch (error) {
      console.warn("Theme storage access failed:", error);
    }
    return "dark";
  });

  useEffect(() => {
    try {
      document.documentElement.dataset.theme = theme;
    } catch (error) {
      console.warn("Theme storage access failed:", error);
    }
  }, [theme]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setTheme(e.newValue);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch (error) {
        console.warn("Theme storage access failed:", error);
      }
      return next;
    });
  }, []);

  return { theme, toggleTheme, t: THEMES[theme] || THEMES.dark };
}
