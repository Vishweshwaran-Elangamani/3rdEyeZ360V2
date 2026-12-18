import React, { useEffect, useState } from "react";
import axios from "axios";

const API = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000");
const THEME_STORAGE_KEY = "3rdeyez360.theme";

const THEMES = {
  dark: {
    name: "dark",
    surfaceGlass: "rgba(255, 255, 255, 0.035)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.06)",
    cardSurface: "rgba(22, 26, 40, 0.58)",
    border: "rgba(255, 255, 255, 0.08)",
    borderStrong: "rgba(255, 255, 255, 0.13)",
    borderAccent: "rgba(91, 140, 255, 0.4)",
    textPrimary: "#f1f3fb",
    textSecondary: "#a8afc7",
    textMuted: "#6b7286",
    accent: "#5b8cff",
    accentSoft: "rgba(91, 140, 255, 0.12)",
    accentGradient: "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
    glowAccent: "0 8px 26px rgba(91, 140, 255, 0.28)",
    success: "#3ecf8e",
    successBg: "rgba(62, 207, 142, 0.12)",
    successGradient: "linear-gradient(135deg, #3ecf8e 0%, #22a37a 100%)",
    glowSuccess: "0 6px 22px rgba(62, 207, 142, 0.28)",
    warning: "#e8b04b",
    danger: "#ef6a6a",
    dangerBg: "rgba(239, 106, 106, 0.12)",
  },
  light: {
    name: "light",
    surfaceGlass: "rgba(255, 255, 255, 0.65)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.9)",
    cardSurface: "rgba(255, 255, 255, 0.88)",
    border: "rgba(20, 28, 60, 0.09)",
    borderStrong: "rgba(20, 28, 60, 0.16)",
    borderAccent: "rgba(75, 96, 232, 0.4)",
    textPrimary: "#0b1024",
    textSecondary: "#3a4160",
    textMuted: "#6a7290",
    accent: "#4b60e8",
    accentSoft: "rgba(75, 96, 232, 0.10)",
    accentGradient: "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
    glowAccent: "0 10px 30px rgba(75, 96, 232, 0.24)",
    success: "#0ea564",
    successBg: "rgba(14, 165, 100, 0.14)",
    successGradient: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    glowSuccess: "0 6px 22px rgba(14, 165, 100, 0.26)",
    warning: "#d97706",
    danger: "#dc2626",
    dangerBg: "rgba(220, 38, 38, 0.10)",
  },
};

function useSyncedTheme(themeProp) {
  const [storedTheme, setStoredTheme] = useState(() => {
    try {
      const val = localStorage.getItem(THEME_STORAGE_KEY);
      if (val === "light" || val === "dark") return val;
    } catch {}
    return "dark";
  });

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setStoredTheme(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const activeName =
    themeProp === "light" || themeProp === "dark" ? themeProp : storedTheme;
  return THEMES[activeName] || THEMES.dark;
}

export function captureDeviceLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is unavailable on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy_meters: p.coords.accuracy,
        }),
      (e) =>
        reject(
          new Error(
            e.code === 1
              ? "Location permission denied. Enable location access in system settings."
              : e.message || "Location unavailable",
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

export function LocationMap({ point, theme }) {
  const t = useSyncedTheme(theme);

  if (!point) {
    return (
      <div
        style={{
          marginTop: 8,
          padding: "12px 14px",
          borderRadius: 12,
          border: `1px dashed ${t.borderStrong}`,
          background: t.surfaceGlass,
          color: t.textMuted,
          fontSize: 12.5,
          fontFamily: "'Inter', sans-serif",
        }}
      >
        Location not available.
      </div>
    );
  }

  const { latitude, longitude, accuracy_meters } = point;
  const url = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
  const delta = 0.006;
  const bbox = `${longitude - delta},${latitude - delta},${longitude + delta},${latitude + delta}`;
  const embed = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    bbox,
  )}&layer=mapnik&marker=${latitude}%2C${longitude}`;
  const roundedAcc = Math.round(Number(accuracy_meters) || 0);
  const accGood = roundedAcc > 0 && roundedAcc <= 200;

  return (
    <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <div
        style={{
          overflow: "hidden",
          borderRadius: 13,
          border: `1px solid ${t.borderStrong}`,
          background: "#0b0e18",
          lineHeight: 0,
        }}
      >
        <iframe
          title="Current location map"
          src={embed}
          loading="lazy"
          referrerPolicy="no-referrer"
          style={{ width: "100%", height: 190, border: 0, display: "block" }}
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 8,
        }}
      >
        <div
          style={{
            padding: "9px 12px",
            borderRadius: 11,
            background: t.surfaceGlass,
            border: `1px solid ${t.border}`,
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: "uppercase",
              color: t.textMuted,
              marginBottom: 3,
            }}
          >
            Coordinates
          </div>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: t.textPrimary,
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
          </div>
        </div>

        <div
          style={{
            padding: "9px 12px",
            borderRadius: 11,
            background: t.surfaceGlass,
            border: `1px solid ${t.border}`,
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: "uppercase",
              color: t.textMuted,
              marginBottom: 3,
            }}
          >
            Reported Accuracy
          </div>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: accGood ? t.success : t.warning,
              fontFamily: "'Space Grotesk', sans-serif",
            }}
          >
            ±{roundedAcc} m
          </div>
        </div>
      </div>

      <div>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "6px 12px",
            borderRadius: 999,
            background: t.accentSoft,
            border: `1px solid ${t.borderAccent}`,
            color: t.accent,
            fontSize: 12,
            fontWeight: 600,
            textDecoration: "none",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          View current position on map
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
        </a>
      </div>
    </div>
  );
}

export default function LocationCapture({
  assignmentId,
  token,
  stage = "setup",
  onSaved,
  theme,
}) {
  const t = useSyncedTheme(theme);
  const [point, setPoint] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  const get = async () => {
    setBusy(true);
    setError("");
    setConfirmed(false);
    try {
      setPoint(await captureDeviceLocation());
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!point) return;
    setBusy(true);
    setError("");
    try {
      const r = await axios.post(
        `${API}/api/interviews/assignments/${assignmentId}/location/${stage}`,
        point,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setConfirmed(true);
      onSaved?.(r.data.location);
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      style={{
        padding: 16,
        borderRadius: 14,
        border: `1px solid ${confirmed ? `${t.success}66` : t.borderStrong}`,
        background: t.surfaceGlass,
        color: t.textPrimary,
        fontFamily: "'Inter', sans-serif",
        transition: "border-color 0.25s ease, background 0.35s ease",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 6,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: confirmed ? t.successBg : t.accentSoft,
              border: `1px solid ${confirmed ? `${t.success}55` : t.borderAccent}`,
              color: confirmed ? t.success : t.accent,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </span>
          <strong
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: t.textPrimary,
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: -0.2,
            }}
          >
            Location Verification
          </strong>
        </div>

        {confirmed ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              padding: "4px 10px",
              borderRadius: 999,
              background: t.successBg,
              border: `1px solid ${t.success}55`,
              color: t.success,
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Confirmed
          </span>
        ) : null}
      </div>

      <p
        style={{
          margin: "0 0 14px",
          fontSize: 12.5,
          color: t.textSecondary,
          lineHeight: 1.55,
        }}
      >
        With your permission, capture your current device-reported location. Accuracy may vary. The interviewer will see the comparison.
      </p>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button
          type="button"
          disabled={busy || confirmed}
          onClick={get}
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            border: point ? `1px solid ${t.borderStrong}` : "none",
            background:
              busy || confirmed
                ? t.surfaceGlass
                : point
                  ? t.surfaceGlassHover
                  : t.accentGradient,
            color: busy || confirmed ? t.textMuted : point ? t.textPrimary : "#ffffff",
            fontSize: 13,
            fontWeight: 700,
            cursor: busy || confirmed ? "not-allowed" : "pointer",
            boxShadow: !point && !busy && !confirmed ? t.glowAccent : "none",
            fontFamily: "'Inter', sans-serif",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {busy && !point ? "Locating..." : point ? "Re-capture Location" : "Get Current Location"}
        </button>

        {point && !confirmed ? (
          <button
            type="button"
            disabled={busy}
            onClick={confirm}
            style={{
              padding: "10px 16px",
              borderRadius: 10,
              border: "none",
              background: busy ? t.borderStrong : t.successGradient,
              color: "#ffffff",
              fontSize: 13,
              fontWeight: 700,
              cursor: busy ? "wait" : "pointer",
              boxShadow: busy ? "none" : t.glowSuccess,
              fontFamily: "'Inter', sans-serif",
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {busy ? "Confirming..." : "Confirm Location"}
          </button>
        ) : null}
      </div>

      {point ? <LocationMap point={point} theme={theme} /> : null}

      {error ? (
        <div
          style={{
            marginTop: 12,
            padding: "10px 12px",
            borderRadius: 11,
            background: t.dangerBg,
            border: `1px solid ${t.danger}55`,
            color: t.danger,
            fontSize: 12.5,
            lineHeight: 1.5,
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            style={{ flexShrink: 0, marginTop: 1 }}
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      ) : null}
    </section>
  );
}
