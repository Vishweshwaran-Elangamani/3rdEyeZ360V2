import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import { useSocket } from "../../hooks/useSocket";
import NativeInterviewCall from "./NativeInterviewCall";
import ChatWindow from "../common/ChatWindow";
import useExaminerWebRTC from "../../services/examinerWebRTC";

const API = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000");
const THEME_STORAGE_KEY = "3rdeyez360.theme";

const THEMES = {
  dark: {
    name: "dark",
    canvas: "#07080d",
    surface: "rgba(22, 26, 40, 0.6)",
    surfaceSolid: "#141826",
    surfaceElevated: "rgba(30, 34, 50, 0.92)",
    surfaceGlass: "rgba(255, 255, 255, 0.05)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.08)",
    cardSurface: "rgba(28, 32, 48, 0.72)",
    panelBg: "#0f1220",
    border: "rgba(255, 255, 255, 0.09)",
    borderStrong: "rgba(255, 255, 255, 0.16)",
    borderAccent: "rgba(91, 140, 255, 0.45)",
    textPrimary: "#ffffff",
    textSecondary: "#d5daea",
    textMuted: "#98a0ba",
    textFaint: "#6b7286",
    accent: "#5b8cff",
    accent2: "#a065ff",
    accentGradient:
      "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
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
    overlay: "rgba(3,5,10,0.78)",
    glowAccent: "0 8px 28px rgba(91,140,255,0.28)",
    glowSuccess: "0 6px 24px rgba(62,207,142,0.28)",
    glowDanger: "0 6px 24px rgba(239,106,106,0.28)",
    inputBg: "rgba(255,255,255,0.06)",
  },
  light: {
    name: "light",
    canvas: "#eef1fb",
    surface: "rgba(255, 255, 255, 0.82)",
    surfaceSolid: "#ffffff",
    surfaceElevated: "rgba(255, 255, 255, 0.96)",
    surfaceGlass: "rgba(255, 255, 255, 0.65)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.9)",
    cardSurface: "#ffffff",
    panelBg: "#ffffff",
    border: "rgba(20, 28, 60, 0.10)",
    borderStrong: "rgba(20, 28, 60, 0.18)",
    borderAccent: "rgba(75, 96, 232, 0.45)",
    textPrimary: "#0b1024",
    textSecondary: "#2a3150",
    textMuted: "#5a6280",
    textFaint: "#98a0ba",
    accent: "#4b60e8",
    accent2: "#7c3aed",
    accentGradient:
      "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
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
    overlay: "rgba(20, 28, 60, 0.4)",
    glowAccent: "0 10px 32px rgba(75,96,232,0.24)",
    glowSuccess: "0 8px 24px rgba(14,165,100,0.26)",
    glowDanger: "0 8px 24px rgba(220,38,38,0.26)",
    inputBg: "#ffffff",
  },
};

function useSyncedTheme(themeProp) {
  const [stored, setStored] = useState(() => {
    try {
      const v = localStorage.getItem(THEME_STORAGE_KEY);
      if (v === "light" || v === "dark") return v;
    } catch {}
    return "dark";
  });

  useEffect(() => {
    const onStorage = (e) => {
      if (
        e.key === THEME_STORAGE_KEY &&
        (e.newValue === "light" || e.newValue === "dark")
      ) {
        setStored(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const key = themeProp === "light" || themeProp === "dark" ? themeProp : stored;
  return THEMES[key] || THEMES.dark;
}

const pick = (...v) => v.find((x) => x !== undefined && x !== null && x !== "");
const title = (v) =>
  String(v || "Monitoring event")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

function parseServerDateMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const text = String(value).trim();
  if (!text) return 0;
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const timestamp = new Date(hasTimezone ? text : `${text}Z`).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function LiveVideo({ stream, status, t, waitingForStart = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.srcObject = stream || null;
    if (stream) ref.current.play().catch(() => {});
  }, [stream]);

  const badgeText = stream
    ? waitingForStart
      ? "● IN WAITING ROOM · LIVE"
      : "● LIVE"
    : waitingForStart
      ? "● WAITING FOR CANDIDATE"
      : "● CONNECTING";

  const badgeBg = stream
    ? t.successGradient
    : waitingForStart
      ? t.warningGradient
      : t.dangerGradient;

  return (
    <div
      style={{
        background: "#05060b",
        border: `1px solid ${t.borderStrong}`,
        borderRadius: 14,
        overflow: "hidden",
        position: "relative",
        minHeight: 490,
      }}
    >
      <video
        ref={ref}
        autoPlay
        playsInline
        muted
        style={{
          display: stream ? "block" : "none",
          width: "100%",
          height: 490,
          objectFit: "contain",
          background: "#000",
        }}
      />
      {!stream && (
        <div
          style={{
            height: 490,
            display: "grid",
            placeItems: "center",
            textAlign: "center",
            color: t.textMuted,
            padding: 20,
          }}
        >
          <div>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: "50%",
                margin: "0 auto 12px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: t.accentSoft,
                border: `1px solid ${t.borderAccent}`,
                color: t.accent,
              }}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M23 7l-7 5 7 5V7z" />
                <rect x="1" y="5" width="15" height="14" rx="2" />
              </svg>
            </div>
            <b style={{ color: "#f1f3fb", fontFamily: "'Space Grotesk', sans-serif" }}>
              {waitingForStart
                ? "Waiting for candidate to join the waiting room"
                : "Waiting for candidate camera"}
            </b>
            <div style={{ marginTop: 6, fontSize: 12.5, color: "#98a0ba" }}>
              {waitingForStart
                ? "Candidate's live camera will appear here as soon as they enter the waiting screen."
                : `Connection: ${status}`}
            </div>
          </div>
        </div>
      )}
      <span
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          padding: "5px 11px",
          borderRadius: 999,
          background: badgeBg,
          color: "#ffffff",
          fontWeight: 800,
          fontSize: 11,
          letterSpacing: 0.4,
          boxShadow: stream ? t.glowSuccess : t.glowDanger,
        }}
      >
        {badgeText}
      </span>
      {waitingForStart && stream ? (
        <div
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            bottom: 12,
            padding: "9px 14px",
            borderRadius: 10,
            background: "rgba(7, 8, 13, 0.78)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            border: "1px solid rgba(87, 224, 160, 0.35)",
            color: "#d5daea",
            fontSize: 12,
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <span>Candidate is ready in the waiting room.</span>
          <span style={{ color: "#57e0a0", fontWeight: 700 }}>
            Click Start Interview to begin the live call
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function useInterviewMonitor(assignmentId) {
  const { accessToken, user } = useAuthStore();
  const socket = useSocket(accessToken);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [images, setImages] = useState({});
  const [loadingImages, setLoadingImages] = useState({});
  const [rejectModalViolation, setRejectModalViolation] = useState(null);
  const [rejectReason, setRejectReason] = useState("False positive");
  const attemptedImagesRef = useRef(new Set());

  useEffect(() => {
    setData(null);
    setError("");
    setImages({});
    setLoadingImages({});
    setRejectModalViolation(null);
    attemptedImagesRef.current = new Set();
  }, [assignmentId]);

  const load = useCallback(async () => {
    if (!assignmentId) return;
    try {
      const r = await axios.get(
        `${API}/api/interviews/assignments/${assignmentId}/monitor`,
        { headers },
      );
      setData(r.data);
      setError("");
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    }
  }, [assignmentId, headers]);

  useEffect(() => {
    if (!assignmentId) return undefined;
    load();
    const x = setInterval(load, 3000);
    return () => clearInterval(x);
  }, [assignmentId, load]);

  const assessment = data?.assessment || {};
  const exam = data?.exam || {};
  const assignment = data?.assignment || {};
  const interview = data?.interview || {};
  const candidate = data?.candidate || {};
  const violations = Array.isArray(data?.violations) ? data.violations : [];
  const warnings = Array.isArray(data?.warnings) ? data.warnings : [];

  const examId = pick(
    exam.examid,
    exam.exam_id,
    assignmentId ? `INTEX-${assignmentId}` : "",
  );
  const assessmentId = pick(
    assessment.assessmentid,
    assessment.assessment_id,
    assignmentId ? `INTASM-${assignmentId}` : "",
  );
  const candidateId = pick(
    candidate.userid,
    candidate.user_id,
    assignment?.candidate_id,
  );
  const candidateName = pick(
    candidate.name,
    candidate.full_name,
    candidate.email,
    candidateId,
  );
  const interviewerId = pick(
    user?.userid,
    user?.user_id,
    assignment?.interviewer_id,
  );

  useEffect(() => {
    if (!socket || !examId) return undefined;
    const onExamUpdated = (payload) => {
      const updated = payload?.exam || payload;
      const updatedId = updated?.examid || updated?.exam_id;
      if (!updatedId || String(updatedId) !== String(examId)) return;
      setData((previous) =>
        previous
          ? { ...previous, exam: { ...(previous.exam || {}), ...updated } }
          : previous,
      );
    };
    socket.on("exam_updated", onExamUpdated);
    return () => {
      socket.off("exam_updated", onExamUpdated);
    };
  }, [socket, examId]);

  const vcount = Number(
    pick(
      assessment.violationcount,
      assessment.violation_count,
      violations.filter(
        (v) =>
          String(v.review_status || v.reviewstatus).toUpperCase() !== "REJECTED",
      ).length,
      0,
    ),
  );
  const wcount = Number(
    pick(assessment.warningcount, assessment.warning_count, warnings.length, 0),
  );
  const threshold = Number(
    pick(
      assessment.violationthreshold,
      assessment.violation_threshold,
      exam.violationthreshold,
      exam.violation_threshold,
      0,
    ),
  );
  const pending = Boolean(
    pick(
      assessment.interviewthresholdreviewpending,
      assessment.interview_threshold_review_pending,
      false,
    ),
  );
  const pendingReviewCount = useMemo(
    () =>
      violations.filter((v) => {
        const rs = String(
          pick(v.reviewstatus, v.review_status, "PENDING"),
        ).toUpperCase();
        return rs !== "ACCEPTED" && rs !== "REJECTED";
      }).length,
    [violations],
  );

  const getImage = useCallback(
    async (v, { force = false } = {}) => {
      const id = v.violationid || v.violation_id;
      if (!id) return;
      if (!force && attemptedImagesRef.current.has(id)) return;
      attemptedImagesRef.current.add(id);
      setLoadingImages((x) => ({ ...x, [id]: true }));
      try {
        const r = await axios.get(`${API}/api/violations/${id}/evidence`, {
          headers,
        });
        const src = pick(
          r.data?.data_url,
          r.data?.dataurl,
          r.data?.image_url,
          r.data?.imageurl,
        );
        setImages((x) => ({ ...x, [id]: src || "" }));
      } catch {
        setImages((x) => ({ ...x, [id]: "" }));
      } finally {
        setLoadingImages((x) => ({ ...x, [id]: false }));
      }
    },
    [headers],
  );

  useEffect(() => {
    if (!assignmentId) return;
    violations
      .filter((v) =>
        pick(
          v.evidenceavailable,
          v.evidence_available,
          v.evidenceobject,
          v.evidence_object,
          false,
        ),
      )
      .slice(0, 30)
      .forEach((v) => getImage(v));
  }, [assignmentId, violations, getImage]);

  const review = useCallback(
    async (v, status, suppliedReason = "") => {
      const id = v.violationid || v.violation_id;
      if (!id) return;
      if (status === "REJECTED" && !suppliedReason.trim()) {
        setRejectReason("False positive");
        setRejectModalViolation(v);
        return;
      }
      setBusy(id + status);
      try {
        await axios.patch(
          `${API}/api/violations/${id}/review`,
          { status, reason: suppliedReason.trim() },
          { headers },
        );
        setRejectModalViolation(null);
        await load();
      } catch (e) {
        setError(e.response?.data?.detail || e.message);
      } finally {
        setBusy("");
      }
    },
    [headers, load],
  );

  const decide = useCallback(
    async (decision) => {
      if (!assignmentId) return;
      setBusy(decision);
      try {
        await axios.patch(
          `${API}/api/interviews/assignments/${assignmentId}/threshold-decision`,
          { decision },
          { headers },
        );
        await load();
      } catch (e) {
        setError(e.response?.data?.detail || e.message);
      } finally {
        setBusy("");
      }
    },
    [assignmentId, headers, load],
  );

  return {
    socket,
    headers,
    data,
    setData,
    error,
    setError,
    busy,
    images,
    loadingImages,
    retryImage: (v) => getImage(v, { force: true }),
    assessment,
    exam,
    assignment,
    interview,
    candidate,
    violations,
    warnings,
    examId,
    assessmentId,
    candidateId,
    candidateName,
    interviewerId,
    vcount,
    wcount,
    threshold,
    pending,
    pendingReviewCount,
    review,
    decide,
    load,
    rejectModalViolation,
    setRejectModalViolation,
    rejectReason,
    setRejectReason,
  };
}

export function InterviewAlertsPanel({
  monitor,
  theme,
  activeSubTab = "violations",
  onSubTabChange,
  isWide = false,
}) {
  const t = useSyncedTheme(theme);
  const [previewSrc, setPreviewSrc] = useState("");

  const {
    violations = [],
    warnings = [],
    vcount = 0,
    wcount = 0,
    threshold = 0,
    pendingReviewCount = 0,
    images = {},
    loadingImages = {},
    retryImage,
    busy = "",
    error = "",
    review,
    rejectModalViolation,
    setRejectModalViolation,
    rejectReason,
    setRejectReason,
  } = monitor || {};

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        color: t.textPrimary,
      }}
    >
      {/* TWO SUB-TABS: VIOLATIONS | WARNINGS */}
      <div
        style={{
          padding: "10px 16px",
          borderBottom: `1px solid ${t.border}`,
          background: t.surfaceGlass,
          display: "flex",
          flexDirection: "column",
          gap: 10,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 6,
            padding: 4,
            borderRadius: 11,
            background: t.cardSurface,
            border: `1px solid ${t.border}`,
          }}
        >
          <button
            type="button"
            onClick={() => onSubTabChange?.("violations")}
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: "none",
              background:
                activeSubTab === "violations" ? t.dangerBg : "transparent",
              color: activeSubTab === "violations" ? t.danger : t.textMuted,
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            <span>Violations</span>
            <span
              style={{
                minWidth: 20,
                height: 18,
                padding: "0 6px",
                borderRadius: 999,
                fontSize: 10.5,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                background:
                  activeSubTab === "violations" ? t.danger : t.surfaceGlass,
                color:
                  activeSubTab === "violations" ? "#ffffff" : t.textSecondary,
              }}
            >
              {violations.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSubTabChange?.("warnings")}
            style={{
              padding: "8px 10px",
              borderRadius: 8,
              border: "none",
              background:
                activeSubTab === "warnings" ? t.warningBg : "transparent",
              color: activeSubTab === "warnings" ? t.warning : t.textMuted,
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              fontFamily: "'Inter', sans-serif",
            }}
          >
            <span>Warnings</span>
            <span
              style={{
                minWidth: 20,
                height: 18,
                padding: "0 6px",
                borderRadius: 999,
                fontSize: 10.5,
                fontWeight: 800,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                background:
                  activeSubTab === "warnings" ? t.warning : t.surfaceGlass,
                color:
                  activeSubTab === "warnings" ? "#111827" : t.textSecondary,
              }}
            >
              {warnings.length}
            </span>
          </button>
        </div>

        {/* Compact Summary Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            flexWrap: "wrap",
            fontSize: 11,
            color: t.textMuted,
          }}
        >
          <span>
            Active Violations:{" "}
            <b style={{ color: t.danger }}>
              {vcount}/{threshold || "—"}
            </b>
          </span>
          <span>
            Pending Review:{" "}
            <b
              style={{
                color: pendingReviewCount > 0 ? t.warning : t.textPrimary,
              }}
            >
              {pendingReviewCount}
            </b>
          </span>
          <span>
            Warnings: <b style={{ color: t.warning }}>{wcount}</b>
          </span>
        </div>
      </div>

      {error ? (
        <div
          style={{
            margin: "12px 16px 0",
            padding: "9px 12px",
            borderRadius: 10,
            background: t.dangerBg,
            border: `1px solid ${t.danger}55`,
            color: t.danger,
            fontSize: 12,
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          {error}
        </div>
      ) : null}

      {/* SCROLLABLE SUB-TAB CONTENT */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          padding: "14px 16px 24px",
        }}
      >
        {activeSubTab === "violations" ? (
          violations.length === 0 ? (
            <div
              style={{
                padding: "32px 16px",
                borderRadius: 14,
                border: `1px dashed ${t.borderStrong}`,
                color: t.textMuted,
                fontSize: 13,
                textAlign: "center",
              }}
            >
              No violations recorded yet.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: isWide
                  ? "repeat(auto-fill, minmax(260px, 1fr))"
                  : "minmax(0, 1fr)",
                gap: 12,
                alignItems: "start",
              }}
            >
              {violations.map((v, i) => {
                const id = v.violationid || v.violation_id || i;
                const rs = String(
                  pick(v.reviewstatus, v.review_status, "PENDING"),
                ).toUpperCase();
                const available = Boolean(
                  pick(
                    v.evidenceavailable,
                    v.evidence_available,
                    v.evidenceobject,
                    v.evidence_object,
                    false,
                  ),
                );
                const src = images[id];
                const borderCol =
                  rs === "ACCEPTED"
                    ? `${t.success}66`
                    : rs === "REJECTED"
                      ? `${t.danger}66`
                      : t.border;
                const statusLabel =
                  rs === "ACCEPTED"
                    ? "APPROVED"
                    : rs === "REJECTED"
                      ? "REJECTED"
                      : "PENDING";

                return (
                  <article
                    key={id}
                    style={{
                      background: t.cardSurface,
                      border: `1px solid ${borderCol}`,
                      borderRadius: 14,
                      overflow: "hidden",
                      opacity: rs === "REJECTED" ? 0.78 : 1,
                      display: "flex",
                      flexDirection: "column",
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: isWide ? 170 : 185,
                        flexShrink: 0,
                        background: "#05060b",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        position: "relative",
                        overflow: "hidden",
                        borderBottom: `1px solid ${t.border}`,
                      }}
                    >
                      {src ? (
                        <>
                          <img
                            src={src}
                            alt="Violation evidence"
                            onClick={() => setPreviewSrc(src)}
                            style={{
                              position: "absolute",
                              inset: 0,
                              width: "100%",
                              height: "100%",
                              maxWidth: "100%",
                              maxHeight: "100%",
                              objectFit: "contain",
                              display: "block",
                              cursor: "zoom-in",
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => setPreviewSrc(src)}
                            style={{
                              position: "absolute",
                              bottom: 8,
                              right: 8,
                              zIndex: 2,
                              padding: "4px 8px",
                              borderRadius: 7,
                              border: "1px solid rgba(255,255,255,0.22)",
                              background: "rgba(5,6,11,0.78)",
                              color: "#fff",
                              fontSize: 10.5,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Expand
                          </button>
                        </>
                      ) : (
                        <div
                          style={{
                            color: t.textMuted,
                            fontSize: 12,
                            textAlign: "center",
                            padding: 12,
                          }}
                        >
                          {loadingImages[id] ? (
                            "Loading evidence..."
                          ) : available ? (
                            <div
                              style={{
                                display: "grid",
                                gap: 8,
                                justifyItems: "center",
                              }}
                            >
                              <span>Evidence unavailable</span>
                              {retryImage ? (
                                <button
                                  type="button"
                                  onClick={() => retryImage(v)}
                                  style={{
                                    padding: "4px 10px",
                                    borderRadius: 7,
                                    border: `1px solid ${t.borderStrong}`,
                                    background: t.surfaceGlass,
                                    color: t.textPrimary,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  Retry
                                </button>
                              ) : null}
                            </div>
                          ) : (
                            "No evidence captured"
                          )}
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        padding: 13,
                        position: "relative",
                        zIndex: 1,
                        background: t.cardSurface,
                        display: "flex",
                        flexDirection: "column",
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 8,
                          alignItems: "flex-start",
                        }}
                      >
                        <b
                          style={{
                            color: t.warning,
                            fontSize: 13,
                            minWidth: 0,
                            wordBreak: "break-word",
                          }}
                        >
                          {title(
                            pick(
                              v.issue,
                              v.detail,
                              v.detectiontype,
                              v.detection_type,
                            ),
                          )}
                        </b>
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: 999,
                            fontSize: 10,
                            fontWeight: 800,
                            flexShrink: 0,
                            background:
                              rs === "ACCEPTED"
                                ? t.successBg
                                : rs === "REJECTED"
                                  ? t.dangerBg
                                  : t.warningBg,
                            color:
                              rs === "ACCEPTED"
                                ? t.success
                                : rs === "REJECTED"
                                  ? t.danger
                                  : t.warning,
                          }}
                        >
                          {statusLabel}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: 10.5,
                          color: t.textMuted,
                          marginTop: 3,
                        }}
                      >
                        {pick(v.createdat, v.created_at, v.timestamp)
                          ? new Date(
                              pick(v.createdat, v.created_at, v.timestamp),
                            ).toLocaleString()
                          : ""}
                        {Number.isFinite(Number(v.confidence))
                          ? ` • Confidence ${Number(v.confidence || 0).toFixed(2)}`
                          : ""}
                      </div>

                      <p
                        style={{
                          color: t.textSecondary,
                          fontSize: 12,
                          margin: "8px 0 10px",
                          lineHeight: 1.45,
                        }}
                      >
                        {pick(v.message, v.detail, "Violation detected")}
                      </p>

                      {pick(v.reviewreason, v.review_reason) ? (
                        <div
                          style={{
                            fontSize: 11,
                            color: t.textMuted,
                            marginBottom: 10,
                            padding: "6px 9px",
                            borderRadius: 8,
                            background: t.surfaceGlass,
                            border: `1px solid ${t.border}`,
                          }}
                        >
                          Reason: {pick(v.reviewreason, v.review_reason)}
                        </div>
                      ) : null}

                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          disabled={!!busy || rs === "ACCEPTED"}
                          onClick={() => review(v, "ACCEPTED")}
                          style={{
                            flex: 1,
                            padding: "8px 10px",
                            borderRadius: 9,
                            border: "none",
                            background:
                              !!busy || rs === "ACCEPTED"
                                ? t.borderStrong
                                : t.successGradient,
                            color: "#fff",
                            fontWeight: 700,
                            fontSize: 12,
                            cursor:
                              !!busy || rs === "ACCEPTED"
                                ? "not-allowed"
                                : "pointer",
                            opacity: rs === "ACCEPTED" ? 0.65 : 1,
                          }}
                        >
                          {rs === "ACCEPTED" ? "Approved" : "Approve"}
                        </button>
                        <button
                          type="button"
                          disabled={!!busy || rs === "REJECTED"}
                          onClick={() => review(v, "REJECTED")}
                          style={{
                            flex: 1,
                            padding: "8px 10px",
                            borderRadius: 9,
                            border: "none",
                            background:
                              !!busy || rs === "REJECTED"
                                ? t.borderStrong
                                : t.dangerGradient,
                            color: "#fff",
                            fontWeight: 700,
                            fontSize: 12,
                            cursor:
                              !!busy || rs === "REJECTED"
                                ? "not-allowed"
                                : "pointer",
                            opacity: rs === "REJECTED" ? 0.65 : 1,
                          }}
                        >
                          {rs === "REJECTED" ? "Rejected" : "Reject"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : warnings.length === 0 ? (
          <div
            style={{
              padding: "32px 16px",
              borderRadius: 14,
              border: `1px dashed ${t.borderStrong}`,
              color: t.textMuted,
              fontSize: 13,
              textAlign: "center",
            }}
          >
            No warnings recorded yet.
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {warnings.map((w, i) => (
              <div
                key={w.warningid || w.warning_id || i}
                style={{
                  background: t.cardSurface,
                  border: `1px solid ${t.warning}44`,
                  borderLeft: `4px solid ${t.warning}`,
                  padding: "11px 13px",
                  borderRadius: 11,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <b style={{ color: t.warning, fontSize: 13 }}>
                    {title(
                      pick(w.issue, w.detail, w.detectiontype, w.detection_type),
                    )}
                  </b>
                  <span
                    style={{ fontSize: 10.5, color: t.textMuted, flexShrink: 0 }}
                  >
                    {pick(w.createdat, w.created_at, w.timestamp)
                      ? new Date(
                          pick(w.createdat, w.created_at, w.timestamp),
                        ).toLocaleTimeString()
                      : ""}
                  </span>
                </div>
                <div
                  style={{
                    color: t.textSecondary,
                    fontSize: 12,
                    marginTop: 4,
                    lineHeight: 1.45,
                  }}
                >
                  {pick(w.message, w.detail, "Warning detected")}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FULL-SIZE EVIDENCE PREVIEW MODAL */}
      {previewSrc ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10001,
            background: t.overlay,
            backdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPreviewSrc("");
          }}
        >
          <div
            style={{
              maxWidth: 900,
              width: "100%",
              background: t.surfaceElevated,
              border: `1px solid ${t.borderStrong}`,
              borderRadius: 16,
              padding: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <b
                style={{
                  fontSize: 15,
                  fontFamily: "'Space Grotesk', sans-serif",
                }}
              >
                Violation Evidence
              </b>
              <button
                type="button"
                onClick={() => setPreviewSrc("")}
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  border: `1px solid ${t.borderStrong}`,
                  background: t.surfaceGlass,
                  color: t.textPrimary,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
            <img
              src={previewSrc}
              alt="Violation evidence full view"
              style={{
                width: "100%",
                maxHeight: "74vh",
                objectFit: "contain",
                background: "#000",
                borderRadius: 10,
              }}
            />
          </div>
        </div>
      ) : null}

      {/* REJECT EVIDENCE MODAL */}
      {rejectModalViolation && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10002,
            background: t.overlay,
            backdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy)
              setRejectModalViolation(null);
          }}
        >
          <div
            style={{
              width: "min(440px, 100%)",
              background: t.surfaceElevated,
              border: `1px solid ${t.borderStrong}`,
              borderRadius: 18,
              padding: 24,
              boxShadow: "0 28px 70px rgba(0,0,0,0.5)",
            }}
          >
            <h3
              style={{
                margin: "0 0 8px",
                fontSize: 18,
                fontFamily: "'Space Grotesk', sans-serif",
              }}
            >
              Reject Violation Evidence
            </h3>
            <p style={{ margin: "0 0 14px", fontSize: 12.5, color: t.textMuted }}>
              Provide a short reason for dismissing this violation.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. False positive"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: 11,
                borderRadius: 10,
                border: `1px solid ${t.border}`,
                background: t.inputBg,
                color: t.textPrimary,
                fontSize: 13,
                outline: "none",
                fontFamily: "'Inter', sans-serif",
              }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                disabled={!!busy}
                onClick={() => setRejectModalViolation(null)}
                style={{
                  padding: "9px 16px",
                  borderRadius: 10,
                  border: `1px solid ${t.borderStrong}`,
                  background: t.surfaceGlass,
                  color: t.textSecondary,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!!busy || !rejectReason.trim()}
                onClick={() =>
                  review(rejectModalViolation, "REJECTED", rejectReason)
                }
                style={{
                  padding: "9px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: t.dangerGradient,
                  color: "#fff",
                  fontWeight: 700,
                  cursor:
                    !!busy || !rejectReason.trim() ? "not-allowed" : "pointer",
                  boxShadow: t.glowDanger,
                }}
              >
                Reject Evidence
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InterviewLiveMonitor({
  assignmentId,
  theme,
  compactMode = false,
  monitor: externalMonitor = null,
  hideInlineAlerts = false,
  onOpenAlerts,
}) {
  const t = useSyncedTheme(theme);
  const internalMonitor = useInterviewMonitor(
    externalMonitor ? null : assignmentId,
  );
  const mon = externalMonitor || internalMonitor;

  const {
    socket,
    headers,
    data,
    setData,
    error,
    setError,
    busy,
    images,
    loadingImages,
    assessment,
    exam,
    assignment,
    interview,
    candidate,
    violations,
    warnings,
    examId,
    assessmentId,
    candidateId,
    candidateName,
    interviewerId,
    vcount,
    wcount,
    threshold,
    pending,
    review,
    decide,
    rejectModalViolation,
    setRejectModalViolation,
    rejectReason,
    setRejectReason,
  } = mon;

  const [clock, setClock] = useState(() => Date.now());
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);
  const [addMinutesInput, setAddMinutesInput] = useState("");
  const [reduceMinutesInput, setReduceMinutesInput] = useState("");
  const [timeBusy, setTimeBusy] = useState(false);
  const [timeMessage, setTimeMessage] = useState("");
  const [confirmTerminateOpen, setConfirmTerminateOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const timeMenuRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!timeMenuOpen) return undefined;
    const onOutside = (event) => {
      if (!timeMenuRef.current?.contains(event.target)) setTimeMenuOpen(false);
    };
    const onEscape = (event) => {
      if (event.key === "Escape") setTimeMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [timeMenuOpen]);

  useEffect(() => {
    if (!socket || !examId || !candidateId) return undefined;
    const roomPayload = {
      examid: examId,
      assessmentid: assessmentId,
      candidateid: candidateId,
      conversationtype: "PRIVATE",
    };
    const joinRoom = () => {
      if (socket.connected) socket.emit("chat_join", roomPayload);
    };
    const onIncoming = (msg) => {
      const msgExamId = msg?.examid || msg?.exam_id;
      const msgCandId = msg?.candidateid || msg?.candidate_id;
      const role = String(
        msg?.senderrole || msg?.sender_role || "",
      ).toLowerCase();
      if (String(msgExamId) !== String(examId)) return;
      if (msgCandId && String(msgCandId) !== String(candidateId)) return;
      if (role !== "candidate" && role !== "temporarycandidate") return;
      if (!chatOpen) {
        setUnreadChatCount((c) => c + 1);
      }
    };
    joinRoom();
    socket.on("connect", joinRoom);
    socket.on("chat_message_created", onIncoming);
    return () => {
      socket.off("connect", joinRoom);
      socket.off("chat_message_created", onIncoming);
    };
  }, [socket, examId, assessmentId, candidateId, chatOpen]);

  useEffect(() => {
    if (chatOpen) setUnreadChatCount(0);
  }, [chatOpen]);

  const examStatus = String(
    pick(
      exam.status,
      exam.examstatus,
      exam.exam_status,
      assignment.interview_status,
      "SCHEDULED",
    ),
  ).toUpperCase();
  const isRunning = examStatus === "RUNNING" || examStatus === "STARTED";
  const isPaused = examStatus === "PAUSED";
  const isCompleted = examStatus === "COMPLETED" || examStatus === "TERMINATED";

  const baseDurationMinutes = Number(
    pick(
      exam.durationminutes,
      exam.duration_minutes,
      interview.duration_minutes,
      60,
    ) || 60,
  );
  const extensionMinutes = Number(
    pick(
      exam.timeextensionminutes,
      exam.time_extension_minutes,
      assignment.time_extension_minutes,
      0,
    ) || 0,
  );
  const deadlineMs = parseServerDateMs(
    pick(
      exam.sessiondeadlineat,
      exam.session_deadline_at,
      assignment.session_deadline_at,
    ),
  );
  const startedMs = parseServerDateMs(
    pick(exam.startedat, exam.started_at, assignment.started_at),
  );
  const fallbackDeadlineMs =
    startedMs > 0
      ? startedMs + Math.max(0, baseDurationMinutes + extensionMinutes) * 60000
      : 0;
  const effectiveDeadlineMs = deadlineMs > 0 ? deadlineMs : fallbackDeadlineMs;

  const pausedRemainingRaw = pick(
    exam.pausedremainingseconds,
    exam.paused_remaining_seconds,
    assignment.paused_remaining_seconds,
  );
  const hasPausedRemaining =
    pausedRemainingRaw !== undefined &&
    pausedRemainingRaw !== null &&
    pausedRemainingRaw !== "" &&
    Number.isFinite(Number(pausedRemainingRaw));

  const sessionRemainingMs = isCompleted
    ? 0
    : isPaused && hasPausedRemaining
      ? Math.max(0, Number(pausedRemainingRaw) * 1000)
      : isRunning && effectiveDeadlineMs > 0
        ? Math.max(0, effectiveDeadlineMs - clock)
        : Math.max(0, (baseDurationMinutes + extensionMinutes) * 60000);

  const sessionTimerText = formatCountdown(sessionRemainingMs);
  const isLowTime =
    isRunning && sessionRemainingMs > 0 && sessionRemainingMs <= 300000;

  const flashTimeMessage = (msg) => {
    setTimeMessage(msg);
    window.setTimeout(() => setTimeMessage(""), 4000);
  };

  const adjustTime = async (direction, rawMinutes) => {
    if (!isRunning) {
      flashTimeMessage(
        "Time can only be adjusted while the interview is running.",
      );
      return;
    }
    const value = Number(rawMinutes);
    if (!Number.isInteger(value) || value < 1) {
      flashTimeMessage("Enter a positive whole number of minutes.");
      return;
    }
    if (direction === "reduce" && value * 60000 >= sessionRemainingMs) {
      flashTimeMessage("Cannot reduce more time than currently remaining.");
      return;
    }
    setTimeBusy(true);
    setError("");
    try {
      const endpoint =
        direction === "add"
          ? `${API}/api/exams/${examId}/extend-time`
          : `${API}/api/exams/${examId}/reduce-time`;
      const response = await axios.patch(
        endpoint,
        { minutes: value },
        { headers },
      );
      const updatedExam = response.data?.exam || response.data;
      if (updatedExam) {
        setData((previous) =>
          previous
            ? { ...previous, exam: { ...(previous.exam || {}), ...updatedExam } }
            : previous,
        );
      }
      flashTimeMessage(
        direction === "add"
          ? `Added ${value} minute${value === 1 ? "" : "s"} to the interview.`
          : `Reduced ${value} minute${value === 1 ? "" : "s"} from the interview.`,
      );
      setAddMinutesInput("");
      setReduceMinutesInput("");
      setTimeMenuOpen(false);
    } catch (e) {
      flashTimeMessage(
        e.response?.data?.detail ||
          e.message ||
          "Unable to adjust interview time.",
      );
    } finally {
      setTimeBusy(false);
    }
  };

  const chatReady = Boolean(
    data?.exam && data?.assessment && examId && candidateId,
  );
  const nativeLive =
    String(
      interview?.interview_mode || exam?.interview_mode || "",
    ).toUpperCase() === "NATIVE_LIVE";
  const rtc = useExaminerWebRTC(socket, examId, interviewerId);
  const live = {
    stream: candidateId ? rtc.streams[String(candidateId)] : null,
    status: candidateId
      ? rtc.states[String(candidateId)] || "waiting"
      : "waiting",
  };

  const showNativeCall = nativeLive && (isRunning || isPaused);

  useEffect(() => {
    if (!socket?.connected || !candidateId || !assessmentId || showNativeCall) {
      return undefined;
    }
    const requestIfNeeded = () => {
      const currentStatus = String(
        rtc.states[String(candidateId)] || "waiting",
      ).toLowerCase();
      const hasStream = Boolean(rtc.streams[String(candidateId)]);
      if (!hasStream && currentStatus !== "connecting") {
        rtc.requestStream(candidateId, assessmentId, true);
      }
    };
    requestIfNeeded();
    const timer = setInterval(requestIfNeeded, 4000);
    return () => clearInterval(timer);
  }, [
    socket?.connected,
    candidateId,
    assessmentId,
    examId,
    interviewerId,
    showNativeCall,
    live.stream,
    live.status,
  ]);

  const handleTerminateConfirm = async () => {
    await decide("TERMINATE");
    setConfirmTerminateOpen(false);
  };

  return (
    <div style={{ color: t.textPrimary, display: "grid", gap: 16 }}>
      {pending && (
        <div
          style={{
            position: "sticky",
            top: 8,
            zIndex: 50,
            padding: 18,
            borderRadius: 16,
            border: `1px solid ${t.danger}88`,
            background: t.dangerBg,
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
            boxShadow: t.glowDanger,
          }}
        >
          <div
            style={{
              fontSize: 15.5,
              fontWeight: 800,
              color: t.danger,
              fontFamily: "'Space Grotesk', sans-serif",
            }}
          >
            VIOLATION THRESHOLD REACHED — INTERVIEWER DECISION REQUIRED
          </div>
          <p
            style={{
              margin: "6px 0 14px",
              fontSize: 13,
              color: t.textSecondary,
            }}
          >
            {vcount} of {threshold || "—"} active violations. Candidate
            monitoring remains active.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => decide("CONTINUE")}
              disabled={!!busy}
              style={{
                padding: "9px 18px",
                borderRadius: 10,
                border: "none",
                background: t.successGradient,
                color: "#fff",
                fontWeight: 700,
                fontSize: 12.5,
                cursor: busy ? "wait" : "pointer",
                boxShadow: t.glowSuccess,
              }}
            >
              Continue Interview
            </button>
            <button
              type="button"
              onClick={() => setConfirmTerminateOpen(true)}
              disabled={!!busy}
              style={{
                padding: "9px 18px",
                borderRadius: 10,
                border: "none",
                background: t.dangerGradient,
                color: "#fff",
                fontWeight: 700,
                fontSize: 12.5,
                cursor: busy ? "wait" : "pointer",
                boxShadow: t.glowDanger,
              }}
            >
              Terminate Interview
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          style={{
            background: t.dangerBg,
            border: `1px solid ${t.danger}66`,
            padding: "12px 14px",
            borderRadius: 12,
            color: t.danger,
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: compactMode
            ? "minmax(0, 1fr)"
            : "minmax(0, 1fr) 310px",
          gap: 16,
          alignItems: "stretch",
        }}
      >
        {/* LIVE CAMERA / NATIVE CALL */}
        <section
          style={{
            background: t.cardSurface,
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            border: `1px solid ${t.border}`,
            borderRadius: 18,
            padding: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              gap: 10,
            }}
          >
            <div>
              <h3
                style={{
                  margin: 0,
                  fontSize: 16,
                  fontFamily: "'Space Grotesk', sans-serif",
                  color: t.textPrimary,
                }}
              >
                {nativeLive
                  ? showNativeCall
                    ? "Native Live Interview"
                    : "Candidate Waiting Room Preview"
                  : "Live Candidate Camera"}
              </h3>
              <div style={{ color: t.textMuted, fontSize: 12, marginTop: 3 }}>
                {candidate.email || candidate.user_email || candidateId}
              </div>
            </div>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 999,
                background: live.stream ? t.successBg : t.surfaceGlass,
                border: `1px solid ${live.stream ? `${t.success}55` : t.border}`,
                color: live.stream ? t.success : t.textMuted,
                fontSize: 11,
                fontWeight: 700,
                textTransform: "uppercase",
              }}
            >
              {!showNativeCall && live.stream ? "In Waiting Room" : live.status}
            </span>
          </div>
          {showNativeCall ? (
            <div style={{ height: 560 }}>
              <NativeInterviewCall
                assignmentId={assignmentId}
                role="interviewer"
                paused={isPaused}
              />
            </div>
          ) : (
            <LiveVideo
              stream={live.stream}
              status={live.status}
              t={t}
              waitingForStart={nativeLive && !isCompleted}
            />
          )}
        </section>

        {/* COMPACT RIGHT PANEL: TIMER + STATS + BOTTOM COLLAPSIBLE CHAT (ExaminerDashboard style) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            minHeight: 0,
            background: t.panelBg,
            border: `1px solid ${t.border}`,
            borderRadius: 18,
            overflow: "hidden",
          }}
        >
          {chatOpen ? (
            <>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                style={{
                  height: 48,
                  minHeight: 48,
                  width: "100%",
                  padding: "0 16px",
                  border: "none",
                  borderBottom: `1px solid ${t.border}`,
                  background: t.surfaceGlass,
                  color: t.textSecondary,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                  flexShrink: 0,
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: 0.6,
                  }}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                  </svg>
                  Session Controls
                </span>
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              <div
                style={{
                  flex: 1,
                  minHeight: 460,
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                }}
              >
                {chatReady ? (
                  <ChatWindow
                    examId={examId}
                    assessmentId={assessmentId}
                    candidateId={candidateId}
                    selectedUserName={candidateName}
                    title={`Chat with ${candidateName || "candidate"}`}
                    conversationType="PRIVATE"
                    allowConversationSwitch={false}
                    embedded={true}
                    theme={t}
                  />
                ) : (
                  <div
                    style={{
                      margin: "auto",
                      padding: 20,
                      color: t.textMuted,
                      fontSize: 12.5,
                      textAlign: "center",
                      lineHeight: 1.5,
                    }}
                  >
                    <b
                      style={{
                        display: "block",
                        color: t.textPrimary,
                        marginBottom: 6,
                      }}
                    >
                      Private Interview Chat
                    </b>
                    Chat connects automatically once the candidate enters the
                    interview room.
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  padding: 14,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  flex: 1,
                }}
              >
                {/* Compact Session Timer */}
                <div
                  ref={timeMenuRef}
                  style={{
                    position: "relative",
                    background: t.cardSurface,
                    border: `1px solid ${isLowTime || isPaused ? `${t.warning}66` : t.border}`,
                    borderRadius: 14,
                    padding: "12px 14px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 800,
                        letterSpacing: 0.7,
                        textTransform: "uppercase",
                        color: t.textMuted,
                      }}
                    >
                      Session Timer
                    </span>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 999,
                        fontSize: 9,
                        fontWeight: 900,
                        background: isRunning
                          ? t.successBg
                          : isPaused
                            ? t.warningBg
                            : t.surfaceGlass,
                        color: isRunning
                          ? t.success
                          : isPaused
                            ? t.warning
                            : t.textMuted,
                      }}
                    >
                      {isRunning ? "RUNNING" : isPaused ? "PAUSED" : examStatus}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 22,
                        fontWeight: 900,
                        fontFamily: "'JetBrains Mono', monospace",
                        letterSpacing: 0.4,
                        color: isLowTime || isPaused ? t.warning : t.textPrimary,
                      }}
                    >
                      {sessionTimerText}
                    </div>

                    <button
                      type="button"
                      disabled={!isRunning}
                      onClick={() => setTimeMenuOpen((open) => !open)}
                      title="Adjust interview time"
                      style={{
                        height: 32,
                        padding: "0 10px",
                        borderRadius: 8,
                        border: `1px solid ${timeMenuOpen ? t.borderAccent : t.border}`,
                        background: isRunning ? t.accentSoft : t.surfaceGlass,
                        color: isRunning ? t.accent : t.textMuted,
                        fontWeight: 800,
                        fontSize: 11.5,
                        cursor: isRunning ? "pointer" : "not-allowed",
                        opacity: isRunning ? 1 : 0.5,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        flexShrink: 0,
                      }}
                    >
                      <span>Adjust</span>
                      <span>±</span>
                    </button>
                  </div>

                  <div style={{ fontSize: 11, color: t.textMuted }}>
                    Duration: {baseDurationMinutes} min
                    {extensionMinutes !== 0
                      ? ` (${extensionMinutes > 0 ? "+" : ""}${extensionMinutes} min)`
                      : ""}
                  </div>

                  {timeMessage && (
                    <div
                      style={{
                        fontSize: 11,
                        color: t.success,
                        fontWeight: 700,
                      }}
                    >
                      {timeMessage}
                    </div>
                  )}

                  {timeMenuOpen && (
                    <div
                      style={{
                        position: "absolute",
                        top: "calc(100% + 8px)",
                        right: 0,
                        zIndex: 120,
                        width: 268,
                        padding: 12,
                        borderRadius: 14,
                        background: t.surfaceSolid,
                        border: `1px solid ${t.borderStrong}`,
                        boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
                      }}
                    >
                      <div
                        style={{
                          color: t.textPrimary,
                          fontSize: 12.5,
                          fontWeight: 800,
                          marginBottom: 8,
                        }}
                      >
                        Adjust interview session time
                      </div>

                      <div
                        style={{
                          color: t.textMuted,
                          fontSize: 9.5,
                          fontWeight: 800,
                          letterSpacing: 0.6,
                          textTransform: "uppercase",
                          marginBottom: 6,
                        }}
                      >
                        Add time
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(3,1fr)",
                          gap: 6,
                        }}
                      >
                        {[5, 10, 15].map((m) => (
                          <button
                            key={`add-${m}`}
                            type="button"
                            disabled={timeBusy}
                            onClick={() => void adjustTime("add", m)}
                            style={{
                              height: 32,
                              borderRadius: 8,
                              border: `1px solid ${t.border}`,
                              background: t.surfaceGlass,
                              color: t.accent,
                              cursor: timeBusy ? "wait" : "pointer",
                              fontWeight: 800,
                            }}
                          >
                            +{m}m
                          </button>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={addMinutesInput}
                          disabled={timeBusy}
                          onChange={(e) => setAddMinutesInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter")
                              void adjustTime("add", addMinutesInput);
                          }}
                          placeholder="Custom min"
                          style={{
                            width: 0,
                            flex: 1,
                            height: 32,
                            padding: "0 9px",
                            borderRadius: 8,
                            border: `1px solid ${t.border}`,
                            background: t.inputBg,
                            color: t.textPrimary,
                            outline: "none",
                          }}
                        />
                        <button
                          type="button"
                          disabled={timeBusy || !addMinutesInput}
                          onClick={() =>
                            void adjustTime("add", addMinutesInput)
                          }
                          style={{
                            border: 0,
                            borderRadius: 8,
                            padding: "0 11px",
                            background: t.accentGradient,
                            color: "#fff",
                            fontWeight: 800,
                            cursor:
                              timeBusy || !addMinutesInput
                                ? "not-allowed"
                                : "pointer",
                            opacity: timeBusy || !addMinutesInput ? 0.55 : 1,
                          }}
                        >
                          Add
                        </button>
                      </div>

                      <div
                        style={{
                          height: 1,
                          background: t.border,
                          margin: "10px 0",
                        }}
                      />

                      <div
                        style={{
                          color: t.textMuted,
                          fontSize: 9.5,
                          fontWeight: 800,
                          letterSpacing: 0.6,
                          textTransform: "uppercase",
                          marginBottom: 6,
                        }}
                      >
                        Reduce time
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(3,1fr)",
                          gap: 6,
                        }}
                      >
                        {[1, 5, 10].map((m) => {
                          const tooLarge = m * 60000 >= sessionRemainingMs;
                          return (
                            <button
                              key={`reduce-${m}`}
                              type="button"
                              disabled={timeBusy || tooLarge}
                              onClick={() => void adjustTime("reduce", m)}
                              style={{
                                height: 32,
                                borderRadius: 8,
                                border: `1px solid ${t.danger}55`,
                                background: t.dangerBg,
                                color: t.danger,
                                cursor:
                                  timeBusy || tooLarge
                                    ? "not-allowed"
                                    : "pointer",
                                opacity: tooLarge ? 0.45 : 1,
                                fontWeight: 800,
                              }}
                            >
                              -{m}m
                            </button>
                          );
                        })}
                      </div>
                      <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={reduceMinutesInput}
                          disabled={timeBusy}
                          onChange={(e) =>
                            setReduceMinutesInput(e.target.value)
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter")
                              void adjustTime("reduce", reduceMinutesInput);
                          }}
                          placeholder="Custom min"
                          style={{
                            width: 0,
                            flex: 1,
                            height: 32,
                            padding: "0 9px",
                            borderRadius: 8,
                            border: `1px solid ${t.danger}55`,
                            background: t.inputBg,
                            color: t.textPrimary,
                            outline: "none",
                          }}
                        />
                        <button
                          type="button"
                          disabled={timeBusy || !reduceMinutesInput}
                          onClick={() =>
                            void adjustTime("reduce", reduceMinutesInput)
                          }
                          style={{
                            border: 0,
                            borderRadius: 8,
                            padding: "0 11px",
                            background: t.dangerGradient,
                            color: "#fff",
                            fontWeight: 800,
                            cursor:
                              timeBusy || !reduceMinutesInput
                                ? "not-allowed"
                                : "pointer",
                            opacity:
                              timeBusy || !reduceMinutesInput ? 0.55 : 1,
                          }}
                        >
                          Reduce
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Compact 3-column Stats (click to open Violation & Warning split panel) */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 8,
                  }}
                >
                  {[
                    ["Warnings", wcount, t.warning, "warnings"],
                    ["Violations", `${vcount}/${threshold || "—"}`, t.danger, "violations"],
                    ["Evidence", violations.length, t.accent, "violations"],
                  ].map(([label, val, color, targetTab]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => onOpenAlerts?.(targetTab)}
                      style={{
                        padding: "10px 6px",
                        borderRadius: 11,
                        background: t.cardSurface,
                        border: `1px solid ${t.border}`,
                        textAlign: "center",
                        cursor: onOpenAlerts ? "pointer" : "default",
                        fontFamily: "inherit",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 8.5,
                          color: t.textMuted,
                          fontWeight: 800,
                          letterSpacing: 0.4,
                          textTransform: "uppercase",
                        }}
                      >
                        {label}
                      </div>
                      <div
                        style={{
                          marginTop: 4,
                          fontSize: 18,
                          fontWeight: 800,
                          color,
                          fontFamily: "'Space Grotesk', sans-serif",
                        }}
                      >
                        {val}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Compact Recent Alerts Preview */}
                <div
                  style={{
                    flex: 1,
                    minHeight: 120,
                    padding: 12,
                    borderRadius: 13,
                    background: t.surfaceGlass,
                    border: `1px solid ${t.border}`,
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    overflowY: "auto",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: 0.6,
                        textTransform: "uppercase",
                        color: t.textMuted,
                      }}
                    >
                      Recent Activity
                    </span>
                    {onOpenAlerts ? (
                      <button
                        type="button"
                        onClick={() => onOpenAlerts("violations")}
                        style={{
                          border: "none",
                          background: "transparent",
                          color: t.accent,
                          fontSize: 10.5,
                          fontWeight: 700,
                          cursor: "pointer",
                          padding: 0,
                        }}
                      >
                        Review all →
                      </button>
                    ) : null}
                  </div>
                  {violations.length === 0 && warnings.length === 0 ? (
                    <div
                      style={{
                        margin: "auto",
                        fontSize: 12,
                        color: t.textMuted,
                        textAlign: "center",
                      }}
                    >
                      No warnings or violations recorded yet.
                    </div>
                  ) : (
                    [
                      ...violations
                        .slice(0, 3)
                        .map((v) => ({ kind: "violation", item: v })),
                      ...warnings
                        .slice(0, 3)
                        .map((w) => ({ kind: "warning", item: w })),
                    ]
                      .slice(0, 5)
                      .map(({ kind, item }, idx) => (
                        <div
                          key={`act-${kind}-${idx}`}
                          onClick={() =>
                            onOpenAlerts?.(
                              kind === "violation" ? "violations" : "warnings",
                            )
                          }
                          style={{
                            padding: "7px 9px",
                            borderRadius: 9,
                            background: t.cardSurface,
                            borderLeft: `3px solid ${kind === "violation" ? t.danger : t.warning}`,
                            fontSize: 11.5,
                            cursor: onOpenAlerts ? "pointer" : "default",
                          }}
                        >
                          <div
                            style={{
                              fontWeight: 700,
                              color:
                                kind === "violation" ? t.danger : t.warning,
                            }}
                          >
                            {title(
                              pick(
                                item.issue,
                                item.detail,
                                item.detectiontype,
                                item.detection_type,
                              ),
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: 10.5,
                              color: t.textMuted,
                              marginTop: 2,
                            }}
                          >
                            {pick(
                              item.message,
                              item.detail,
                              kind === "violation"
                                ? "Violation detected"
                                : "Warning detected",
                            )}
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>

              {/* COLLAPSIBLE CHAT BAR AT RIGHT BOTTOM (ExaminerDashboard.jsx style) */}
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                style={{
                  minHeight: 48,
                  width: "100%",
                  padding: "0 18px",
                  border: "none",
                  borderTop: `1px solid ${t.border}`,
                  background: t.surfaceGlass,
                  color: t.textSecondary,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: "pointer",
                  flexShrink: 0,
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 11,
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: 0.6,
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
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                  Chat
                  {unreadChatCount > 0 ? (
                    <span
                      style={{
                        minWidth: 20,
                        height: 20,
                        padding: "0 6px",
                        borderRadius: 999,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: t.danger,
                        color: "#ffffff",
                        fontSize: 10,
                        fontWeight: 900,
                        lineHeight: 1,
                      }}
                    >
                      {unreadChatCount > 99 ? "99+" : unreadChatCount}
                    </span>
                  ) : null}
                </span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="18 15 12 9 6 15" />
                </svg>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline sections kept as fallback only when standalone without split panel */}
      {!hideInlineAlerts && (
        <>
          <section
            style={{
              background: t.cardSurface,
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              border: `1px solid ${t.border}`,
              borderRadius: 18,
              padding: 18,
            }}
          >
            <h3
              style={{
                margin: "0 0 4px",
                fontSize: 17,
                fontFamily: "'Space Grotesk', sans-serif",
                color: t.textPrimary,
              }}
            >
              Violation Evidence Review
            </h3>
            <p
              style={{
                color: t.textMuted,
                margin: "0 0 14px",
                fontSize: 12.5,
              }}
            >
              Review the captured frame before approving or rejecting each
              violation.
            </p>
            {violations.length === 0 ? (
              <div
                style={{
                  padding: "28px 16px",
                  borderRadius: 13,
                  border: `1px dashed ${t.borderStrong}`,
                  color: t.textMuted,
                  fontSize: 13,
                  textAlign: "center",
                }}
              >
                No violations recorded yet.
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                  gap: 14,
                }}
              >
                {violations.map((v, i) => {
                  const id = v.violationid || v.violation_id || i;
                  const rs = String(
                    pick(v.reviewstatus, v.review_status, "PENDING"),
                  ).toUpperCase();
                  const src = images[id];
                  return (
                    <article
                      key={id}
                      style={{
                        background: t.surfaceGlass,
                        border: `1px solid ${t.border}`,
                        borderRadius: 14,
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          width: "100%",
                          height: 200,
                          flexShrink: 0,
                          background: "#05060b",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          position: "relative",
                          overflow: "hidden",
                        }}
                      >
                        {src ? (
                          <img
                            src={src}
                            alt="Violation evidence"
                            style={{
                              position: "absolute",
                              inset: 0,
                              width: "100%",
                              height: "100%",
                              maxWidth: "100%",
                              maxHeight: "100%",
                              objectFit: "contain",
                              display: "block",
                            }}
                          />
                        ) : (
                          <div style={{ color: t.textMuted, fontSize: 12.5 }}>
                            {loadingImages[id]
                              ? "Loading evidence..."
                              : "No evidence captured"}
                          </div>
                        )}
                      </div>
                      <div style={{ padding: 14 }}>
                        <b style={{ color: t.warning, fontSize: 13.5 }}>
                          {title(
                            pick(
                              v.issue,
                              v.detail,
                              v.detectiontype,
                              v.detection_type,
                            ),
                          )}
                        </b>
                        <p
                          style={{
                            color: t.textSecondary,
                            fontSize: 12.5,
                            margin: "8px 0 10px",
                          }}
                        >
                          {pick(v.message, v.detail, "Violation detected")}
                        </p>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            disabled={!!busy || rs === "ACCEPTED"}
                            onClick={() => review(v, "ACCEPTED")}
                            style={{
                              flex: 1,
                              padding: "8px 12px",
                              borderRadius: 9,
                              border: "none",
                              background:
                                !!busy || rs === "ACCEPTED"
                                  ? t.borderStrong
                                  : t.successGradient,
                              color: "#fff",
                              fontWeight: 700,
                              fontSize: 12,
                              cursor:
                                !!busy || rs === "ACCEPTED"
                                  ? "not-allowed"
                                  : "pointer",
                            }}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={!!busy || rs === "REJECTED"}
                            onClick={() => review(v, "REJECTED")}
                            style={{
                              flex: 1,
                              padding: "8px 12px",
                              borderRadius: 9,
                              border: "none",
                              background:
                                !!busy || rs === "REJECTED"
                                  ? t.borderStrong
                                  : t.dangerGradient,
                              color: "#fff",
                              fontWeight: 700,
                              fontSize: 12,
                              cursor:
                                !!busy || rs === "REJECTED"
                                  ? "not-allowed"
                                  : "pointer",
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {rejectModalViolation && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 10000,
                background: t.overlay,
                backdropFilter: "blur(10px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 20,
              }}
              onMouseDown={(e) => {
                if (e.target === e.currentTarget && !busy)
                  setRejectModalViolation(null);
              }}
            >
              <div
                style={{
                  width: "min(440px, 100%)",
                  background: t.surfaceElevated,
                  border: `1px solid ${t.borderStrong}`,
                  borderRadius: 18,
                  padding: 24,
                }}
              >
                <h3 style={{ margin: "0 0 8px", fontSize: 18 }}>
                  Reject Violation Evidence
                </h3>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: 11,
                    borderRadius: 10,
                    border: `1px solid ${t.border}`,
                    background: t.inputBg,
                    color: t.textPrimary,
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                    marginTop: 16,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setRejectModalViolation(null)}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: `1px solid ${t.borderStrong}`,
                      background: t.surfaceGlass,
                      color: t.textSecondary,
                      fontWeight: 700,
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!!busy || !rejectReason.trim()}
                    onClick={() =>
                      review(rejectModalViolation, "REJECTED", rejectReason)
                    }
                    style={{
                      padding: "9px 18px",
                      borderRadius: 10,
                      border: "none",
                      background: t.dangerGradient,
                      color: "#fff",
                      fontWeight: 700,
                    }}
                  >
                    Reject Evidence
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* CONFIRM TERMINATE MODAL */}
      {confirmTerminateOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            background: t.overlay,
            backdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy)
              setConfirmTerminateOpen(false);
          }}
        >
          <div
            style={{
              width: "min(420px, 100%)",
              background: t.surfaceElevated,
              border: `1px solid ${t.borderStrong}`,
              borderRadius: 18,
              padding: 24,
              textAlign: "center",
              boxShadow: "0 28px 70px rgba(0,0,0,0.5)",
            }}
          >
            <h3
              style={{
                margin: "0 0 8px",
                fontSize: 18,
                fontFamily: "'Space Grotesk', sans-serif",
              }}
            >
              Terminate Interview?
            </h3>
            <p
              style={{
                margin: "0 0 20px",
                fontSize: 13,
                color: t.textSecondary,
                lineHeight: 1.55,
              }}
            >
              This will immediately terminate the candidate&apos;s live
              interview session.
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => setConfirmTerminateOpen(false)}
                style={{
                  padding: "9px 18px",
                  borderRadius: 10,
                  border: `1px solid ${t.borderStrong}`,
                  background: t.surfaceGlass,
                  color: t.textSecondary,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={handleTerminateConfirm}
                style={{
                  padding: "9px 18px",
                  borderRadius: 10,
                  border: "none",
                  background: t.dangerGradient,
                  color: "#fff",
                  fontWeight: 700,
                  cursor: busy ? "wait" : "pointer",
                  boxShadow: t.glowDanger,
                }}
              >
                Yes, Terminate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
