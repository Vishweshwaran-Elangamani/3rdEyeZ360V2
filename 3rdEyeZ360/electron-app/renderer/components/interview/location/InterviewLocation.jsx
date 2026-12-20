import React, { useState } from "react";
import { submitAssignmentLocation } from "../../../services/api/interviewerApi";
import "../../../styles/interview/InterviewLocation.css";

export function captureDeviceLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation is unavailable on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy_meters: position.coords.accuracy,
        }),
      (geoError) =>
        reject(
          new Error(
            geoError.code === 1
              ? "Location permission denied. Enable location access in system settings."
              : geoError.message || "Location unavailable",
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

export function LocationMap({ point }) {
  if (!point) {
    return <div className="iv-loc__empty">Location not available.</div>;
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
    <div className="iv-loc__map-wrap">
      <div className="iv-loc__map-frame-box">
        <iframe
          title="Current location map"
          src={embed}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="iv-loc__map-frame"
        />
      </div>

      <div className="iv-loc__coords-grid">
        <div className="iv-loc__coord-cell">
          <div className="iv-loc__coord-label">Coordinates</div>
          <div className="iv-loc__coord-mono">
            {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
          </div>
        </div>

        <div className="iv-loc__coord-cell">
          <div className="iv-loc__coord-label">Reported Accuracy</div>
          <div
            className={`iv-loc__accuracy ${
              accGood ? "iv-loc__accuracy--good" : "iv-loc__accuracy--warn"
            }`}
          >
            ±{roundedAcc} m
          </div>
        </div>
      </div>

      <div>
        <a href={url} target="_blank" rel="noopener noreferrer" className="iv-loc__map-link">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          View current position on map
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
        </a>
      </div>
    </div>
  );
}

export default function LocationCapture({ assignmentId, token, stage = "setup", onSaved }) {
  const [point, setPoint] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  const handleCapture = async () => {
    setBusy(true);
    setError("");
    setConfirmed(false);
    try {
      setPoint(await captureDeviceLocation());
    } catch (captureError) {
      setError(captureError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!point) return;
    setBusy(true);
    setError("");
    try {
      const data = await submitAssignmentLocation(assignmentId, stage, point, token);
      setConfirmed(true);
      onSaved?.(data?.location);
    } catch (saveError) {
      setError(saveError.response?.data?.detail || saveError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`iv-loc ${confirmed ? "iv-loc--confirmed" : ""}`}>
      <div className="iv-loc__head">
        <div className="iv-loc__title-row">
          <span
            className={`iv-loc__icon-box ${confirmed ? "iv-loc__icon-box--confirmed" : ""}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </span>
          <strong className="iv-loc__title">Location Verification</strong>
        </div>

        {confirmed ? (
          <span className="iv-loc__confirmed-pill">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Confirmed
          </span>
        ) : null}
      </div>

      <p className="iv-loc__copy">
        With your permission, capture your current device-reported location. Accuracy may vary. The
        interviewer will see the comparison.
      </p>

      <div className="iv-loc__actions">
        <button
          type="button"
          disabled={busy || confirmed}
          onClick={handleCapture}
          className={`iv-loc__capture-btn ${point ? "iv-loc__capture-btn--secondary" : ""}`}
        >
          {busy && !point ? "Locating..." : point ? "Re-capture Location" : "Get Current Location"}
        </button>

        {point && !confirmed ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className="iv-loc__confirm-btn"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            {busy ? "Confirming..." : "Confirm Location"}
          </button>
        ) : null}
      </div>

      {point ? <LocationMap point={point} /> : null}

      {error ? (
        <div className="iv-loc__error" role="alert">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="iv-loc__error-icon">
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
