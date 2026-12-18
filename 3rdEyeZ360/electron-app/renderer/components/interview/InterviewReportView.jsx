import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";

const API = import.meta.env.VITE_BACKEND_URL || "http://localhost:3000";
const THEME_STORAGE_KEY = "3rdeyez360.theme";

const THEMES = {
  dark: {
    name: "dark",
    canvas: "#07080d",
    canvasTint:
      "radial-gradient(ellipse at top left, #10152a 0%, #07080d 50%), radial-gradient(ellipse at bottom right, #1a0f2e 0%, #07080d 60%)",
    surface: "rgba(22, 26, 40, 0.72)",
    surfaceSolid: "#141826",
    surfaceElevated: "rgba(30, 34, 50, 0.94)",
    surfaceGlass: "rgba(255, 255, 255, 0.05)",
    surfaceGlassHover: "rgba(255, 255, 255, 0.08)",
    cardSurface: "rgba(28, 32, 48, 0.75)",
    border: "rgba(255, 255, 255, 0.09)",
    borderStrong: "rgba(255, 255, 255, 0.16)",
    borderAccent: "rgba(91, 140, 255, 0.45)",
    textPrimary: "#ffffff",
    textSecondary: "#d5daea",
    textMuted: "#98a0ba",
    textFaint: "#6b7286",
    accent: "#5b8cff",
    accent2: "#a065ff",
    accent3: "#ff6ec7",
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
    infoBg: "rgba(109,165,255,0.14)",
    overlay: "rgba(3,5,10,0.80)",
    glowAccent: "0 8px 28px rgba(91,140,255,0.28)",
    glowSuccess: "0 6px 24px rgba(62,207,142,0.28)",
    inputBg: "rgba(255,255,255,0.06)",
  },
  light: {
    name: "light",
    canvas: "#eef1fb",
    canvasTint:
      "radial-gradient(ellipse at top left, #dbe4ff 0%, #eef1fb 45%), radial-gradient(ellipse at bottom right, #ffd9ec 0%, #eef1fb 55%)",
    surface: "rgba(255, 255, 255, 0.85)",
    surfaceSolid: "#ffffff",
    surfaceElevated: "rgba(255, 255, 255, 0.96)",
    surfaceGlass: "rgba(20, 28, 60, 0.035)",
    surfaceGlassHover: "rgba(20, 28, 60, 0.07)",
    cardSurface: "#ffffff",
    border: "rgba(20, 28, 60, 0.10)",
    borderStrong: "rgba(20, 28, 60, 0.18)",
    borderAccent: "rgba(75, 96, 232, 0.45)",
    textPrimary: "#0b1024",
    textSecondary: "#2a3150",
    textMuted: "#5a6280",
    textFaint: "#98a0ba",
    accent: "#4b60e8",
    accent2: "#7c3aed",
    accent3: "#e94aa8",
    accentGradient:
      "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
    accentSoft: "rgba(75,96,232,0.12)",
    success: "#0b8f57",
    successGradient: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    successBg: "rgba(14,165,100,0.15)",
    warning: "#c47908",
    warningGradient: "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
    warningBg: "rgba(217,119,6,0.15)",
    danger: "#c81e1e",
    dangerGradient: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
    dangerBg: "rgba(220,38,38,0.13)",
    info: "#2563eb",
    infoBg: "rgba(37,99,235,0.13)",
    overlay: "rgba(20, 28, 60, 0.45)",
    glowAccent: "0 10px 32px rgba(75,96,232,0.24)",
    glowSuccess: "0 8px 24px rgba(14,165,100,0.26)",
    inputBg: "#ffffff",
  },
};

function useSyncedTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch {}
    return "dark";
  });

  useEffect(() => {
    const handler = (e) => {
      if (
        e.key === THEME_STORAGE_KEY &&
        (e.newValue === "light" || e.newValue === "dark")
      ) {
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
      } catch {}
      return next;
    });
  }, []);

  return { theme, toggleTheme, t: THEMES[theme] || THEMES.dark };
}

function parseServerDateMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const text = String(value).trim();
  if (!text) return 0;
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const ts = new Date(hasTz ? text : `${text}Z`).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function formatDateTime(value, fallback = "Not available") {
  const ts = parseServerDateMs(value);
  if (!ts) return fallback;
  return new Date(ts).toLocaleString();
}

function formatDuration(startValue, endValue) {
  const start = parseServerDateMs(startValue);
  const end = parseServerDateMs(endValue);
  if (!start) return "Not joined";
  if (!end || end < start) return "In progress";
  const totalSec = Math.max(0, Math.floor((end - start) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h) return `${h}h ${m}m ${s}s`;
  if (m) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatStatusLabel(status) {
  const s = String(status || "ASSIGNED").trim().toUpperCase();
  const map = {
    ASSIGNED: "Assigned",
    SCHEDULED: "Scheduled",
    STARTED: "Live",
    RUNNING: "Running",
    ACTIVE: "Active",
    PAUSED: "Paused",
    COMPLETED: "Completed",
    TERMINATED: "Terminated",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    PENDING: "Pending",
  };
  return (
    map[s] ||
    s
      .replaceAll("_", " ")
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

function statusTone(status, t) {
  const s = String(status || "").toUpperCase();
  if (["COMPLETED", "APPROVED", "ACTIVE", "STARTED", "RUNNING"].includes(s)) {
    return { color: t.success, bg: t.successBg };
  }
  if (["TERMINATED", "REJECTED", "DISMISSED"].includes(s)) {
    return { color: t.danger, bg: t.dangerBg };
  }
  if (["PAUSED", "PENDING"].includes(s)) {
    return { color: t.warning, bg: t.warningBg };
  }
  return { color: t.accent, bg: t.accentSoft };
}

function timelineEventMeta(eventName, t) {
  const key = String(eventName || "").toUpperCase();
  switch (key) {
    case "INTERVIEW_STARTED":
      return { label: "Interview Started", color: t.accent, bg: t.accentSoft };
    case "JOINED":
      return { label: "Candidate Joined", color: t.success, bg: t.successBg };
    case "LEFT_DISCONNECTED":
      return { label: "Left / Disconnected", color: t.danger, bg: t.dangerBg };
    case "REENTRY_REQUESTED":
      return { label: "Re-entry Requested", color: t.warning, bg: t.warningBg };
    case "REENTRY_APPROVED":
      return { label: "Re-entry Approved", color: t.success, bg: t.successBg };
    case "REENTRY_REJECTED":
      return { label: "Re-entry Rejected", color: t.danger, bg: t.dangerBg };
    case "REJOINED":
      return { label: "Candidate Rejoined", color: t.info, bg: t.infoBg };
    case "PAUSED":
      return { label: "Interview Paused", color: t.warning, bg: t.warningBg };
    case "RESUMED":
      return { label: "Interview Resumed", color: t.success, bg: t.successBg };
    case "INTERVIEW_COMPLETED":
      return { label: "Interview Completed", color: t.success, bg: t.successBg };
    case "INTERVIEW_TERMINATED":
      return { label: "Interview Terminated", color: t.danger, bg: t.dangerBg };
    default:
      return {
        label: key.replaceAll("_", " ") || "Session Event",
        color: t.textSecondary,
        bg: t.surfaceGlass,
      };
  }
}

function sanitizeFileName(value) {
  return (
    String(value || "interview-report")
      .trim()
      .replace(/[^a-z0-9_-]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "interview-report"
  );
}

function downloadFile(content, mimeType, fileName) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch],
  );
}

const EXPORT_COLUMNS = [
  "Candidate Name",
  "Candidate ID",
  "Candidate Email",
  "Joined At",
  "Left At",
  "Duration",
  "Status",
  "Credibility Score (%)",
  "Re-entry Requests",
  "Re-entry Timeline",
  "Violation Count",
  "Violation Timings",
  "Violation Details",
];

function buildExportRows(reportData) {
  return (Array.isArray(reportData?.candidates) ? reportData.candidates : []).map(
    (c) => ({
      "Candidate Name": c.candidate_name || "",
      "Candidate ID": c.candidate_id || "",
      "Candidate Email": c.candidate_email || "",
      "Joined At": formatDateTime(c.joined_at, "Not joined"),
      "Left At": c.left_at ? formatDateTime(c.left_at) : "In progress",
      Duration: formatDuration(c.joined_at, c.left_at),
      Status: formatStatusLabel(c.status),
      "Credibility Score (%)": c.credibility_score ?? 100,
      "Re-entry Requests": c.reentry_request_count ?? 0,
      "Re-entry Timeline": (c.reentry_history || [])
        .map(
          (r) =>
            `#${r.request_number} [${r.status}] Left: ${formatDateTime(
              r.disconnected_at,
              "—",
            )} | Requested: ${formatDateTime(
              r.requested_at,
              "—",
            )} | Rejoined: ${formatDateTime(r.rejoined_at, "—")}${
              r.reason ? ` | Reason: ${r.reason}` : ""
            }`,
        )
        .join(" ; "),
      "Violation Count": c.violation_count ?? 0,
      "Violation Timings": (c.violations || [])
        .map((v) => formatDateTime(v.timestamp))
        .join(" | "),
      "Violation Details": (c.violations || [])
        .map(
          (v) =>
            `[${v.review_status || "PENDING"}] ${String(
              v.type || v.detail || "Violation",
            ).replaceAll("_", " ")}: ${v.message || v.detail || "Violation recorded"}`,
        )
        .join(" | "),
    }),
  );
}

function exportCsv(reportData) {
  if (!reportData) return;
  const rows = buildExportRows(reportData);
  const csv = [
    EXPORT_COLUMNS.map(csvCell).join(","),
    ...rows.map((row) =>
      EXPORT_COLUMNS.map((col) => csvCell(row[col])).join(","),
    ),
  ].join("\r\n");
  downloadFile(
    `\uFEFF${csv}`,
    "text/csv;charset=utf-8",
    `${sanitizeFileName(reportData?.interview?.name)}-interview-report.csv`,
  );
}

function exportExcel(reportData) {
  if (!reportData) return;
  const rows = buildExportRows(reportData);
  const summary = reportData?.summary || {};
  const ivName = reportData?.interview?.name || "Interview";
  const summaryRows = [
    ["Interview", ivName],
    ["Total Candidates", summary.total_candidates ?? rows.length],
    ["Active Violations", summary.total_violations ?? 0],
    ["Re-entry Requests", summary.total_reentries ?? 0],
    ["Average Credibility", `${summary.average_credibility ?? 100}%`],
    [
      "Interview Window",
      `${formatDateTime(summary.started_at)} to ${formatDateTime(summary.ended_at)}`,
    ],
  ];
  const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><style>body{font-family:Calibri,Arial,sans-serif}table{border-collapse:collapse}th,td{border:1px solid #aab3c2;padding:7px 9px;vertical-align:top;white-space:normal}h2{color:#1f3c88}.summary td:first-child{font-weight:700;background:#eef3f8}.data th{font-weight:700;background:#dce6f1}.number{text-align:right}</style></head><body><h2>${escapeHtml(ivName)} - Interview Report</h2><table class="summary">${summaryRows
    .map(
      ([label, value]) =>
        `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`,
    )
    .join("")}</table><br><table class="data"><thead><tr>${EXPORT_COLUMNS.map(
    (col) => `<th>${escapeHtml(col)}</th>`,
  ).join("")}</tr></thead><tbody>${rows
    .map(
      (row) =>
        `<tr>${EXPORT_COLUMNS.map(
          (col) =>
            `<td${
              ["Credibility Score (%)", "Violation Count", "Re-entry Requests"].includes(
                col,
              )
                ? ' class="number"'
                : ""
            }>${escapeHtml(row[col])}</td>`,
        ).join("")}</tr>`,
    )
    .join("")}</tbody></table></body></html>`;
  downloadFile(
    `\uFEFF${html}`,
    "application/vnd.ms-excel;charset=utf-8",
    `${sanitizeFileName(ivName)}-interview-report.xls`,
  );
}

function EvidenceModal({ open, t, evidence, loading, error, onClose }) {
  if (!open) return null;
  const src =
    evidence?.data_url ||
    evidence?.dataurl ||
    evidence?.image_url ||
    evidence?.imageurl ||
    "";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10020,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: t.overlay,
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Violation image proof"
        style={{
          width: "min(920px, calc(100vw - 48px))",
          maxHeight: "calc(100vh - 64px)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderRadius: 22,
          background: t.surfaceElevated,
          border: `1px solid ${t.borderStrong}`,
          boxShadow: "0 32px 100px rgba(0,0,0,0.6)",
        }}
      >
        <div
          style={{
            minHeight: 68,
            padding: "14px 18px 14px 22px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            borderBottom: `1px solid ${t.border}`,
            background: t.dangerBg,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                color: t.textPrimary,
                fontSize: 18,
                fontWeight: 800,
                fontFamily: "'Space Grotesk', sans-serif",
              }}
            >
              Violation Image Proof
            </div>
            <div
              style={{
                marginTop: 4,
                color: t.textMuted,
                fontSize: 11.5,
                textTransform: "capitalize",
              }}
            >
              {String(
                evidence?.type || evidence?.detail || "Monitoring violation",
              ).replaceAll("_", " ")}
              {evidence?.candidate_name ? ` • ${evidence.candidate_name}` : ""}
              {evidence?.timestamp
                ? ` • ${formatDateTime(evidence.timestamp)}`
                : ""}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close evidence modal"
            style={{
              width: 36,
              height: 36,
              flexShrink: 0,
              borderRadius: 11,
              border: `1px solid ${t.border}`,
              background: t.surfaceGlass,
              color: t.textPrimary,
              cursor: "pointer",
              fontSize: 20,
            }}
          >
            ×
          </button>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 22 }}>
          {loading ? (
            <div
              style={{
                minHeight: 340,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
                color: t.textMuted,
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  border: `3px solid ${t.border}`,
                  borderTopColor: t.accent,
                  animation: "spin 0.8s linear infinite",
                }}
              />
              Loading captured image proof...
            </div>
          ) : error ? (
            <div
              style={{
                padding: 20,
                borderRadius: 14,
                color: t.danger,
                background: t.dangerBg,
                border: `1px solid ${t.danger}55`,
              }}
            >
              {error}
            </div>
          ) : src ? (
            <div style={{ display: "grid", gap: 16 }}>
              <div
                style={{
                  overflow: "auto",
                  maxHeight: "62vh",
                  borderRadius: 16,
                  background: "#050608",
                  border: `1px solid ${t.borderStrong}`,
                  textAlign: "center",
                }}
              >
                <img
                  src={src}
                  alt="Captured violation proof"
                  style={{
                    display: "block",
                    maxWidth: "100%",
                    height: "auto",
                    margin: "0 auto",
                  }}
                />
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 10,
                }}
              >
                {[
                  [
                    "Violation",
                    String(
                      evidence?.type || evidence?.detail || "Unknown",
                    ).replaceAll("_", " "),
                  ],
                  [
                    "Review Status",
                    formatStatusLabel(evidence?.review_status || "PENDING"),
                  ],
                  [
                    "Confidence",
                    Number.isFinite(Number(evidence?.confidence))
                      ? `${Math.round(
                          Number(evidence.confidence) <= 1
                            ? Number(evidence.confidence) * 100
                            : Number(evidence.confidence),
                        )}%`
                      : "Unavailable",
                  ],
                  [
                    "Captured At",
                    formatDateTime(evidence?.timestamp, "Unavailable"),
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      background: t.surfaceGlass,
                      border: `1px solid ${t.border}`,
                    }}
                  >
                    <div
                      style={{
                        color: t.textMuted,
                        fontSize: 9,
                        fontWeight: 800,
                        letterSpacing: 0.6,
                        textTransform: "uppercase",
                      }}
                    >
                      {label}
                    </div>
                    <div
                      style={{
                        marginTop: 5,
                        color: t.textPrimary,
                        fontSize: 12.5,
                        fontWeight: 700,
                        textTransform:
                          label === "Violation" ? "capitalize" : "none",
                      }}
                    >
                      {value}
                    </div>
                  </div>
                ))}
              </div>
              {evidence?.message ? (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 12,
                    color: t.textSecondary,
                    background: t.surfaceGlass,
                    border: `1px solid ${t.border}`,
                    fontSize: 13,
                    lineHeight: 1.55,
                  }}
                >
                  {evidence.message}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              style={{
                color: t.textMuted,
                textAlign: "center",
                padding: 48,
              }}
            >
              Image proof is unavailable for this violation.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InterviewReportView({
  interview,
  initialAssignmentId = null,
  onBack,
}) {
  const { theme, toggleTheme, t } = useSyncedTheme();
  const { accessToken } = useAuthStore();
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  const interviewId = interview?.interview_id;
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [expanded, setExpanded] = useState({});
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState("");
  const [selectedEvidence, setSelectedEvidence] = useState(null);

  const loadReport = useCallback(async () => {
    if (!interviewId) return;
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(
        `${API}/api/interviews/${interviewId}/report`,
        { headers },
      );
      const data = res.data || {};
      setReportData(data);
      const list = Array.isArray(data.candidates) ? data.candidates : [];
      if (initialAssignmentId) {
        setExpanded({ [initialAssignmentId]: true });
      } else if (list.length === 1 && list[0]?.assignment_id) {
        setExpanded({ [list[0].assignment_id]: true });
      }
    } catch (e) {
      setReportData(null);
      setError(
        e.response?.data?.detail ||
          e.message ||
          "Interview report could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [interviewId, headers, initialAssignmentId]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const openViolationEvidence = useCallback(
    async (violation, candidateRow) => {
      const vid = violation?.violation_id || violation?.violationid;
      if (!vid) return;
      setEvidenceOpen(true);
      setEvidenceLoading(true);
      setEvidenceError("");
      setSelectedEvidence({
        ...violation,
        candidate_name: candidateRow?.candidate_name,
      });
      try {
        const res = await axios.get(`${API}/api/violations/${vid}/evidence`, {
          headers,
        });
        setSelectedEvidence({
          ...violation,
          candidate_name: candidateRow?.candidate_name,
          ...(res.data || {}),
        });
      } catch (e) {
        setEvidenceError(
          e.response?.data?.detail ||
            e.message ||
            "Image proof could not be loaded.",
        );
      } finally {
        setEvidenceLoading(false);
      }
    },
    [headers],
  );

  const summary = reportData?.summary || {};
  const rows = Array.isArray(reportData?.candidates)
    ? reportData.candidates
    : [];
  const statusOptions = [
    "ALL",
    ...Array.from(
      new Set(rows.map((r) => String(r.status || "ASSIGNED").toUpperCase())),
    ),
  ];
  const q = search.trim().toLowerCase();
  const filteredRows = rows.filter((r) => {
    if (
      statusFilter !== "ALL" &&
      String(r.status || "ASSIGNED").toUpperCase() !== statusFilter
    ) {
      return false;
    }
    if (!q) return true;
    return [r.candidate_name, r.candidate_id, r.candidate_email, r.status]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  const statCards = [
    ["Candidates", summary.total_candidates ?? rows.length, t.accent],
    ["Active Violations", summary.total_violations ?? 0, t.danger],
    ["Re-entry Requests", summary.total_reentries ?? 0, t.warning],
    ["Avg Credibility", `${summary.average_credibility ?? 100}%`, t.success],
    [
      "Interview Window",
      `${formatDateTime(summary.started_at, "Not started")} → ${formatDateTime(
        summary.ended_at,
        "In progress",
      )}`,
      t.info,
    ],
  ];

  const ghostBtn = (disabled = false) => ({
    padding: "8px 14px",
    fontSize: 12.5,
    fontWeight: 600,
    borderRadius: 10,
    background: t.surfaceGlass,
    color: t.textSecondary,
    border: `1px solid ${t.border}`,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.5 : 1,
    fontFamily: "'Inter', sans-serif",
  });

  return (
    <div
      style={{
        height: "100vh",
        maxHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        background: t.canvas,
        backgroundImage: t.canvasTint,
        color: t.textPrimary,
        fontFamily:
          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&family=JetBrains+Mono:wght@400;500&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>

      {/* HEADER (matched to ExaminerDashboard Cumulative Report header) */}
      <header
        style={{
          minHeight: 68,
          padding: "0 24px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          borderBottom: `1px solid ${t.border}`,
          background: t.surface,
          position: "sticky",
          top: 0,
          zIndex: 30,
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          flexWrap: "wrap",
        }}
      >
        <button type="button" onClick={onBack} style={ghostBtn(false)}>
          ← Back
        </button>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: 18,
              fontWeight: 800,
              fontFamily: "'Space Grotesk', sans-serif",
            }}
          >
            Interview Report
          </div>
          <div style={{ marginTop: 3, color: t.textMuted, fontSize: 11.5 }}>
            {reportData?.interview?.name || interview?.name || "Interview"} •{" "}
            {interviewId}
          </div>
        </div>

        <button
          type="button"
          disabled={loading || !reportData}
          onClick={() => exportCsv(reportData)}
          style={ghostBtn(loading || !reportData)}
        >
          Download CSV
        </button>

        <button
          type="button"
          disabled={loading || !reportData}
          onClick={() => exportExcel(reportData)}
          style={{
            padding: "9px 15px",
            fontSize: 12.5,
            fontWeight: 700,
            borderRadius: 10,
            border: "none",
            background:
              loading || !reportData ? t.borderStrong : t.successGradient,
            color: "#fff",
            cursor: loading || !reportData ? "not-allowed" : "pointer",
            boxShadow: loading || !reportData ? "none" : t.glowSuccess,
          }}
        >
          Download Excel
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          style={ghostBtn(false)}
        >
          {theme === "dark" ? "Light" : "Dark"}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadReport()}
          style={ghostBtn(loading)}
        >
          Refresh
        </button>
      </header>

      {/* BODY */}
      <main
        style={{
          width: "100%",
          maxWidth: 1500,
          flex: 1,
          minHeight: 0,
          margin: "0 auto",
          padding: 24,
          boxSizing: "border-box",
          overflowY: "auto",
          overflowX: "hidden",
        }}
      >
        {loading ? (
          <div style={{ padding: 70, textAlign: "center", color: t.textMuted }}>
            Loading interview report...
          </div>
        ) : error ? (
          <div
            style={{
              padding: 18,
              borderRadius: 14,
              background: t.dangerBg,
              border: `1px solid ${t.danger}55`,
              color: t.danger,
            }}
          >
            {error}
          </div>
        ) : (
          <>
            {/* KPI SUMMARY CARDS */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: 14,
                marginBottom: 20,
              }}
            >
              {statCards.map(([label, value, color]) => (
                <div
                  key={label}
                  style={{
                    minHeight: 90,
                    padding: 17,
                    borderRadius: 17,
                    background: t.cardSurface,
                    border: `1px solid ${t.border}`,
                  }}
                >
                  <div
                    style={{
                      color: t.textMuted,
                      fontSize: 9.5,
                      fontWeight: 800,
                      letterSpacing: 0.7,
                      textTransform: "uppercase",
                    }}
                  >
                    {label}
                  </div>
                  <div
                    style={{
                      marginTop: 9,
                      color,
                      fontSize: label === "Interview Window" ? 12 : 24,
                      fontWeight: 900,
                      lineHeight: 1.35,
                      fontFamily: "'Space Grotesk', sans-serif",
                    }}
                  >
                    {value}
                  </div>
                </div>
              ))}
            </div>

            {/* SEARCH + STATUS FILTER */}
            <div
              style={{
                display: "flex",
                gap: 10,
                marginBottom: 14,
                flexWrap: "wrap",
              }}
            >
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search candidate, ID, email or status..."
                style={{
                  flex: "1 1 320px",
                  minHeight: 42,
                  padding: "0 13px",
                  borderRadius: 11,
                  border: `1px solid ${t.border}`,
                  background: t.inputBg,
                  color: t.textPrimary,
                  outline: "none",
                }}
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  minHeight: 42,
                  padding: "0 12px",
                  borderRadius: 11,
                  border: `1px solid ${t.border}`,
                  background: t.surfaceSolid,
                  color: t.textPrimary,
                }}
              >
                {statusOptions.map((st) => (
                  <option key={st} value={st}>
                    {st === "ALL" ? "All statuses" : formatStatusLabel(st)}
                  </option>
                ))}
              </select>
            </div>

            {/* CANDIDATE REPORT TABLE */}
            <div
              style={{
                overflowX: "auto",
                borderRadius: 17,
                border: `1px solid ${t.border}`,
                background: t.cardSurface,
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: 1060,
                }}
              >
                <thead>
                  <tr>
                    {[
                      "Candidate",
                      "Joined At",
                      "Left At",
                      "Duration",
                      "Re-entries",
                      "Status",
                      "Credibility",
                      "Violations",
                      "Details",
                    ].map((label) => (
                      <th
                        key={label}
                        style={{
                          padding: "13px 14px",
                          textAlign: "left",
                          color: t.textMuted,
                          fontSize: 9.5,
                          letterSpacing: 0.65,
                          textTransform: "uppercase",
                          borderBottom: `1px solid ${t.border}`,
                          background: t.surfaceGlass,
                        }}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan="9"
                        style={{
                          padding: 40,
                          textAlign: "center",
                          color: t.textMuted,
                        }}
                      >
                        No candidates match this report filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const isOpen = Boolean(expanded[row.assignment_id]);
                      const stTone = statusTone(row.status, t);
                      const locStatus = row.location_verification?.status;
                      return (
                        <React.Fragment key={row.assignment_id}>
                          <tr>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                              }}
                            >
                              <div style={{ fontWeight: 800 }}>
                                {row.candidate_name}
                              </div>
                              <div
                                style={{
                                  marginTop: 3,
                                  color: t.textMuted,
                                  fontSize: 10.5,
                                }}
                              >
                                {row.candidate_id}
                                {row.candidate_email
                                  ? ` • ${row.candidate_email}`
                                  : ""}
                              </div>
                            </td>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                                fontSize: 12,
                              }}
                            >
                              {formatDateTime(row.joined_at, "Not joined")}
                            </td>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                                fontSize: 12,
                              }}
                            >
                              {row.left_at
                                ? formatDateTime(row.left_at)
                                : row.joined_at
                                  ? "In progress"
                                  : "—"}
                            </td>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                                fontSize: 12,
                                fontFamily: "'JetBrains Mono', monospace",
                              }}
                            >
                              {formatDuration(row.joined_at, row.left_at)}
                            </td>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                                fontSize: 12,
                                fontWeight: 800,
                                color:
                                  row.reentry_request_count > 0
                                    ? t.warning
                                    : t.textMuted,
                              }}
                            >
                              {row.reentry_request_count}
                              {row.reentry_request_count > 0
                                ? ` (${row.successful_reentry_count} approved)`
                                : ""}
                            </td>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                              }}
                            >
                              <span
                                style={{
                                  padding: "3px 10px",
                                  borderRadius: 999,
                                  background: stTone.bg,
                                  color: stTone.color,
                                  fontWeight: 800,
                                  fontSize: 11,
                                }}
                              >
                                {formatStatusLabel(row.status)}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                                color:
                                  row.credibility_score >= 70
                                    ? t.success
                                    : row.credibility_score >= 40
                                      ? t.warning
                                      : t.danger,
                                fontWeight: 900,
                              }}
                            >
                              {row.credibility_score}%
                            </td>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                                color: row.violation_count
                                  ? t.danger
                                  : t.textMuted,
                                fontWeight: 900,
                              }}
                            >
                              {row.violation_count}
                            </td>
                            <td
                              style={{
                                padding: 14,
                                borderBottom: `1px solid ${t.border}`,
                              }}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpanded((cur) => ({
                                    ...cur,
                                    [row.assignment_id]:
                                      !cur[row.assignment_id],
                                  }))
                                }
                                style={{
                                  padding: "7px 12px",
                                  borderRadius: 8,
                                  border: `1px solid ${t.border}`,
                                  background: isOpen
                                    ? t.accentSoft
                                    : t.surfaceGlass,
                                  color: isOpen ? t.accent : t.textSecondary,
                                  cursor: "pointer",
                                  fontWeight: 700,
                                }}
                              >
                                {isOpen ? "Hide" : "View"}
                              </button>
                            </td>
                          </tr>

                          {/* EXPANDED CANDIDATE REPORT DETAILS */}
                          {isOpen ? (
                            <tr>
                              <td
                                colSpan="9"
                                style={{
                                  padding: "0 16px 20px",
                                  borderBottom: `1px solid ${t.border}`,
                                }}
                              >
                                <div
                                  style={{
                                    display: "grid",
                                    gap: 16,
                                    padding: 18,
                                    borderRadius: 14,
                                    background: t.surfaceGlass,
                                    border: `1px solid ${t.border}`,
                                  }}
                                >
                                  {/* SECTION 1: SESSION & RE-ENTRY TIMELINE */}
                                  <div>
                                    <div
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        marginBottom: 10,
                                        gap: 10,
                                        flexWrap: "wrap",
                                      }}
                                    >
                                      <h4
                                        style={{
                                          margin: 0,
                                          fontSize: 13.5,
                                          fontWeight: 800,
                                          fontFamily:
                                            "'Space Grotesk', sans-serif",
                                        }}
                                      >
                                        Session &amp; Attendance Timeline
                                      </h4>
                                      <div
                                        style={{
                                          display: "flex",
                                          gap: 8,
                                          flexWrap: "wrap",
                                          fontSize: 11,
                                        }}
                                      >
                                        <span
                                          style={{
                                            padding: "3px 9px",
                                            borderRadius: 999,
                                            background:
                                              locStatus === "MATCH"
                                                ? t.successBg
                                                : locStatus === "MISMATCH"
                                                  ? t.dangerBg
                                                  : t.warningBg,
                                            color:
                                              locStatus === "MATCH"
                                                ? t.success
                                                : locStatus === "MISMATCH"
                                                  ? t.danger
                                                  : t.warning,
                                            fontWeight: 700,
                                          }}
                                        >
                                          Location:{" "}
                                          {locStatus === "MATCH"
                                            ? `Verified (${row.location_verification?.distance_meters ?? 0} m)`
                                            : locStatus === "MISMATCH"
                                              ? `Mismatch (${row.location_verification?.distance_meters ?? "?"} m)`
                                              : "Unverified"}
                                        </span>
                                        <span
                                          style={{
                                            padding: "3px 9px",
                                            borderRadius: 999,
                                            background: t.warningBg,
                                            color: t.warning,
                                            fontWeight: 700,
                                          }}
                                        >
                                          Warnings: {row.warning_count}
                                        </span>
                                      </div>
                                    </div>

                                    {(row.timeline || []).length === 0 ? (
                                      <div
                                        style={{
                                          padding: 12,
                                          borderRadius: 10,
                                          border: `1px dashed ${t.border}`,
                                          color: t.textMuted,
                                          fontSize: 12,
                                        }}
                                      >
                                        No join/leave events recorded yet.
                                      </div>
                                    ) : (
                                      <div style={{ display: "grid", gap: 8 }}>
                                        {row.timeline.map((ev, idx) => {
                                          const meta = timelineEventMeta(
                                            ev.event,
                                            t,
                                          );
                                          return (
                                            <div
                                              key={`tl-${row.assignment_id}-${idx}`}
                                              style={{
                                                display: "grid",
                                                gridTemplateColumns:
                                                  "190px 180px minmax(200px, 1fr)",
                                                alignItems: "center",
                                                gap: 12,
                                                padding: "9px 12px",
                                                borderRadius: 10,
                                                background: t.cardSurface,
                                                border: `1px solid ${t.border}`,
                                                borderLeft: `3.5px solid ${meta.color}`,
                                              }}
                                            >
                                              <span
                                                style={{
                                                  fontSize: 11,
                                                  color: t.textMuted,
                                                  fontFamily:
                                                    "'JetBrains Mono', monospace",
                                                }}
                                              >
                                                {formatDateTime(ev.timestamp)}
                                              </span>
                                              <span
                                                style={{
                                                  padding: "3px 9px",
                                                  borderRadius: 999,
                                                  background: meta.bg,
                                                  color: meta.color,
                                                  fontSize: 10.5,
                                                  fontWeight: 800,
                                                  justifySelf: "start",
                                                }}
                                              >
                                                {meta.label}
                                              </span>
                                              <span
                                                style={{
                                                  fontSize: 12,
                                                  color: t.textSecondary,
                                                }}
                                              >
                                                {ev.note || "—"}
                                                {ev.recorded_reason
                                                  ? ` (Reason: ${ev.recorded_reason})`
                                                  : ""}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>

                                  {/* SECTION 2: RE-ENTRY REQUESTS BREAKDOWN */}
                                  {(row.reentry_history || []).length > 0 ? (
                                    <div>
                                      <h4
                                        style={{
                                          margin: "0 0 10px",
                                          fontSize: 13.5,
                                          fontWeight: 800,
                                          fontFamily:
                                            "'Space Grotesk', sans-serif",
                                        }}
                                      >
                                        Re-entry Requests (
                                        {row.reentry_history.length})
                                      </h4>
                                      <div style={{ display: "grid", gap: 8 }}>
                                        {row.reentry_history.map((req) => {
                                          const rt = statusTone(req.status, t);
                                          return (
                                            <div
                                              key={`re-${row.assignment_id}-${req.request_number}`}
                                              style={{
                                                padding: "11px 14px",
                                                borderRadius: 11,
                                                background: t.cardSurface,
                                                border: `1px solid ${t.border}`,
                                                display: "grid",
                                                gap: 6,
                                              }}
                                            >
                                              <div
                                                style={{
                                                  display: "flex",
                                                  alignItems: "center",
                                                  justifyContent:
                                                    "space-between",
                                                  gap: 10,
                                                }}
                                              >
                                                <b style={{ fontSize: 12.5 }}>
                                                  Re-entry Request #
                                                  {req.request_number}
                                                </b>
                                                <span
                                                  style={{
                                                    padding: "2px 9px",
                                                    borderRadius: 999,
                                                    background: rt.bg,
                                                    color: rt.color,
                                                    fontSize: 10.5,
                                                    fontWeight: 800,
                                                  }}
                                                >
                                                  {formatStatusLabel(req.status)}
                                                </span>
                                              </div>
                                              <div
                                                style={{
                                                  display: "grid",
                                                  gridTemplateColumns:
                                                    "repeat(auto-fit, minmax(190px, 1fr))",
                                                  gap: 8,
                                                  fontSize: 11.5,
                                                  color: t.textSecondary,
                                                }}
                                              >
                                                <div>
                                                  <span
                                                    style={{ color: t.textMuted }}
                                                  >
                                                    Left / Disconnected:{" "}
                                                  </span>
                                                  <b>
                                                    {formatDateTime(
                                                      req.disconnected_at,
                                                      "—",
                                                    )}
                                                  </b>
                                                </div>
                                                <div>
                                                  <span
                                                    style={{ color: t.textMuted }}
                                                  >
                                                    Requested At:{" "}
                                                  </span>
                                                  <b>
                                                    {formatDateTime(
                                                      req.requested_at,
                                                      "—",
                                                    )}
                                                  </b>
                                                </div>
                                                <div>
                                                  <span
                                                    style={{ color: t.textMuted }}
                                                  >
                                                    Reviewed At:{" "}
                                                  </span>
                                                  <b>
                                                    {formatDateTime(
                                                      req.reviewed_at,
                                                      "—",
                                                    )}
                                                  </b>
                                                </div>
                                                <div>
                                                  <span
                                                    style={{ color: t.textMuted }}
                                                  >
                                                    Rejoined At:{" "}
                                                  </span>
                                                  <b>
                                                    {formatDateTime(
                                                      req.rejoined_at,
                                                      "—",
                                                    )}
                                                  </b>
                                                </div>
                                              </div>
                                              {req.reason ? (
                                                <div
                                                  style={{
                                                    fontSize: 12,
                                                    color: t.textSecondary,
                                                    padding: "7px 10px",
                                                    borderRadius: 8,
                                                    background: t.surfaceGlass,
                                                  }}
                                                >
                                                  <span
                                                    style={{
                                                      color: t.textMuted,
                                                      fontWeight: 700,
                                                    }}
                                                  >
                                                    Recorded Reason:{" "}
                                                  </span>
                                                  {req.reason}
                                                </div>
                                              ) : null}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  ) : null}

                                  {/* SECTION 3: VIOLATIONS & IMAGE PROOF */}
                                  <div>
                                    <h4
                                      style={{
                                        margin: "0 0 10px",
                                        fontSize: 13.5,
                                        fontWeight: 800,
                                        fontFamily:
                                          "'Space Grotesk', sans-serif",
                                      }}
                                    >
                                      Violations &amp; Image Proof (
                                      {(row.violations || []).length})
                                    </h4>
                                    {(row.violations || []).length === 0 ? (
                                      <div
                                        style={{
                                          color: t.textMuted,
                                          fontSize: 12,
                                          padding: 12,
                                          borderRadius: 10,
                                          border: `1px dashed ${t.border}`,
                                        }}
                                      >
                                        No violations recorded during this
                                        interview.
                                      </div>
                                    ) : (
                                      <div style={{ display: "grid", gap: 8 }}>
                                        {row.violations.map((v, idx) => {
                                          const vt = statusTone(
                                            v.review_status,
                                            t,
                                          );
                                          const rejected =
                                            v.review_status === "REJECTED" ||
                                            v.review_status === "DISMISSED";
                                          return (
                                            <div
                                              key={
                                                v.violation_id ||
                                                `${row.assignment_id}-v-${idx}`
                                              }
                                              style={{
                                                display: "grid",
                                                gridTemplateColumns:
                                                  "185px minmax(160px, 0.7fr) minmax(220px, 1fr) 95px auto",
                                                alignItems: "center",
                                                gap: 12,
                                                padding: 10,
                                                borderRadius: 10,
                                                background: t.cardSurface,
                                                border: `1px solid ${
                                                  rejected
                                                    ? t.border
                                                    : `${t.danger}33`
                                                }`,
                                                opacity: rejected ? 0.68 : 1,
                                              }}
                                            >
                                              <span
                                                style={{
                                                  color: t.textMuted,
                                                  fontSize: 11,
                                                  fontFamily:
                                                    "'JetBrains Mono', monospace",
                                                }}
                                              >
                                                {formatDateTime(v.timestamp)}
                                              </span>
                                              <span
                                                style={{
                                                  color: rejected
                                                    ? t.textMuted
                                                    : t.danger,
                                                  fontSize: 11.5,
                                                  fontWeight: 800,
                                                  textTransform: "capitalize",
                                                }}
                                              >
                                                {String(
                                                  v.type ||
                                                    v.detail ||
                                                    "Violation",
                                                ).replaceAll("_", " ")}
                                              </span>
                                              <span
                                                style={{
                                                  color: t.textSecondary,
                                                  fontSize: 11.5,
                                                }}
                                              >
                                                {v.message ||
                                                  v.detail ||
                                                  "Violation recorded"}
                                                {v.review_reason
                                                  ? ` (Note: ${v.review_reason})`
                                                  : ""}
                                              </span>
                                              <span
                                                style={{
                                                  padding: "3px 8px",
                                                  borderRadius: 999,
                                                  background: vt.bg,
                                                  color: vt.color,
                                                  fontSize: 10,
                                                  fontWeight: 800,
                                                  textAlign: "center",
                                                }}
                                              >
                                                {formatStatusLabel(
                                                  v.review_status || "PENDING",
                                                )}
                                              </span>
                                              {v.violation_id &&
                                              v.evidence_available ? (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    void openViolationEvidence(
                                                      v,
                                                      row,
                                                    )
                                                  }
                                                  style={{
                                                    minHeight: 34,
                                                    padding: "0 12px",
                                                    borderRadius: 9,
                                                    border: `1px solid ${t.danger}66`,
                                                    background: t.dangerBg,
                                                    color: t.danger,
                                                    cursor: "pointer",
                                                    fontSize: 10.5,
                                                    fontWeight: 800,
                                                    whiteSpace: "nowrap",
                                                  }}
                                                >
                                                  View Image Proof
                                                </button>
                                              ) : (
                                                <span
                                                  style={{
                                                    color: t.textFaint,
                                                    fontSize: 10.5,
                                                    whiteSpace: "nowrap",
                                                  }}
                                                >
                                                  Proof unavailable
                                                </span>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          ) : null}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>

      <EvidenceModal
        open={evidenceOpen}
        t={t}
        evidence={selectedEvidence}
        loading={evidenceLoading}
        error={evidenceError}
        onClose={() => {
          setEvidenceOpen(false);
          setEvidenceLoading(false);
          setEvidenceError("");
          setSelectedEvidence(null);
        }}
      />
    </div>
  );
}
