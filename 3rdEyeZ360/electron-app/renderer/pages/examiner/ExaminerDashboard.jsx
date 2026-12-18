import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import { useSocket } from "../../hooks/useSocket";
import ChatWindow from "../../components/common/ChatWindow";
import CreateExam from "./CreateExam";
import AssignCandidates from "./AssignCandidates";
import CandidateVideoTile from "../../components/CandidateVideoTile";
import useExaminerWebRTC from "../../services/examinerWebRTC";

const API = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000");
const THEME_STORAGE_KEY = "3rdeyez360.theme";

/* ============= Theme system ============= */

const THEMES = {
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
    accent: "#5b8cff",
    accent2: "#a065ff",
    accent3: "#ff6ec7",
    accentGradient:
      "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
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
    glowAccent:
      "0 8px 32px rgba(91,140,255,0.28), 0 0 60px rgba(160,101,255,0.15)",
    glowSuccess: "0 6px 24px rgba(62,207,142,0.28)",
    glowWarning: "0 6px 24px rgba(232,176,75,0.28)",
    glowDanger: "0 6px 24px rgba(239,106,106,0.28)",
    inputBg: "rgba(255,255,255,0.06)",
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
    accent: "#4b60e8",
    accent2: "#7c3aed",
    accent3: "#e94aa8",
    accentGradient:
      "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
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
    glowAccent:
      "0 12px 40px rgba(75,96,232,0.25), 0 0 60px rgba(124,58,237,0.15)",
    glowSuccess: "0 8px 28px rgba(14,165,100,0.28)",
    glowWarning: "0 8px 28px rgba(217,119,6,0.28)",
    glowDanger: "0 8px 28px rgba(220,38,38,0.28)",
    inputBg: "#ffffff",
  },
};

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch (e) {}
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
      } catch (e) {}
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}

/* ============= Data normalizers ============= */

const STATUS_KEY = {
  ACTIVE: "success",
  READY: "accent",
  INTERRUPTED: "warning",
  LOCKED: "danger",
  COMPLETED: "textMuted",
  TERMINATED: "danger",
  ASSIGNED: "textFaint",
  AVAILABLE: "accent2",
  PAUSED: "warning",
  REENTRYAPPROVED: "success",
  REENTRY_APPROVED: "success",
  LATEENTRYAPPROVED: "success",
  LATEENTRY_APPROVED: "success",
  REENTRYREJECTED: "danger",
  REENTRY_REJECTED: "danger",
  LATEENTRYREJECTED: "danger",
  LATEENTRY_REJECTED: "danger",
  PENDING: "warning",
};

function statusColor(status, t) {
  const key = STATUS_KEY[String(status || "").toUpperCase()];
  return t[key] || t.textMuted;
}

function normalizeStatusKey(status) {
  return String(status ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, "");
}

function formatStatus(status) {
  if (status === undefined || status === null || String(status).trim() === "")
    return "Unknown";
  const labels = {
    DRAFT: "Draft",
    PUBLISHED: "Published",
    SCHEDULED: "Scheduled",
    AVAILABLE: "Available",
    ASSIGNED: "Assigned",
    READY: "Ready",
    PENDING: "Pending",
    RUNNING: "Running",
    ACTIVE: "Active",
    PAUSED: "Paused",
    RESUMED: "Resumed",
    INTERRUPTED: "Interrupted",
    COMPLETED: "Completed",
    TERMINATED: "Terminated",
    LOCKED: "Locked",
    CANCELLED: "Cancelled",
    CANCELED: "Canceled",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    LATEENTRYREQUESTED: "Late Entry Requested",
    LATEENTRYAPPROVED: "Late Entry Approved",
    LATEENTRYREJECTED: "Late Entry Rejected",
    REENTRYREQUESTED: "Re-entry Requested",
    REENTRYAPPROVED: "Re-entry Approved",
    REENTRYREJECTED: "Re-entry Rejected",
    NOTSTARTED: "Not Started",
    INPROGRESS: "In Progress",
    UNDERREVIEW: "Under Review",
    NOTATTENDED: "Not Attended",
  };
  const key = normalizeStatusKey(status);
  if (labels[key]) return labels[key];
  return String(status)
    .trim()
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function parseServerDateMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const text = String(value).trim();
  if (!text) return 0;
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const timestamp = new Date(hasTimezone ? text : `${text}Z`).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}
function formatReportDateTime(value) {
  const timestamp = parseServerDateMs(value);
  if (!timestamp) return "Not available";
  return new Date(timestamp).toLocaleString();
}
function formatSystemDateTime(value) {
  const timestamp = parseServerDateMs(value);
  if (!timestamp) return "—";
  return new Date(timestamp).toLocaleString(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
function formatParticipationTime(secondsValue, startValue, endValue, nowValue = Date.now()) {
  let totalSeconds = Number(secondsValue);
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    const start = parseServerDateMs(startValue);
    const end = parseServerDateMs(endValue) || nowValue;
    totalSeconds = start && end >= start ? Math.floor((end - start) / 1000) : 0;
  }
  totalSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
function formatReportDuration(startValue, endValue) {
  const start = parseServerDateMs(startValue);
  const end = parseServerDateMs(endValue);
  if (!start) return "Not started";
  if (!end || end < start) return "In progress";
  const totalMinutes = Math.max(0, Math.round((end - start) / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}
function sanitizeReportFileName(value) {
  return String(value || "assessment-report").trim().replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || "assessment-report";
}
function downloadReportFile(content, mimeType, fileName) {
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
function csvValue(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}
function reportExportColumns() {
  return ["Candidate Name", "Candidate ID", "Candidate Email", "Start Time", "End Time", "Duration", "Status", "Credibility Score (%)", "Violation Count", "Violation Timings", "Violation Details"];
}
function createReportExportRows(reportData) {
  return (Array.isArray(reportData?.candidates) ? reportData.candidates : []).map((candidate) => ({
    "Candidate Name": candidate.candidatename || "",
    "Candidate ID": candidate.candidateid || "",
    "Candidate Email": candidate.candidateemail || "",
    "Start Time": formatReportDateTime(candidate.starttime),
    "End Time": candidate.endtime ? formatReportDateTime(candidate.endtime) : "In progress",
    "Duration": formatReportDuration(candidate.starttime, candidate.endtime),
    "Status": formatStatus(candidate.status),
    "Credibility Score (%)": candidate.credibilityscore,
    "Violation Count": candidate.violationcount,
    "Violation Timings": candidate.violations.map((item) => formatReportDateTime(item.timestamp)).join(" | "),
    "Violation Details": candidate.violations.map((item) => `${String(item.type || item.detail || "Violation").replaceAll("_", " ")}: ${item.message || item.detail || "Violation recorded"}`).join(" | "),
  }));
}
function exportCumulativeReportCsv(reportData) {
  if (!reportData) return;
  const columns = reportExportColumns();
  const rows = createReportExportRows(reportData);
  const csv = [columns.map(csvValue).join(","), ...rows.map((row) => columns.map((column) => csvValue(row[column])).join(","))].join("\r\n");
  downloadReportFile(`\uFEFF${csv}`, "text/csv;charset=utf-8", `${sanitizeReportFileName(reportData?.exam?.name)}-cumulative-report.csv`);
}
function escapeExcelHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
}
function exportCumulativeReportExcel(reportData) {
  if (!reportData) return;
  const columns = reportExportColumns();
  const rows = createReportExportRows(reportData);
  const summary = reportData?.summary || {};
  const examName = reportData?.exam?.name || "Assessment";
  const summaryRows = [
    ["Assessment", examName],
    ["Total Candidates", summary.total_candidates ?? rows.length],
    ["Total Violations", summary.total_violations ?? 0],
    ["Average Credibility", `${summary.average_credibility ?? 0}%`],
    ["Assessment Window", `${formatReportDateTime(summary.started_at)} to ${formatReportDateTime(summary.ended_at)}`],
  ];
  const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Cumulative Report</x:Name><x:WorksheetOptions><x:FreezePanes/><x:FrozenNoSplit/><x:SplitHorizontal>8</x:SplitHorizontal><x:TopRowBottomPane>8</x:TopRowBottomPane></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--><style>body{font-family:Calibri,Arial,sans-serif}table{border-collapse:collapse}th,td{border:1px solid #aab3c2;padding:7px 9px;vertical-align:top;white-space:normal}h2{color:#1f3c88}.summary td:first-child{font-weight:700;background:#eef3f8}.data th{font-weight:700;background:#dce6f1}.data td:nth-child(10),.data td:nth-child(11){min-width:280px}.number{text-align:right}</style></head><body><h2>${escapeExcelHtml(examName)} - Cumulative Assessment Report</h2><table class="summary">${summaryRows.map(([label, value]) => `<tr><td>${escapeExcelHtml(label)}</td><td>${escapeExcelHtml(value)}</td></tr>`).join("")}</table><br><table class="data"><thead><tr>${columns.map((column) => `<th>${escapeExcelHtml(column)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${columns.map((column) => `<td${["Credibility Score (%)", "Violation Count"].includes(column) ? ' class="number"' : ""}>${escapeExcelHtml(row[column])}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`;
  downloadReportFile(`\uFEFF${html}`, "application/vnd.ms-excel;charset=utf-8", `${sanitizeReportFileName(examName)}-cumulative-report.xls`);
}
function identityImageSource(payload) {
  const directUrl = payload?.data_url || payload?.image_url || payload?.imageurl || null;
  if (directUrl) return String(directUrl);
  const raw = payload?.image_b64 || payload?.imageb64 || null;
  if (!raw) return null;
  const value = String(raw).trim();
  if (!value) return null;
  return value.startsWith("data:") ? value : `data:image/jpeg;base64,${value}`;
}

function normalizeReportCandidate(candidate) {
  return {
    ...candidate,
    assessmentid: candidate.assessmentid ?? candidate.assessment_id ?? "",
    candidateid: candidate.candidateid ?? candidate.candidate_id ?? "",
    candidatename: candidate.candidatename ?? candidate.candidate_name ?? candidate.candidateid ?? "Candidate",
    candidateemail: candidate.candidateemail ?? candidate.candidate_email ?? "",
    starttime: candidate.starttime ?? candidate.start_time ?? null,
    endtime: candidate.endtime ?? candidate.end_time ?? null,
    credibilityscore: Number(candidate.credibilityscore ?? candidate.credibility_score ?? 100),
    violationcount: Number(candidate.violationcount ?? candidate.violation_count ?? 0),
    reportshared: Boolean(candidate.reportshared ?? candidate.report_shared),
    reportsharedat: candidate.reportsharedat ?? candidate.report_shared_at ?? null,
    reportshareid: candidate.reportshareid ?? candidate.report_share_id ?? null,
    violations: Array.isArray(candidate.violations) ? candidate.violations : [],
  };
}
function normalizeProject(project) {
  if (!project) return null;
  const id = project.project_id ?? project.projectid ?? null;
  const name = project.project_name ?? project.projectname ?? project.name ?? id;
  if (!id || !name || String(id).trim().toUpperCase() === "ALL") return null;
  return { ...project, project_id: String(id).trim(), projectid: String(id).trim(), project_name: String(name).trim(), projectname: String(name).trim() };
}

function normalizeExam(exam) {
  if (!exam) return null;
  return {
    ...exam,
    examid: exam.examid ?? exam.exam_id ?? null,
    name: exam.name ?? "Untitled Exam",
    status: exam.status ?? exam.examstatus ?? exam.exam_status ?? "Draft",
    date: exam.date ?? "—",
    starttime: exam.starttime ?? exam.start_time ?? "—",
    endtime: exam.endtime ?? exam.end_time ?? "—",
    durationminutes: exam.durationminutes ?? exam.duration_minutes ?? 0,
    startedat: exam.startedat ?? exam.started_at ?? null,
    timeextensionminutes: Number(exam.timeextensionminutes ?? exam.time_extension_minutes ?? 0) || 0,
    sessiondeadlineat: exam.sessiondeadlineat ?? exam.session_deadline_at ?? null,
    examtype: String(exam.examtype ?? exam.exam_type ?? "SINGLE_SESSION").toUpperCase(),
    timeframes: exam.timeframes ?? exam.flexibleintervals ?? exam.flexible_intervals ?? [],
    sessionnumber: Number(exam.sessionnumber ?? exam.session_number ?? 0),
    permanentlystopped: Boolean(exam.permanentlystopped ?? exam.permanently_stopped),
    project_id: exam.project_id ?? exam.projectid ?? null,
    projectid: exam.projectid ?? exam.project_id ?? null,
    project_name: exam.project_name ?? exam.projectname ?? exam.project_name_snapshot ?? "",
    projectname: exam.projectname ?? exam.project_name ?? exam.project_name_snapshot ?? "",
    is_global: Boolean(exam.is_global ?? exam.isglobal ?? String(exam.project_id ?? exam.projectid ?? "").toUpperCase() === "ALL"),
    isglobal: Boolean(exam.isglobal ?? exam.is_global ?? String(exam.project_id ?? exam.projectid ?? "").toUpperCase() === "ALL"),
    stopmode: String(exam.stopmode ?? exam.stop_mode ?? "BOTH").toUpperCase(),
    violationthreshold: Math.max(
      1,
      Number(
        exam.violationthreshold ??
          exam.violation_threshold ??
          exam.threshold ??
          10,
      ) || 10,
    ),
  };
}

function normalizeCandidate(c) {
  if (!c) return null;
  return {
    ...c,
    assessmentid: c.assessmentid ?? c.assessment_id ?? null,
    candidateid: c.candidateid ?? c.candidate_id ?? null,
    // Do not use c.name here. Assessment socket payloads use name for the exam name.
    candidatename: c.candidatename ?? c.candidate_name ?? null,
    candidateemail: c.candidateemail ?? c.candidate_email ?? "",
    // Assessment-specific aliases take priority over a stale generic status field.
    status: c.assessmentstatus ?? c.assessment_status ?? c.status ?? "ASSIGNED",
    violationcount: c.violationcount ?? c.violation_count ?? 0,
    warningcount: c.warningcount ?? c.warning_count ?? 0,
    riskscore: c.riskscore ?? c.risk_score ?? 0,
    credibilityscore: c.credibilityscore ?? c.credibility_score ?? 100,
    attendancestatus: c.attendancestatus ?? c.attendance_status ?? "",
    hasenteredexam: c.hasenteredexam ?? c.has_entered_exam,
    starttime: c.starttime ?? c.start_time ?? c.startedat ?? c.started_at ?? c.joinedat ?? c.joined_at ?? null,
    attendedsessionnumber: c.attendedsessionnumber ?? c.attended_session_number ?? c.sessionnumber ?? c.session_number ?? null,
    finalstatus: c.finalstatus ?? c.final_status ?? "",
    finalizedreason: c.finalizedreason ?? c.finalized_reason ?? "",
    isfinalized: Boolean(c.isfinalized ?? c.is_finalized),
    thresholdreached: Boolean(c.thresholdreached ?? c.threshold_reached),
  };
}

function normalizeRequest(r) {
  if (!r) return null;
  return {
    ...r,
    requestid: r.requestid ?? r.request_id ?? null,
    assessmentid: r.assessmentid ?? r.assessment_id ?? null,
    examid: r.examid ?? r.exam_id ?? null,
    candidateid: r.candidateid ?? r.candidate_id ?? null,
    candidatename: r.candidatename ?? r.candidate_name ?? r.name ?? null,
    status: String(r.status ?? "").toUpperCase(),
    type: String(r.type ?? r.requesttype ?? r.request_type ?? "").toUpperCase(),
    reason: r.reason ?? r.message ?? "",
    reviewreason: r.reviewreason ?? r.review_reason ?? "",
    createdat: r.createdat ?? r.created_at ?? null,
    reviewedat: r.reviewedat ?? r.reviewed_at ?? null,
  };
}

function examStatusMeta(status, t) {
  const s = String(status || "").toUpperCase();
  if (s === "RUNNING")
    return { label: "Running", color: t.success, gradient: t.successGradient };
  if (s === "DRAFT")
    return {
      label: "Draft",
      color: t.textMuted,
      gradient: `linear-gradient(135deg, ${t.textMuted}, ${t.textFaint})`,
    };
  if (s === "PUBLISHED")
    return { label: "Published", color: t.accent, gradient: t.accentGradient };
  if (s === "COMPLETED")
    return {
      label: "Completed",
      color: t.textSecondary,
      gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
    };
  if (s === "STOPPED")
    return { label: "Stopped", color: t.danger, gradient: t.dangerGradient };
  if (s === "TERMINATED")
    return { label: "Terminated", color: t.danger, gradient: t.dangerGradient };
  return {
    label: status || "Unknown",
    color: t.textSecondary,
    gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
  };
}

function requestTypeLabel(type) {
  const t = String(type || "").toUpperCase();
  if (t === "REENTRY" || t === "RE-ENTRY") return "Re-entry";
  if (t === "LATEENTRY" || t === "LATE_ENTRY") return "Late entry";
  return t || "Request";
}

function requestStatusMeta(status, t) {
  const s = String(status || "").toUpperCase();
  if (s === "PENDING")
    return { color: t.warning, gradient: t.warningGradient, label: "Pending" };
  if (s === "APPROVED")
    return { color: t.success, gradient: t.successGradient, label: "Approved" };
  if (s === "REJECTED")
    return { color: t.danger, gradient: t.dangerGradient, label: "Rejected" };
  return {
    color: t.textSecondary,
    gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
    label: status || "Unknown",
  };
}

/* ============= Shared UI ============= */

function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";
  const t = THEMES[theme];
  return (
    <button
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      style={{
        position: "relative",
        width: 58,
        height: 30,
        borderRadius: 999,
        border: `1px solid ${t.borderStrong}`,
        background: isDark
          ? "linear-gradient(135deg, #0f1428 0%, #1a0f2e 100%)"
          : "linear-gradient(135deg, #ffe9a8 0%, #ffcfd8 100%)",
        cursor: "pointer",
        padding: 0,
        overflow: "hidden",
        flexShrink: 0,
        transition: "background 0.6s ease, border-color 0.5s ease",
      }}
    >
      {[
        { top: 6, left: 10, size: 2, o: isDark ? 0.9 : 0 },
        { top: 18, left: 15, size: 1.5, o: isDark ? 0.6 : 0 },
        { top: 9, left: 20, size: 1.5, o: isDark ? 0.7 : 0 },
      ].map((s, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            top: s.top,
            left: s.left,
            width: s.size,
            height: s.size,
            borderRadius: "50%",
            background: "#ffffff",
            opacity: s.o,
            transition: "opacity 0.6s ease",
          }}
        />
      ))}
      <span
        style={{
          position: "absolute",
          top: 3,
          left: isDark ? 31 : 3,
          width: 22,
          height: 22,
          borderRadius: "50%",
          background: isDark
            ? "linear-gradient(135deg, #e2e6f2 0%, #b0b8d0 100%)"
            : "linear-gradient(135deg, #ffd75c 0%, #ff9640 100%)",
          boxShadow: isDark
            ? "0 2px 10px rgba(0,0,0,0.5), inset -2px -2px 5px rgba(0,0,0,0.2)"
            : "0 2px 12px rgba(255,150,0,0.45), inset -2px -2px 5px rgba(180,90,0,0.2)",
          transition:
            "left 0.5s cubic-bezier(0.68, -0.4, 0.27, 1.4), background 0.5s ease, box-shadow 0.5s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke={isDark ? "#3d4460" : "#7a4a00"}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            opacity: isDark ? 1 : 0,
            transform: isDark ? "rotate(0)" : "rotate(-140deg) scale(0.4)",
            transition: "opacity 0.4s ease, transform 0.5s ease",
            position: "absolute",
          }}
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#7a4a00"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            opacity: isDark ? 0 : 1,
            transform: isDark ? "rotate(140deg) scale(0.4)" : "rotate(0)",
            transition: "opacity 0.4s ease, transform 0.5s ease",
            position: "absolute",
          }}
        >
          <circle cx="12" cy="12" r="4" />
          <line x1="12" y1="2" x2="12" y2="4" />
          <line x1="12" y1="20" x2="12" y2="22" />
          <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
          <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
          <line x1="2" y1="12" x2="4" y2="12" />
          <line x1="20" y1="12" x2="22" y2="12" />
          <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
          <line x1="17.66" y1="6.34" x2="19.07" y2="4.93" />
        </svg>
      </span>
    </button>
  );
}

function IconMorphButton({ theme, refreshing, loading, onClick }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  const active = loading || refreshing;
  return (
    <button
      onClick={onClick}
      disabled={active}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-label="Refresh"
      title="Refresh"
      style={{
        position: "relative",
        width: 40,
        height: 40,
        borderRadius: 12,
        background: active
          ? t.accentGradient
          : hover
            ? t.surfaceGlassHover
            : t.surfaceGlass,
        border: `1px solid ${active ? "transparent" : hover ? t.borderStrong : t.border}`,
        cursor: active ? "wait" : "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: active ? "#ffffff" : t.textSecondary,
        transition: "all 0.3s ease",
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          animation: active
            ? "spinFluid 0.9s cubic-bezier(0.4, 0, 0.2, 1) infinite"
            : "none",
        }}
      >
        <polyline points="23 4 23 10 17 10" />
        <polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    </button>
  );
}

function LogoutButton({ theme }) {
  const t = THEMES[theme];
  const [loading, setLoading] = useState(false);
  const [hover, setHover] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const { refreshToken } = useAuthStore.getState();
      if (refreshToken) {
        try {
          await axios.post(`${API}/api/auth/logout`, {
            refreshtoken: refreshToken,
          });
        } catch (e) {
          console.log("Logout API failed, clearing local session anyway", e);
        }
      }
    } finally {
      localStorage.removeItem("app-screen");
      localStorage.removeItem("auth-storage");
      localStorage.removeItem("exam-storage");
      useAuthStore.getState().clearAuth();
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      aria-label="Sign out"
      title="Sign out"
      style={{
        width: 40,
        height: 40,
        borderRadius: 12,
        background: hover ? t.dangerBg : t.surfaceGlass,
        border: `1px solid ${hover ? t.danger + "55" : t.border}`,
        cursor: loading ? "wait" : "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: hover ? t.danger : t.textSecondary,
        transition: "all 0.3s ease",
        flexShrink: 0,
      }}
    >
      {loading ? (
        <span
          style={{
            width: 14,
            height: 14,
            border: `2px solid ${t.textMuted}44`,
            borderTopColor: t.textPrimary,
            borderRadius: "50%",
            animation: "spin 0.7s linear infinite",
          }}
        />
      ) : (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            transform: hover ? "translateX(2px)" : "translateX(0)",
            transition: "transform 0.3s ease",
          }}
        >
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}

function GhostButton({ children, onClick, disabled, theme, style }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        padding: "8px 14px",
        fontSize: 12.5,
        fontWeight: 600,
        borderRadius: 10,
        background: hover && !disabled ? t.surfaceGlassHover : t.surfaceGlass,
        color: t.textSecondary,
        border: `1px solid ${hover && !disabled ? t.borderStrong : t.border}`,
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "'Inter', sans-serif",
        transition: "all 0.2s ease",
        opacity: disabled ? 0.5 : 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 7,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function GradientButton({
  children,
  onClick,
  disabled,
  theme,
  gradient,
  glow,
  style,
}) {
  const t = THEMES[theme];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="cta-shine"
      style={{
        padding: "9px 18px",
        fontSize: 12.5,
        fontWeight: 700,
        borderRadius: 10,
        background: disabled ? t.borderStrong : gradient || t.accentGradient,
        color: "#ffffff",
        border: "none",
        cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "'Inter', sans-serif",
        letterSpacing: 0.3,
        boxShadow: disabled ? "none" : glow || t.glowAccent,
        transition: "all 0.2s ease",
        opacity: disabled ? 0.6 : 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
    >
      <span
        style={{
          position: "relative",
          zIndex: 2,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        {children}
      </span>
    </button>
  );
}

function RingProgress({ value, total, color, size = 76, stroke = 6, theme }) {
  const t = THEMES[theme];
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? Math.min(1, value / total) : 0;
  const offset = circumference - pct * circumference;
  return (
    <div
      style={{ position: "relative", width: size, height: size, flexShrink: 0 }}
    >
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={t.border}
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transition: "stroke-dashoffset 0.9s cubic-bezier(0.2, 0.8, 0.2, 1)",
            filter: `drop-shadow(0 0 6px ${color}66)`,
          }}
        />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          lineHeight: 1,
        }}
      >
        <div
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: t.textPrimary,
            fontFamily: "'Space Grotesk', sans-serif",
            letterSpacing: -0.5,
          }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function StatOrb({ label, value, total, color, gradient, theme, icon }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: t.cardSurface,
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: `1px solid ${hover ? t.borderStrong : t.border}`,
        borderRadius: 20,
        padding: 20,
        display: "flex",
        alignItems: "center",
        gap: 16,
        transition:
          "background 0.55s ease, border-color 0.35s ease, transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.35s ease",
        transform: hover ? "translateY(-4px)" : "translateY(0)",
        boxShadow: hover
          ? `0 20px 40px ${color}22, 0 0 0 1px ${color}22 inset`
          : t.name === "light"
            ? "0 4px 14px rgba(20,28,60,0.06)"
            : "none",
        position: "relative",
        overflow: "hidden",
        cursor: "default",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: -30,
          right: -30,
          width: 100,
          height: 100,
          borderRadius: "50%",
          background: gradient,
          opacity: hover ? 0.22 : 0.1,
          filter: "blur(30px)",
          transition: "opacity 0.4s ease",
        }}
      />
      <RingProgress value={value} total={total} color={color} theme={theme} />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 4,
          minWidth: 0,
          zIndex: 1,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            color,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: 0.8,
            textTransform: "uppercase",
          }}
        >
          <span style={{ display: "inline-flex", opacity: 0.9 }}>{icon}</span>
          {label}
        </div>
        <div style={{ fontSize: 12, color: t.textMuted, lineHeight: 1.4 }}>
          {total > 0 ? `${value} of ${total}` : "No data"}
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status, theme }) {
  const t = THEMES[theme];
  const meta = examStatusMeta(status, t);
  const running = String(status).toUpperCase() === "RUNNING";
  return (
    <span
      style={{
        background: meta.gradient,
        color: "#ffffff",
        padding: "4px 12px",
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: 0.3,
        whiteSpace: "nowrap",
        boxShadow: `0 4px 12px ${meta.color}44`,
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
      }}
    >
      {running && (
        <span
          style={{
            width: 5,
            height: 5,
            borderRadius: "50%",
            background: "#fff",
            animation: "pulseDot 1.4s ease-in-out infinite",
          }}
        />
      )}
      {meta.label}
    </span>
  );
}

/* ============= Confirm modal ============= */

function ConfirmModal({
  open,
  theme,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger,
  working,
}) {
  const t = THEMES[theme];
  if (!open) return null;
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: t.overlay,
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: 20,
        animation: "fadeIn 0.2s ease",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 440,
          background: t.surfaceElevated,
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: `1px solid ${t.borderStrong}`,
          borderRadius: 20,
          padding: 28,
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
          animation: "slideUp 0.32s cubic-bezier(0.2, 0.8, 0.2, 1)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            margin: "0 auto 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: danger ? t.dangerBg : t.warningBg,
            border: `1px solid ${danger ? t.danger : t.warning}55`,
          }}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke={danger ? t.danger : t.warning}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>
        <h3
          style={{
            fontSize: 19,
            fontWeight: 700,
            color: t.textPrimary,
            margin: 0,
            marginBottom: 8,
            fontFamily: "'Space Grotesk', sans-serif",
          }}
        >
          {title}
        </h3>
        <p
          style={{
            fontSize: 13.5,
            color: t.textSecondary,
            lineHeight: 1.6,
            margin: 0,
            marginBottom: 24,
          }}
        >
          {message}
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <button
            onClick={onCancel}
            disabled={working}
            style={{
              padding: "11px 22px",
              fontSize: 13.5,
              fontWeight: 700,
              borderRadius: 11,
              background: t.surfaceGlass,
              color: t.textPrimary,
              border: `1px solid ${t.borderStrong}`,
              cursor: working ? "not-allowed" : "pointer",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            {cancelLabel || "Cancel"}
          </button>
          <button
            onClick={onConfirm}
            disabled={working}
            style={{
              padding: "11px 24px",
              fontSize: 13.5,
              fontWeight: 700,
              borderRadius: 11,
              background: danger ? t.dangerGradient : t.warningGradient,
              color: "#fff",
              border: "none",
              cursor: working ? "wait" : "pointer",
              fontFamily: "'Inter', sans-serif",
              boxShadow: danger ? t.glowDanger : t.glowWarning,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {working ? (
              <>
                <span
                  style={{
                    width: 14,
                    height: 14,
                    border: "2px solid rgba(255,255,255,0.35)",
                    borderTopColor: "#fff",
                    borderRadius: "50%",
                    animation: "spin 0.7s linear infinite",
                  }}
                />
                Working...
              </>
            ) : (
              confirmLabel || "Confirm"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============= Action reason modal (replaces window.prompt) ============= */

function ReasonModal({
  open,
  theme,
  title,
  actionLabel,
  actionGradient,
  actionGlow,
  reason,
  onChange,
  onCancel,
  onConfirm,
  working,
}) {
  const t = THEMES[theme];
  if (!open) return null;

  const confirmationWord = ["Pause", "Resume", "Terminate"].includes(actionLabel)
    ? actionLabel
    : null;
  const normalizedValue = String(reason || "").trim().toLowerCase();
  const confirmationMatches = confirmationWord
    ? normalizedValue === confirmationWord.toLowerCase()
    : Boolean(normalizedValue);

  const handleKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (!confirmationMatches || working) return;
    event.preventDefault();
    onConfirm();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: t.overlay,
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: 20,
        animation: "fadeIn 0.2s ease",
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !working) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{
          width: "100%",
          maxWidth: 460,
          background: t.surfaceElevated,
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: `1px solid ${t.borderStrong}`,
          borderRadius: 20,
          padding: 26,
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
          animation: "slideUp 0.32s cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        <h3
          style={{
            fontSize: 18,
            fontWeight: 700,
            color: t.textPrimary,
            margin: 0,
            marginBottom: 6,
            fontFamily: "'Space Grotesk', sans-serif",
          }}
        >
          {title}
        </h3>

        <p
          style={{
            fontSize: 12.5,
            color: t.textMuted,
            margin: "0 0 16px",
            lineHeight: 1.55,
          }}
        >
          {confirmationWord ? (
            <>
              {actionLabel === "Terminate"
                ? "This permanently finalizes this candidate's assessment. "
                : actionLabel === "Pause"
                  ? "This pauses this candidate's assessment. "
                  : "This resumes this candidate's assessment. "}
              To confirm, type <strong style={{ color: t.textPrimary }}>{confirmationWord}</strong> below.
            </>
          ) : (
            "Please provide a reason. This will be recorded and sent to the candidate."
          )}
        </p>

        {confirmationWord ? (
          <input
            autoFocus
            value={reason}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            spellCheck={false}
            placeholder={`Type ${confirmationWord} to confirm`}
            aria-label={`Type ${confirmationWord} to confirm`}
            style={{
              width: "100%",
              boxSizing: "border-box",
              background: t.inputBg,
              border: `1px solid ${confirmationMatches ? t.success : t.border}`,
              borderRadius: 12,
              color: t.textPrimary,
              padding: "12px 13px",
              fontSize: 14,
              outline: "none",
              fontFamily: "'Inter', sans-serif",
              boxShadow: confirmationMatches ? `0 0 0 3px ${t.successBg}` : "none",
            }}
          />
        ) : (
          <textarea
            autoFocus
            value={reason}
            onChange={(event) => onChange(event.target.value)}
            rows={4}
            placeholder="Type your reason..."
            style={{
              width: "100%",
              boxSizing: "border-box",
              resize: "none",
              background: t.inputBg,
              border: `1px solid ${t.border}`,
              borderRadius: 12,
              color: t.textPrimary,
              padding: 12,
              fontSize: 13.5,
              outline: "none",
              fontFamily: "'Inter', sans-serif",
              lineHeight: 1.5,
            }}
          />
        )}

        {confirmationWord && reason.trim() && !confirmationMatches ? (
          <div style={{ marginTop: 8, color: t.danger, fontSize: 11.5, fontWeight: 600 }}>
            Type {confirmationWord} exactly to enable the action.
          </div>
        ) : null}

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            marginTop: 18,
          }}
        >
          <button
            onClick={onCancel}
            disabled={working}
            style={{
              padding: "10px 20px",
              fontSize: 13,
              fontWeight: 700,
              borderRadius: 11,
              background: t.surfaceGlass,
              color: t.textSecondary,
              border: `1px solid ${t.borderStrong}`,
              cursor: working ? "not-allowed" : "pointer",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={working || !confirmationMatches}
            style={{
              padding: "10px 22px",
              fontSize: 13,
              fontWeight: 700,
              borderRadius: 11,
              background:
                working || !confirmationMatches
                  ? t.borderStrong
                  : actionGradient || t.accentGradient,
              color: "#fff",
              border: "none",
              cursor: working || !confirmationMatches ? "not-allowed" : "pointer",
              fontFamily: "'Inter', sans-serif",
              boxShadow:
                working || !confirmationMatches ? "none" : actionGlow || t.glowAccent,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {working ? (
              <>
                <span
                  style={{
                    width: 14,
                    height: 14,
                    border: "2px solid rgba(255,255,255,0.35)",
                    borderTopColor: "#fff",
                    borderRadius: "50%",
                    animation: "spin 0.7s linear infinite",
                  }}
                />
                Working...
              </>
            ) : (
              actionLabel || "Confirm"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
/* ============= Request rejection modal ============= */
function RequestRejectionModal({
  open,
  theme,
  request,
  reason,
  onChange,
  onCancel,
  onConfirm,
  working,
}) {
  const t = THEMES[theme];
  if (!open || !request) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: t.overlay,
        backdropFilter: "blur(10px)",
        WebkitBackdropFilter: "blur(10px)",
        animation: "fadeIn 0.2s ease",
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !working) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-rejection-title"
        style={{
          width: "min(460px, calc(100vw - 68px))",
          background: t.surfaceElevated,
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: `1px solid ${t.borderStrong}`,
          borderRadius: 20,
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
          overflow: "hidden",
          animation: "slideUp 0.32s cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "20px 22px",
            borderBottom: `1px solid ${t.border}`,
            background: t.dangerBg,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              color: t.danger,
              border: `1px solid ${t.danger}55`,
              background: t.surfaceGlass,
            }}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="8" y1="8" x2="16" y2="16" />
              <line x1="16" y1="8" x2="8" y2="16" />
            </svg>
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div id="request-rejection-title" style={{ color: t.textPrimary, fontSize: 17, fontWeight: 800, fontFamily: "'Space Grotesk', sans-serif" }}>
              Reject entry request
            </div>
            <div style={{ marginTop: 3, color: t.textMuted, fontSize: 11.5, lineHeight: 1.45 }}>
              {requestTypeLabel(request.type)} request from {request.candidatename || request.candidateid}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            aria-label="Close rejection dialog"
            style={{ width: 30, height: 30, borderRadius: 9, border: `1px solid ${t.border}`, background: t.surfaceGlass, color: t.textSecondary, cursor: working ? "not-allowed" : "pointer", fontSize: 18 }}
          >
            ×
          </button>
        </div>

        <div style={{ padding: 22 }}>
          <label style={{ display: "block", color: t.textMuted, fontSize: 9, fontWeight: 800, letterSpacing: 0.7, textTransform: "uppercase", marginBottom: 8 }}>
            Rejection reason
          </label>
          <textarea
            autoFocus
            value={reason}
            onChange={(event) => onChange(event.target.value)}
            rows={5}
            placeholder="Explain why the request is being rejected..."
            style={{ width: "100%", minHeight: 120, boxSizing: "border-box", resize: "vertical", padding: 13, borderRadius: 12, border: `1px solid ${t.border}`, outline: "none", background: t.inputBg, color: t.textPrimary, fontSize: 13.5, lineHeight: 1.55, fontFamily: "'Inter', sans-serif" }}
            onFocus={(event) => {
              event.target.style.borderColor = t.danger;
              event.target.style.boxShadow = `0 0 0 3px ${t.dangerBg}`;
            }}
            onBlur={(event) => {
              event.target.style.borderColor = t.border;
              event.target.style.boxShadow = "none";
            }}
          />
          <div style={{ marginTop: 10, color: t.textMuted, fontSize: 11.5, lineHeight: 1.5 }}>
            The reason will be recorded and shown to the candidate.
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, padding: "16px 22px 20px", borderTop: `1px solid ${t.border}` }}>
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            style={{ padding: "10px 19px", borderRadius: 10, border: `1px solid ${t.borderStrong}`, background: t.surfaceGlass, color: t.textSecondary, fontSize: 13, fontWeight: 700, cursor: working ? "not-allowed" : "pointer" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={working || !reason.trim()}
            style={{ padding: "10px 20px", borderRadius: 10, border: "none", background: working || !reason.trim() ? t.borderStrong : t.dangerGradient, color: "#fff", fontSize: 13, fontWeight: 800, cursor: working || !reason.trim() ? "not-allowed" : "pointer", boxShadow: working || !reason.trim() ? "none" : t.glowDanger, display: "inline-flex", alignItems: "center", gap: 8 }}
          >
            {working ? "Rejecting..." : "Reject request"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============= Violation evidence modal ============= */
function EvidenceModal({ open, theme, evidence, loading, error, onClose }) {
  const t = THEMES[theme];
  if (!open) return null;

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
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Violation evidence"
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
              Violation Evidence
            </div>
            <div
              style={{
                marginTop: 4,
                color: t.textMuted,
                fontSize: 11.5,
                textTransform: "capitalize",
              }}
            >
              {String(evidence?.detail || evidence?.type || "Monitoring violation").replaceAll("_", " ")}{evidence?.candidate_name ? ` • ${evidence.candidate_name}` : ""}
              {evidence?.timestamp
                ? ` • ${new Date(evidence.timestamp).toLocaleString()}`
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
              fontSize: 21,
            }}
          >
            ×
          </button>
        </div>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: 22,
          }}
        >
          {loading ? (
            <div
              style={{
                minHeight: 360,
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
              Loading evidence...
            </div>
          ) : error ? (
            <div
              style={{
                padding: 24,
                borderRadius: 14,
                color: t.danger,
                background: t.dangerBg,
                border: `1px solid ${t.danger}55`,
              }}
            >
              {error}
            </div>
          ) : evidence?.imageurl || evidence?.image_url || evidence?.data_url ? (
            <div style={{ display: "grid", gap: 18 }}>
              <div
                style={{
                  overflow: "auto",
                  maxHeight: "65vh",
                  borderRadius: 16,
                  background: "#050608",
                  border: `1px solid ${t.borderStrong}`,
                  textAlign: "center",
                }}
              >
                <img
                  src={evidence.imageurl || evidence.image_url || evidence.data_url}
                  alt="Captured violation evidence"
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
                  ["Violation", String(evidence.detail || "Unknown").replaceAll("_", " ")],
                  ["Confidence", Number.isFinite(Number(evidence.confidence))
                    ? `${Math.round(Number(evidence.confidence) <= 1 ? Number(evidence.confidence) * 100 : Number(evidence.confidence))}%`
                    : "Unavailable"],
                  ["Captured", evidence.timestamp
                    ? new Date(evidence.timestamp).toLocaleString()
                    : "Unavailable"],
                  ["Violation ID", evidence.violationid || evidence.violation_id || "Unavailable"],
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
                        textTransform: label === "Violation" ? "capitalize" : "none",
                        wordBreak: "break-word",
                      }}
                    >
                      {value}
                    </div>
                  </div>
                ))}
              </div>
              {evidence.message ? (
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
            <div style={{ color: t.textMuted, textAlign: "center", padding: 50 }}>
              Evidence is unavailable for this violation.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============= Transition overlay (start / end) ============= */

function TransitionOverlay({ open, theme, variant, title, subtitle }) {
  const t = THEMES[theme];
  if (!open) return null;
  const color = variant === "end" ? t.danger : t.success;
  const gradient = variant === "end" ? t.dangerGradient : t.successGradient;
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: t.overlay,
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10001,
        animation: "fadeIn 0.3s ease",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          animation: "slideUp 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 108,
            height: 108,
            marginBottom: 24,
          }}
        >
          <span
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              border: `2px solid ${color}`,
              opacity: 0.5,
              animation: "ringPulse 2s ease-out infinite",
            }}
          />
          <span
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "50%",
              border: `2px solid ${color}`,
              opacity: 0.3,
              animation: "ringPulse 2s ease-out 0.7s infinite",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 14,
              borderRadius: "50%",
              background: gradient,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 8px 30px ${color}66`,
              animation: "gentleFloat 2.4s ease-in-out infinite",
            }}
          >
            {variant === "end" ? (
              <svg width="34" height="34" viewBox="0 0 24 24" fill="#ffffff">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            ) : (
              <svg width="34" height="34" viewBox="0 0 24 24" fill="#ffffff">
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
            )}
          </div>
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 700,
            color: "#ffffff",
            fontFamily: "'Space Grotesk', sans-serif",
            letterSpacing: -0.4,
            marginBottom: 6,
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontSize: 13.5,
            color: "rgba(255,255,255,0.75)",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              border: "2px solid rgba(255,255,255,0.3)",
              borderTopColor: "#fff",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }}
          />
          {subtitle}
        </div>
      </div>
    </div>
  );
}

/* ============= Exam card (list view) ============= */

function ExamCard({ exam, theme, index, onMonitor, onAssign, onReport, pendingRequestCount = 0, onOpenRequests }) {
  const t = THEMES[theme];
  const [hover, setHover] = useState(false);
  const [mouse, setMouse] = useState({ x: 0.5, y: 0.5 });
  const cardRef = useRef(null);
  const meta = examStatusMeta(exam.status, t);
  const running = String(exam.status).toUpperCase() === "RUNNING";
  const handleMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMouse({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    });
  };
  return (
    <div
      ref={cardRef}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => {
        setHover(false);
        setMouse({ x: 0.5, y: 0.5 });
      }}
      onMouseMove={handleMove}
      style={{
        background: hover ? t.cardSurfaceHover : t.cardSurface,
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        border: `1px solid ${hover ? t.borderStrong : t.border}`,
        borderRadius: 22,
        padding: 22,
        display: "flex",
        flexDirection: "column",
        gap: 14,
        boxShadow: hover
          ? `0 24px 48px ${t.name === "light" ? "rgba(20,28,60,0.15)" : "rgba(0,0,0,0.28)"}, 0 0 0 1px ${meta.color}22 inset`
          : t.name === "light"
            ? "0 6px 20px rgba(20,28,60,0.08)"
            : "0 4px 20px rgba(0,0,0,0.12)",
        transition:
          "background 0.5s ease, border-color 0.3s ease, box-shadow 0.4s ease, transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)",
        transform: hover ? "translateY(-6px)" : "translateY(0)",
        position: "relative",
        overflow: "visible",
        animation: `cardEnter 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) ${index * 0.05}s both`,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: `${mouse.y * 100}%`,
          left: `${mouse.x * 100}%`,
          width: 300,
          height: 300,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${meta.color}22 0%, transparent 70%)`,
          transform: "translate(-50%, -50%)",
          pointerEvents: "none",
          opacity: hover ? 1 : 0,
          transition: "opacity 0.4s ease",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 12,
          right: 12,
          height: 3,
          borderRadius: 999,
          background: meta.gradient,
          opacity: hover ? 1 : 0.6,
          transition: "opacity 0.35s ease",
          pointerEvents: "none",
        }}
      />
      {pendingRequestCount > 0 ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onOpenRequests?.(exam);
          }}
          title={`${pendingRequestCount} pending entry request${
            pendingRequestCount === 1 ? "" : "s"
          }`}
          aria-label={`${pendingRequestCount} pending entry request${
            pendingRequestCount === 1 ? "" : "s"
          }`}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            transform: "translate(50%, -50%)",
            zIndex: 9999,
            width: 24,
            height: 24,
            padding: 0,
            borderRadius: "50%",
            border: `2px solid ${t.canvas}`,
            background: t.dangerGradient,
            color: "#ffffff",
            boxShadow: `0 6px 16px ${t.danger}66`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            lineHeight: 1,
          }}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
          </svg>

          <span
            style={{
              position: "absolute",
              top: -4,
              right: -4,
              minWidth: 13,
              height: 13,
              padding: "0 3px",
              borderRadius: 999,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: t.surfaceSolid,
              color: t.danger,
              border: `1px solid ${t.danger}99`,
              fontSize: 7,
              fontWeight: 900,
              boxSizing: "border-box",
              pointerEvents: "none",
            }}
          >
            {pendingRequestCount > 9 ? "9+" : pendingRequestCount}
          </span>
        </button>
      ) : null}

      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 12,
          position: "relative",
          zIndex: 1,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: t.textPrimary,
              marginBottom: 8,
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: -0.4,
              lineHeight: 1.25,
            }}
          >
            {exam.name}
          </div>
          {exam.examtype !== "MULTI_SESSION" ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 3,
                  fontSize: 12,
                  color: t.textMuted,
                  fontWeight: 500,
                }}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                {exam.date || "—"}
              </span>
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 3,
                  fontSize: 12,
                  color: t.textMuted,
                  fontWeight: 500,
                }}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                {exam.starttime} – {exam.endtime}
              </span>
            </div>
          ) : null}
        </div>
        <StatusPill status={exam.status} theme={theme} />
      </div>
      {exam.examtype === "MULTI_SESSION" ? (
        <div style={{ position: "relative", zIndex: 1, padding: "10px 12px", borderRadius: 12, background: t.accentSoft, border: `1px solid ${t.borderAccent}` }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: t.accent, letterSpacing: 0.7, textTransform: "uppercase", marginBottom: 7 }}>
            Multi-Session Exam
          </div>
          <div style={{ display: "grid", gap: 4 }}>
            {exam.timeframes.map((frame, frameIndex) => (
              <div key={`${frame.date}-${frame.starttime || frame.start_time}-${frameIndex}`} style={{ fontSize: 11.5, color: t.textSecondary }}>
                {frame.date} • {frame.starttime || frame.start_time} - {frame.endtime || frame.end_time}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div style={{ display: "flex", gap: 8, position: "relative", zIndex: 1 }}>
        <div
          style={{
            flex: 1,
            background: t.surfaceGlass,
            border: `1px solid ${t.border}`,
            borderRadius: 12,
            padding: "10px 12px",
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: t.textMuted,
              marginBottom: 4,
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: "uppercase",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            Duration
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: t.textPrimary,
              fontFamily: "'Space Grotesk', sans-serif",
              display: "flex",
              alignItems: "baseline",
              gap: 4,
            }}
          >
            {exam.durationminutes}
            <span style={{ fontSize: 10, color: t.textMuted, fontWeight: 500 }}>
              min
            </span>
          </div>
        </div>
        {/* <div
          style={{
            flex: 1,
            background: t.surfaceGlass,
            border: `1px solid ${t.border}`,
            borderRadius: 12,
            padding: "10px 12px",
          }}
        >
          <div
            style={{
              fontSize: 10,
              color: t.textMuted,
              marginBottom: 4,
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: "uppercase",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
            Session
          </div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: running ? t.success : t.textPrimary,
              fontFamily: "'Space Grotesk', sans-serif",
              display: "flex",
              alignItems: "center",
              gap: 3,
            }}
          >
            {running && (
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: t.success,
                  boxShadow: `0 0 6px ${t.success}`,
                  animation: "pulseDot 1.4s ease-in-out infinite",
                }}
              />
            )}
            {meta.label}
          </div>
        </div> */}
      </div>
      <div style={{ display: "flex", gap: 8, position: "relative", zIndex: 1 }}>
        <GradientButton
          theme={theme}
          onClick={() => onMonitor(exam)}
          style={{ flex: 1, padding: "11px 0" }}
        >
          Monitor
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        </GradientButton>
        <GhostButton
          theme={theme}
          onClick={() => onAssign(exam)}
          style={{ flex: 1, justifyContent: "center", padding: "11px 0" }}
        >
          Assign
        </GhostButton>
        <GhostButton
          theme={theme}
          onClick={() => onReport(exam)}
          style={{ flex: 1, justifyContent: "center", padding: "11px 0" }}
        >
          Report
        </GhostButton>
      </div>
    </div>
  );
}

/* ============= Monitor pieces ============= */

function StatCard({ label, value, color, icon, theme }) {
  const t = THEMES[theme];
  return (
    <div
      style={{
        background: t.cardSurface,
        border: `1px solid ${t.border}`,
        borderRadius: 16,
        padding: "16px 18px",
        display: "flex",
        alignItems: "center",
        gap: 14,
        boxShadow:
          t.name === "light" ? "0 4px 14px rgba(20,28,60,0.05)" : "none",
      }}
    >
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: 12,
          background: `${color}18`,
          border: `1px solid ${color}44`,
          color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            color: t.textPrimary,
            fontFamily: "'Space Grotesk', sans-serif",
            lineHeight: 1,
          }}
        >
          {value}
        </div>
        <div
          style={{
            fontSize: 9,
            color: t.textMuted,
            fontWeight: 700,
            letterSpacing: 0.5,
            textTransform: "uppercase",
            marginTop: 4,
          }}
        >
          {label}
        </div>
      </div>
    </div>
  );
}

function MonitorTabButton({ active, label, count, onClick, theme, icon }) {
  const t = THEMES[theme];
  return (
    <button
      onClick={onClick}
      style={{
        height: 38,
        padding: "0 16px",
        borderRadius: 11,
        fontSize: 12.5,
        fontWeight: 700,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        background: active ? t.accentSoft : "transparent",
        color: active ? t.accent : t.textSecondary,
        border: active
          ? `1px solid ${t.borderAccent}`
          : `1px solid transparent`,
        fontFamily: "'Inter', sans-serif",
        transition: "all 0.2s ease",
      }}
    >
      {icon}
      <span>{label}</span>
      {typeof count === "number" ? (
        <span
          style={{
            minWidth: 18,
            height: 18,
            padding: "0 6px",
            borderRadius: 999,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            background: count > 0 ? t.warningGradient : t.surfaceGlass,
            color: count > 0 ? "#ffffff" : t.textMuted,
            fontSize: 11,
            fontWeight: 800,
            lineHeight: 1,
          }}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

function CandidateTile({
  c,
  stream,
  connectionState,
  isActive,
  onClick,
  theme,
  unreadCount = 0,
  category = "OFFLINE",
}) {
  const t = THEMES[theme];
  const categoryMeta = {
    ONLINE: { label: "Online", color: t.success, background: t.successBg },
    CRITICAL: { label: "Critical", color: t.warning, background: t.warningBg },
    COMPLETED: { label: "Completed", color: t.info, background: t.infoBg },
    DISQUALIFIED: { label: "Disqualified", color: t.danger, background: t.dangerBg },
    OFFLINE: { label: "Offline", color: t.textMuted, background: t.surfaceGlass },
  }[category] || { label: "Offline", color: t.textMuted, background: t.surfaceGlass };

  return (
    <div
      style={{
        position: "relative",
        overflow: "visible",
        isolation: "isolate",
        zIndex: unreadCount > 0 ? 20 : 1,
        borderRadius: 17,
        boxShadow: category === "CRITICAL" ? `0 0 0 2px ${t.warning}88, ${t.glowWarning}` : category === "COMPLETED" ? `0 0 0 2px ${t.info}66, 0 6px 24px ${t.info}22` : category === "DISQUALIFIED" ? `0 0 0 2px ${t.danger}88, ${t.glowDanger}` : "none",
      }}
    >
      <div style={{ position: "absolute", top: 10, left: 10, zIndex: 40, display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 8px", borderRadius: 999, background: categoryMeta.background, color: categoryMeta.color, border: `1px solid ${categoryMeta.color}66`, fontSize: 8.5, fontWeight: 900, letterSpacing: .55, textTransform: "uppercase", pointerEvents: "none", backdropFilter: "blur(10px)" }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: categoryMeta.color, boxShadow: `0 0 7px ${categoryMeta.color}` }} />
        {categoryMeta.label}
      </div>
      {["COMPLETED", "DISQUALIFIED"].includes(category) ? (
        <button
          type="button"
          onClick={onClick}
          style={{
            width: "100%",
            minHeight: 160,
            padding: 0,
            borderRadius: 16,
            border: `1px solid ${isActive ? t.accent : t.borderStrong}`,
            background: t.cardSurface,
            color: t.textPrimary,
            cursor: "pointer",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            fontFamily: "'Inter', sans-serif",
          }}
        >
          <div style={{ flex: 1, minHeight: 116, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <div
              style={{
                width: 50,
                height: 50,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: categoryMeta.color,
                background: categoryMeta.background,
                border: `1px solid ${categoryMeta.color}66`,
                fontSize: 20,
                fontWeight: 800,
                fontFamily: "'Space Grotesk', sans-serif",
              }}
            >
              {String(c?.candidatename || "C").charAt(0).toUpperCase()}
            </div>
            <div style={{ color: categoryMeta.color, fontSize: 12, fontWeight: 800 }}>
              {category === "COMPLETED"
                ? "Assessment completed"
                : "Removed due to violations"}
            </div>
          </div>
          <div style={{ minHeight: 42, padding: "0 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, borderTop: `1px solid ${t.border}` }}>
            <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12.5, fontWeight: 800 }}>
              {c?.candidatename || c?.candidateid || "Candidate"}
            </span>
            <span style={{ color: categoryMeta.color, fontSize: 9, fontWeight: 900, letterSpacing: .5 }}>
              {categoryMeta.label.toUpperCase()}
            </span>
          </div>
        </button>
      ) : (
        <CandidateVideoTile
          candidate={c}
          stream={stream}
          connectionState={connectionState}
          selected={isActive}
          onClick={onClick}
          theme={t}
        />
      )}

      {unreadCount > 0 ? (
        <div
          title={`${unreadCount} unread private message${unreadCount === 1 ? "" : "s"}`}
          aria-label={`${unreadCount} unread private message${unreadCount === 1 ? "" : "s"}`}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            transform: "translate(50%, -50%)",
            zIndex: 9999,
            minWidth: 30,
            height: 30,
            padding: "0 7px",
            borderRadius: 999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            background: t.accentGradient,
            color: "#ffffff",
            border: `2px solid ${t.canvas}`,
            boxShadow: "0 8px 22px rgba(91,140,255,0.48)",
            fontSize: 10,
            fontWeight: 900,
            lineHeight: 1,
            pointerEvents: "none",
          }}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
          </svg>
          <span>{unreadCount > 9 ? "9+" : unreadCount}</span>
        </div>
      ) : null}
    </div>
  );
}

function GlobalStyles({ theme }) {
  const t = THEMES[theme];
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
      @keyframes spin { to { transform: rotate(360deg); } }
      @keyframes spinFluid { to { transform: rotate(360deg); } }
      @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes slideUp { from { opacity: 0; transform: translateY(14px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes pulseDot { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(1.4); } }
      @keyframes cardEnter { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes gradientShift { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }
      @keyframes floatBlob {
        0%, 100% { transform: translate(0, 0) scale(1); }
        33% { transform: translate(30px, -20px) scale(1.08); }
        66% { transform: translate(-20px, 30px) scale(0.94); }
      }
      @keyframes ringPulse { 0% { transform: scale(0.9); opacity: 0.6; } 100% { transform: scale(1.7); opacity: 0; } }
      @keyframes gentleFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
      @keyframes shine {
        0% { transform: translateX(-120%) skewX(-20deg); }
        100% { transform: translateX(220%) skewX(-20deg); }
      }
      .cta-shine::before {
        content: "";
        position: absolute;
        top: 0; left: 0; bottom: 0;
        width: 40%;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent);
        transform: translateX(-120%) skewX(-20deg);
        pointer-events: none;
      }
      .cta-shine:hover::before { animation: shine 0.9s ease; }
      ::-webkit-scrollbar { width: 10px; height: 10px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: ${t.borderStrong}; border-radius: 999px; border: 2px solid transparent; background-clip: padding-box; }
      ::-webkit-scrollbar-thumb:hover { background: ${t.accent}; background-clip: padding-box; }
      .cumulative-report-scroll { scrollbar-width: thin; scrollbar-color: ${t.accent} ${t.surfaceSolid}; }
      .cumulative-report-scroll::-webkit-scrollbar { width: 12px; }
      .cumulative-report-scroll::-webkit-scrollbar-track { background: ${t.surfaceSolid}; border-left: 1px solid ${t.border}; }
      .cumulative-report-scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg, ${t.accent}, ${t.accent2}); border-radius: 999px; border: 3px solid ${t.surfaceSolid}; background-clip: padding-box; }
      .cumulative-report-scroll::-webkit-scrollbar-thumb:hover { background: ${t.accent3}; border: 3px solid ${t.surfaceSolid}; background-clip: padding-box; }
      .gradient-text {
        background: ${t.accentGradient}; background-size: 200% 200%; animation: gradientShift 6s ease infinite;
        -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; display: inline-block;
      }
      .clock-gradient {
        background: ${t.accentGradient}; background-size: 200% 200%; animation: gradientShift 6s ease infinite;
        -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; display: inline-block; line-height: 1;
      }
      .avatar-gradient { background: ${t.accentGradient}; background-size: 200% 200%; animation: gradientShift 6s ease infinite; }
      input::placeholder { color: ${t.textMuted}; opacity: 0.85; }
      button, a, input, textarea { transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, box-shadow 0.25s ease, transform 0.25s ease, opacity 0.25s ease; }
    `}</style>
  );
}

/* ============= Main component ============= */

export default function ExaminerDashboard() {
  const { theme, toggleTheme } = useTheme();
  const t = THEMES[theme];

  const [monitorTab, setMonitorTab] = useState("grid");
  const [attendanceData, setAttendanceData] = useState(null);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  const [attendanceSession, setAttendanceSession] = useState("SESSION_1");
  const [attendanceSearch, setAttendanceSearch] = useState("");
  const [reentryRequests, setReentryRequests] = useState([]);
  const { user, accessToken } = useAuthStore();
  const socket = useSocket(accessToken);

  const [view, setView] = useState("list");
  const [exams, setExams] = useState([]);
  const [selectedExam, setSelectedExam] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [liveData, setLiveData] = useState({});
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [candidateIdentityReference, setCandidateIdentityReference] = useState(null);
  const [candidateIdentityLoading, setCandidateIdentityLoading] = useState(false);
  const [candidateIdentityError, setCandidateIdentityError] = useState("");
  const [violations, setViolations] = useState([]);
  const [warningEvents, setWarningEvents] = useState([]);
  const [violationEvents, setViolationEvents] = useState([]);
  const [candidateEventTab, setCandidateEventTab] = useState("warnings");
  const [eventsLoading, setEventsLoading] = useState(false);
  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState("");
  const [selectedEvidence, setSelectedEvidence] = useState(null);
  const [dismissViolationModal, setDismissViolationModal] = useState(null);
  const [dismissViolationReason, setDismissViolationReason] = useState("False positive");
  const [dismissingViolationId, setDismissingViolationId] = useState(null);
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [loadingExams, setLoadingExams] = useState(false);
  const [startingExam, setStartingExam] = useState(false);
  const [endingExam, setEndingExam] = useState(false);
  const [actionMsg, setActionMsg] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const [reviewingRequestId, setReviewingRequestId] = useState(null);
  const [clock, setClock] = useState(new Date());
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const projectDropdownRef = useRef(null);
  const [mappedProjects, setMappedProjects] = useState([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [statusFilter, setStatusFilter] = useState("active");
  const [candidateSearch, setCandidateSearch] = useState("");
  const [liveCategoryFilter, setLiveCategoryFilter] = useState("ONLINE");
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadPrivateMessages, setUnreadPrivateMessages] = useState({});
  const [unreadCommonMessages, setUnreadCommonMessages] = useState(0);

  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [confirmStopOpen, setConfirmStopOpen] = useState(false);
  const [stoppingExam, setStoppingExam] = useState(false);
  const [transition, setTransition] = useState(null);

  const [reasonModal, setReasonModal] = useState(null);
  const [reasonText, setReasonText] = useState("");
  const [reasonWorking, setReasonWorking] = useState(false);
  const [requestRejectionModal, setRequestRejectionModal] = useState(null);
  const [requestRejectionReason, setRequestRejectionReason] = useState("");
  const [thresholdEditing, setThresholdEditing] = useState(false);
  const [thresholdInput, setThresholdInput] = useState("10");
  const [thresholdSaving, setThresholdSaving] = useState(false);
  const [thresholdError, setThresholdError] = useState("");
  const [stopModeSaving, setStopModeSaving] = useState(false);
  const [stopModeOpen, setStopModeOpen] = useState(false);
  const stopModeMenuRef = useRef(null);
  const [extendTimeOpen, setExtendTimeOpen] = useState(false);
  const [extendTimeInput, setExtendTimeInput] = useState("");
  const [extendTimeSaving, setExtendTimeSaving] = useState(false);
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportSearch, setReportSearch] = useState("");
  const [reportStatus, setReportStatus] = useState("ALL");
  const [expandedReportCandidates, setExpandedReportCandidates] = useState({});
  const [shareReportCandidate, setShareReportCandidate] = useState(null);
  const [shareReportWorking, setShareReportWorking] = useState(false);
  const [reduceTimeInput, setReduceTimeInput] = useState("");
  const [reduceTimeSaving, setReduceTimeSaving] = useState(false);
  const extendTimeMenuRef = useRef(null);

  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const selectedExamId = selectedExam?.examid ?? selectedExam?.exam_id ?? null;
  const examinerId = user?.userid || user?.user_id;
  useEffect(() => {
    const value = Math.max(
      1,
      Number(
        selectedExam?.violationthreshold ??
          selectedExam?.violation_threshold ??
          selectedExam?.threshold ??
          10,
      ) || 10,
    );
    setThresholdInput(String(value));
    setThresholdEditing(false);
    setThresholdError("");
  }, [selectedExamId, selectedExam?.violationthreshold]);

  useEffect(() => {
    if (!stopModeOpen) return undefined;
    const closeMenu = (event) => {
      if (!stopModeMenuRef.current?.contains(event.target)) setStopModeOpen(false);
      if (!extendTimeMenuRef.current?.contains(event.target)) setExtendTimeOpen(false);
    };
    document.addEventListener("mousedown", closeMenu);
    return () => document.removeEventListener("mousedown", closeMenu);
  }, [stopModeOpen]);
  const {
    streams: candidateCameraStreams,
    states: candidateCameraStates,
    requestStream: requestCandidateCamera,
  } = useExaminerWebRTC(socket, selectedExamId, examinerId);
  const normalizedExamStatus = String(selectedExam?.status || "").toUpperCase();
  const isExamRunning = normalizedExamStatus === "RUNNING";
  const isExamCompleted = normalizedExamStatus === "COMPLETED";
  const isExamStopped = normalizedExamStatus === "STOPPED";
  const isMultiSessionExam = selectedExam?.examtype === "MULTI_SESSION";
  const isExamEnded =
    isExamStopped ||
    normalizedExamStatus === "TERMINATED" ||
    (isExamCompleted && !isMultiSessionExam);
  useEffect(() => {
    if (isExamEnded && thresholdEditing) {
      setThresholdEditing(false);
      setThresholdError("");
      setThresholdInput(String(selectedExam?.violationthreshold ?? 10));
    }
  }, [isExamEnded, thresholdEditing, selectedExam?.violationthreshold]);
  const stopMode = String(selectedExam?.stopmode ?? selectedExam?.stop_mode ?? "BOTH").toUpperCase();
  const manualSessionEndAllowed = stopMode !== "AUTOMATIC";

  const sessionExtensionMinutes = Number(selectedExam?.timeextensionminutes ?? 0) || 0;
  const deadlineMs = parseServerDateMs(
    selectedExam?.sessiondeadlineat ?? selectedExam?.session_deadline_at,
  );
  const fallbackStartMs = parseServerDateMs(
    selectedExam?.startedat ?? selectedExam?.started_at,
  );
  const fallbackDeadlineMs = fallbackStartMs > 0 ? fallbackStartMs + (Number(selectedExam?.durationminutes || 0) + sessionExtensionMinutes) * 60000 : 0;
  const effectiveDeadlineMs = Number.isFinite(deadlineMs) && deadlineMs > 0 ? deadlineMs : fallbackDeadlineMs;
  const sessionDeadlineExpired = isExamRunning && effectiveDeadlineMs > 0 && clock.getTime() >= effectiveDeadlineMs;
  const sessionModeLocked = !isExamRunning || sessionDeadlineExpired;
  const sessionRemainingMs = isExamRunning && effectiveDeadlineMs > 0 ? Math.max(0, effectiveDeadlineMs - clock.getTime()) : 0;
  const sessionSeconds = Math.ceil(sessionRemainingMs / 1000);
  const sessionTimerText = `${String(Math.floor(sessionSeconds / 3600)).padStart(2, "0")}:${String(Math.floor((sessionSeconds % 3600) / 60)).padStart(2, "0")}:${String(sessionSeconds % 60).padStart(2, "0")}`;
  const automaticSessionEndEnabled = stopMode === "AUTOMATIC" || stopMode === "BOTH";
  const autoEndTriggeredRef = useRef(new Set());
  useEffect(() => {
    if (sessionModeLocked && stopModeOpen) setStopModeOpen(false);
  }, [sessionModeLocked, stopModeOpen]);
  const canStartExam = !isExamRunning && !isExamStopped && (!isExamCompleted || isMultiSessionExam);

  const pendingRequestsCount = useMemo(
    () =>
      reentryRequests.filter(
        (r) => String(r.status).toUpperCase() === "PENDING",
      ).length,
    [reentryRequests],
  );
  const pendingRequestCountsByExam = useMemo(() => {
    const counts = {};
    for (const request of reentryRequests) {
      if (String(request.status).toUpperCase() !== "PENDING") continue;
      if (!request.examid) continue;
      const examId = String(request.examid);
      counts[examId] = Number(counts[examId] || 0) + 1;
    }
    return counts;
  }, [reentryRequests]);

  useEffect(() => {
    if (!accessToken) return;
    axios.get(`${API}/api/projects/me`, { headers })
      .then((response) => setMappedProjects(Array.isArray(response.data) ? response.data.map(normalizeProject).filter(Boolean) : []))
      .catch(() => setMappedProjects([]));
  }, [accessToken, headers]);
  useEffect(() => {
    if (!projectDropdownOpen) return undefined;
    const closeOnOutside = (event) => {
      if (!projectDropdownRef.current?.contains(event.target)) setProjectDropdownOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setProjectDropdownOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [projectDropdownOpen]);

  const loadExams = useCallback(async () => {
    setLoadingExams(true);
    try {
      const res = await axios.get(`${API}/api/exams`, { headers });
      const rows = Array.isArray(res.data) ? res.data.map(normalizeExam) : [];
      setExams(rows);
      // Keep the selected exam stable while Create/Assign screens are open.
      if (view === "monitor" && selectedExamId) {
        const latest = rows.find((x) => x.examid === selectedExamId);
        if (latest) setSelectedExam(latest);
      }
    } catch (e) {
      console.error("loadExams:", e.message);
    } finally {
      setLoadingExams(false);
    }
  }, [headers, selectedExamId, view]);

  const loadExamById = useCallback(
    async (examId) => {
      if (!examId) return null;
      try {
        const res = await axios.get(`${API}/api/exams/${examId}`, { headers });
        const normalized = normalizeExam(res.data);
        setSelectedExam(normalized);
        setExams((prev) =>
          prev.map((e) => (e.examid === examId ? normalized : e)),
        );
        return normalized;
      } catch (e) {
        console.error("loadExamById:", e.message);
        return null;
      }
    },
    [headers],
  );

  const loadCandidates = useCallback(
    async (examId) => {
      if (!examId) return;
      try {
        const res = await axios.get(`${API}/api/exams/${examId}/assessments`, {
          headers,
        });
        setCandidates(
          Array.isArray(res.data) ? res.data.map(normalizeCandidate) : [],
        );
      } catch (e) {
        console.error("loadCandidates:", e.message);
      }
    },
    [headers],
  );

  const loadAttendance = useCallback(async (examId) => { if (!examId) return; setAttendanceLoading(true); setAttendanceError(""); try { const response = await axios.get(`${API}/api/exams/${examId}/attendance`, { headers }); setAttendanceData(response.data || null); } catch (error) { setAttendanceError(error?.response?.data?.detail || error?.message || "Attendance could not be loaded."); } finally { setAttendanceLoading(false); } }, [headers]);
  const loadCandidateIdentityReference = useCallback(async (assessmentId) => {
    if (!assessmentId) return null;
    setCandidateIdentityLoading(true);
    setCandidateIdentityError("");
    setCandidateIdentityReference(null);
    try {
      const response = await axios.get(`${API}/api/assessments/${assessmentId}/identity-reference`, { headers });
      const data = response.data || {};
      const reference = {
        ...data,
        imageUrl: identityImageSource(data),
        capturedAt: data.captured_at || data.capturedat || null,
      };
      setCandidateIdentityReference(reference);
      return reference;
    } catch (error) {
      if (error?.response?.status !== 404) setCandidateIdentityError(error?.response?.data?.detail || error?.message || "Identity reference could not be loaded.");
      return null;
    } finally { setCandidateIdentityLoading(false); }
  }, [headers]);

  const loadMonitoringEvents = useCallback(
    async (candidateId, examId, { silent = false } = {}) => {
      if (!candidateId || !examId) return null;
      if (!silent) setEventsLoading(true);
      try {
        const res = await axios.get(
          `${API}/api/violations/${examId}/${candidateId}/events`,
          { headers },
        );
        const data = res.data || {};
        const warnings = Array.isArray(data.warnings) ? data.warnings : [];
        const violationsList = Array.isArray(data.violations)
          ? data.violations
          : [];

        setWarningEvents(warnings);
        setViolationEvents(violationsList);
        setViolations(violationsList);

        setCandidates((previous) =>
          previous.map((candidate) =>
            String(candidate.candidateid) === String(candidateId)
              ? {
                  ...candidate,
                  warningcount:
                    data.warningcount ?? data.warning_count ?? warnings.length,
                  violationcount:
                    data.violationcount ??
                    data.violation_count ??
                    violationsList.length,
                  credibilityscore:
                    data.credibilityscore ??
                    data.credibility_score ??
                    candidate.credibilityscore,
                }
              : candidate,
          ),
        );

        setSelectedCandidate((previous) =>
          previous && String(previous.candidateid) === String(candidateId)
            ? {
                ...previous,
                warningcount:
                  data.warningcount ?? data.warning_count ?? warnings.length,
                violationcount:
                  data.violationcount ??
                  data.violation_count ??
                  violationsList.length,
                credibilityscore:
                  data.credibilityscore ??
                  data.credibility_score ??
                  previous.credibilityscore,
              }
            : previous,
        );

        return data;
      } catch (error) {
        console.error("loadMonitoringEvents:", error.message);
        setWarningEvents([]);
        setViolationEvents([]);
        setViolations([]);
        return null;
      } finally {
        if (!silent) setEventsLoading(false);
      }
    },
    [headers],
  );

  const loadViolations = useCallback(
    async (candidateId, examId) =>
      loadMonitoringEvents(candidateId, examId),
    [loadMonitoringEvents],
  );

  const openViolationEvidence = useCallback(
    async (event) => {
      const violationId = event?.violationid ?? event?.violation_id;
      if (!violationId) return;

      setEvidenceModalOpen(true);
      setEvidenceLoading(true);
      setEvidenceError("");
      setSelectedEvidence({ ...event });

      try {
        const response = await axios.get(
          `${API}/api/violations/${violationId}/evidence`,
          { headers },
        );
        setSelectedEvidence({ ...event, ...(response.data || {}) });
      } catch (error) {
        setEvidenceError(
          error?.response?.data?.detail ||
            error?.message ||
            "Evidence could not be loaded.",
        );
      } finally {
        setEvidenceLoading(false);
      }
    },
    [headers],
  );

  const dismissViolation = useCallback(async () => {
    const violation = dismissViolationModal;
    const violationId = String(violation?.violationid ?? violation?.violation_id ?? "").trim();
    const trimmedReason = String(dismissViolationReason || "").trim();
    if (!violationId || !trimmedReason) return;
    setDismissingViolationId(violationId);
    try {
      const response = await axios.patch(
        `${API}/api/violations/${encodeURIComponent(violationId)}/review`,
        { status: "REJECTED", reason: trimmedReason },
        { headers },
      );
      const assessment = normalizeCandidate(response.data?.assessment || {});
      if (assessment?.assessmentid) {
        setCandidates((current) =>
          current.map((item) =>
            item.assessmentid === assessment.assessmentid
              ? {
                  ...item,
                  ...assessment,
                  candidatename: item.candidatename,
                  candidateemail: item.candidateemail,
                }
              : item,
          ),
        );
        setSelectedCandidate((current) =>
          current?.assessmentid === assessment.assessmentid
            ? {
                ...current,
                ...assessment,
                candidatename: current.candidatename,
                candidateemail: current.candidateemail,
              }
            : current,
        );
      }
      if (selectedCandidate?.candidateid && selectedExamId) {
        await loadMonitoringEvents(selectedCandidate.candidateid, selectedExamId);
      }
      setDismissViolationModal(null);
      setDismissViolationReason("False positive");
      setActionMsg("Violation dismissed and candidate count updated");
      window.setTimeout(() => setActionMsg(""), 4000);
    } catch (error) {
      const detail =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        error?.message ||
        "Violation could not be dismissed";
      setActionMsg(detail);
      window.setTimeout(() => setActionMsg(""), 4500);
    } finally {
      setDismissingViolationId(null);
    }
  }, [
    dismissViolationModal,
    dismissViolationReason,
    headers,
    loadMonitoringEvents,
    selectedCandidate?.candidateid,
    selectedExamId,
  ]);

  const openReportViolationEvidence = useCallback(async (violation, candidateRow) => {
    const violationId = violation?.violationid ?? violation?.violation_id;
    if (!violationId) {
      setActionMsg("Image proof is unavailable because this report item has no violation ID.");
      window.setTimeout(() => setActionMsg(""), 4500);
      return;
    }
    setEvidenceModalOpen(true);
    setEvidenceLoading(true);
    setEvidenceError("");
    setSelectedEvidence({ ...violation, detail: violation?.type || violation?.detail || "Monitoring violation", candidate_name: candidateRow?.candidatename });
    try {
      const response = await axios.get(`${API}/api/violations/${violationId}/evidence`, { headers });
      setSelectedEvidence({ ...violation, candidate_name: candidateRow?.candidatename, ...(response.data || {}) });
    } catch (error) {
      setEvidenceError(error?.response?.data?.detail || error?.message || "Image proof could not be loaded.");
    } finally {
      setEvidenceLoading(false);
    }
  }, [headers]);
  const loadReentryRequests = useCallback(
    async (examIdArg) => {
      const examId = examIdArg ?? selectedExamId;
      if (!examId) {
        setReentryRequests([]);
        return [];
      }
      try {
        const res = await axios.get(
          `${API}/api/requests/exam/${examId}/pending`,
          { headers },
        );
        const rows = Array.isArray(res.data)
          ? res.data.map(normalizeRequest)
          : [];
        setReentryRequests(rows);
        return rows;
      } catch (e) {
        console.error("loadReentryRequests:", e.message);
        setReentryRequests([]);
        return [];
      }
    },
    [selectedExamId, headers],
  );

  useEffect(() => {
    // Only the list view owns the exam-list refresh.
    if (view !== "list") return;
    loadExams();
  }, [view, loadExams, refreshTick]);
  useEffect(() => {
    if (view !== "list" || exams.length === 0) return;

    let cancelled = false;
    const loadListRequestBadges = async () => {
      try {
        const responses = await Promise.all(
          exams
            .filter((exam) => exam?.examid)
            .map((exam) =>
              axios
                .get(`${API}/api/requests/exam/${exam.examid}/pending`, { headers })
                .then((response) =>
                  (Array.isArray(response.data) ? response.data : []).map(normalizeRequest),
                )
                .catch(() => []),
            ),
        );
        if (!cancelled) setReentryRequests(responses.flat().filter(Boolean));
      } catch (error) {
        console.error("loadListRequestBadges:", error.message);
      }
    };

    loadListRequestBadges();
    return () => {
      cancelled = true;
    };
  }, [view, exams, headers]);

  useEffect(() => {
    if (view !== "monitor" || !selectedExamId) return;
    // One initial snapshot only. All later changes arrive through Socket.IO.
    loadExamById(selectedExamId);
    loadCandidates(selectedExamId);
    loadReentryRequests(selectedExamId);
    loadAttendance(selectedExamId);
  }, [view, selectedExamId, loadExamById, loadCandidates, loadReentryRequests, loadAttendance]);

  useEffect(() => { if (view !== "monitor" || monitorTab !== "attendance" || !selectedExamId) return undefined; void loadAttendance(selectedExamId); const timer = window.setInterval(() => void loadAttendance(selectedExamId), 5000); return () => window.clearInterval(timer); }, [view, monitorTab, selectedExamId, loadAttendance]);
  useEffect(() => {
    if (!socket) return;

    const onExamCreated = (payload) => {
      const next = normalizeExam(payload?.exam || payload);
      if (!next?.examid) return;
      setExams((previous) =>
        previous.some((item) => item.examid === next.examid)
          ? previous.map((item) =>
              item.examid === next.examid ? { ...item, ...next } : item,
            )
          : [next, ...previous],
      );
    };

    const onExamUpdated = (payload) => {
      const next = normalizeExam(payload?.exam || payload);
      if (!next?.examid) return;
      setExams((previous) =>
        previous.map((item) =>
          item.examid === next.examid ? { ...item, ...next } : item,
        ),
      );
      if (view === "monitor" && next.examid === selectedExamId) {
        setSelectedExam((previous) => ({ ...(previous || {}), ...next }));
      }
    };

    const onCandidateUpdate = (payload) => {
      const candidateId = payload?.candidateid ?? payload?.candidate_id;
      if (!candidateId) return;
      setLiveData((previous) => ({
        ...previous,
        [candidateId]: { ...(previous[candidateId] || {}), ...payload },
      }));
    };

    const onAssessmentUpdated = (payload) => {
      const next = normalizeCandidate(payload?.assessment || payload);
      const payloadExamId = payload?.examid ?? payload?.exam_id ?? next?.examid;
      if (
        selectedExamId &&
        payloadExamId &&
        String(payloadExamId) !== String(selectedExamId)
      )
        return;
      if (!next?.assessmentid) return;
      setCandidates((previous) => {
        const exists = previous.some(
          (item) => item.assessmentid === next.assessmentid,
        );
        if (!exists) return [...previous, next];
        return previous.map((item) =>
          item.assessmentid === next.assessmentid
            ? {
                ...item,
                ...next,
                // Assessment events contain the exam name in `name`. Preserve the
                // candidate identity obtained from the initial assessment list.
                candidatename: next.candidatename || item.candidatename,
                candidateemail: next.candidateemail || item.candidateemail,
              }
            : item,
        );
      });
      setSelectedCandidate((previous) => {
        if (!previous || previous.assessmentid !== next.assessmentid) return previous;
        return {
          ...previous,
          ...next,
          candidatename: next.candidatename || previous.candidatename,
          candidateemail: next.candidateemail || previous.candidateemail,
        };
      });
    };

    const onAssessmentRemoved = (payload) => {
      const assessmentId = payload?.assessmentid ?? payload?.assessment_id;
      setCandidates((previous) =>
        previous.filter((item) => item.assessmentid !== assessmentId),
      );
    };

    const onRequestCreated = (payload) => {
      const next = normalizeRequest(payload?.request || payload);
      if (
        !next?.requestid ||
        (selectedExamId && next.examid !== selectedExamId)
      )
        return;
      setReentryRequests((previous) =>
        previous.some((item) => item.requestid === next.requestid)
          ? previous
          : [next, ...previous],
      );
    };

    const onRequestReviewed = (payload) => {
      const requestId = payload?.requestid ?? payload?.request_id;
      setReentryRequests((previous) =>
        previous.filter((item) => item.requestid !== requestId),
      );
      if (payload?.assessment) onAssessmentUpdated(payload.assessment);
    };

    const onViolationAlert = ({ candidate_id, candidateid, violation }) => {
      const candidateId = candidate_id ?? candidateid;
      if (!candidateId || !violation) return;

      setLiveData((previous) => {
        const current = previous[candidateId] || {};
        const recentEvents = [
          violation,
          ...(Array.isArray(current.recentEvents) ? current.recentEvents : []),
        ].slice(0, 100);

        return {
          ...previous,
          [candidateId]: {
            ...current,
            latestViolation: violation,
            recentEvents,
          },
        };
      });

      if (selectedExamId) void loadCandidates(selectedExamId);
      if (String(selectedCandidate?.candidateid || "") === String(candidateId)) {
        void loadMonitoringEvents(candidateId, selectedExamId);
      }
    };

      const onViolationDismissed = (payload) => {
        const candidateId = payload?.candidateid ?? payload?.candidate_id;
        const assessment = payload?.assessment;
        if (assessment) onAssessmentUpdated(assessment);
        if (candidateId && String(selectedCandidate?.candidateid || "") === String(candidateId)) {
          void loadMonitoringEvents(candidateId, selectedExamId);
        }
      };
    const joinSelectedExamRoom = () => {
      if (!socket.connected || view !== "monitor" || !selectedExamId) return;
      socket.emit("join_exam", { examid: selectedExamId, role: "Examiner" });
    };

    const handleReconnect = () => {
      joinSelectedExamRoom();
      if (view === "monitor" && selectedExamId) {
        void Promise.all([
          loadCandidates(selectedExamId),
          loadExamById(selectedExamId),
          loadReentryRequests(selectedExamId),
        ]);
      } else {
        void loadExams();
      }
    };

    joinSelectedExamRoom();

    socket.on("connect", handleReconnect);
    socket.on("exam_created", onExamCreated);
    socket.on("exam_updated", onExamUpdated);
    socket.on("candidate_update", onCandidateUpdate);
    socket.on("assessment_created", onAssessmentUpdated);
    socket.on("assessment_updated", onAssessmentUpdated);
    socket.on("assessment_removed", onAssessmentRemoved);
    socket.on("request_created", onRequestCreated);
    socket.on("request_reviewed", onRequestReviewed);
    socket.on("violation_alert", onViolationAlert);
    socket.on("violationalert", onViolationAlert);
    socket.on("violation_dismissed", onViolationDismissed);

    return () => {
      socket.off("connect", handleReconnect);
      socket.off("exam_created", onExamCreated);
      socket.off("exam_updated", onExamUpdated);
      socket.off("candidate_update", onCandidateUpdate);
      socket.off("assessment_created", onAssessmentUpdated);
      socket.off("assessment_updated", onAssessmentUpdated);
      socket.off("assessment_removed", onAssessmentRemoved);
      socket.off("request_created", onRequestCreated);
      socket.off("request_reviewed", onRequestReviewed);
      socket.off("violation_alert", onViolationAlert);
      socket.off("violationalert", onViolationAlert);
      socket.off("violation_dismissed", onViolationDismissed);
    };
  }, [
    socket,
    view,
    selectedExamId,
    loadCandidates,
    loadExamById,
    loadReentryRequests,
    loadExams,
    loadViolations,
    loadMonitoringEvents,
    selectedCandidate?.candidateid,
  ]);

  useEffect(() => {
    if (
      !socket ||
      view !== "monitor" ||
      !selectedExamId ||
      candidates.length === 0
    ) {
      return undefined;
    }

    const privateRoomPayloads = candidates
      .filter((candidate) => candidate?.candidateid)
      .map((candidate) => ({
        examid: selectedExamId,
        assessmentid: candidate.assessmentid || undefined,
        candidateid: candidate.candidateid,
        conversationtype: "PRIVATE",
      }));

    const generalRoomPayload = { examid: selectedExamId, conversationtype: "GENERAL" };

    const joinPrivateRooms = () => {
      socket.emit("chat_join", generalRoomPayload);
      privateRoomPayloads.forEach((payload) => {
        socket.emit("chat_join", payload);
      });
    };

    const onPrivateMessageCreated = (incoming) => {
      const conversationType = String(
        incoming?.conversationtype || incoming?.conversation_type || "",
      ).toUpperCase();
      const messageExamId = incoming?.examid || incoming?.exam_id;
      const candidateId = incoming?.candidateid || incoming?.candidate_id;
      const senderRole = String(
        incoming?.senderrole || incoming?.sender_role || "",
      ).toLowerCase();

      if (String(messageExamId) !== String(selectedExamId)) return;
      if (senderRole !== "candidate") return;

      if (conversationType === "GENERAL") {
        if (!chatOpen) setUnreadCommonMessages((current) => Number(current || 0) + 1);
        return;
      }

      if (conversationType !== "PRIVATE" || !candidateId) return;

      const currentlyReading =
        chatOpen &&
        String(selectedCandidate?.candidateid || "") === String(candidateId);

      if (currentlyReading) return;

      setUnreadPrivateMessages((current) => ({
        ...current,
        [String(candidateId)]: Number(current[String(candidateId)] || 0) + 1,
      }));
    };

    if (socket.connected) joinPrivateRooms();
    socket.on("connect", joinPrivateRooms);
    socket.on("chat_message_created", onPrivateMessageCreated);

    return () => {
      socket.off("connect", joinPrivateRooms);
      socket.off("chat_message_created", onPrivateMessageCreated);
      if (socket.connected) {
        privateRoomPayloads.forEach((payload) => {
          socket.emit("chat_leave", payload);
        });
      }
    };
  }, [
    socket,
    view,
    selectedExamId,
    candidates,
    chatOpen,
    selectedCandidate?.candidateid,
  ]);

  useEffect(() => {
    if (view !== "monitor" || monitorTab !== "grid" || !selectedExamId || !selectedCandidate?.candidateid) return undefined;
    const candidateId = selectedCandidate.candidateid;
    const syncMonitoringEvents = () => {
      void loadMonitoringEvents(candidateId, selectedExamId, { silent: true });
    };
    syncMonitoringEvents();
    const timer = window.setInterval(syncMonitoringEvents, 1000);
    return () => window.clearInterval(timer);
  }, [view, monitorTab, selectedExamId, selectedCandidate?.candidateid, loadMonitoringEvents]);

  useEffect(() => {
    if (!chatOpen || !selectedCandidate?.candidateid) return;

    const candidateId = String(selectedCandidate.candidateid);
    setUnreadPrivateMessages((current) => {
      if (!current[candidateId]) return current;
      const next = { ...current };
      delete next[candidateId];
      return next;
    });
    setUnreadCommonMessages(0);
  }, [chatOpen, selectedCandidate?.candidateid]);

  const openCumulativeReport = useCallback(async (exam) => {
    const normalized = normalizeExam(exam);
    if (!normalized?.examid) return;
    setSelectedExam(normalized);
    setView("report");
    setReportLoading(true);
    setReportError("");
    setReportSearch("");
    setReportStatus("ALL");
    setExpandedReportCandidates({});
    try {
      const response = await axios.get(`${API}/api/exams/${normalized.examid}/cumulative-report`, { headers });
      const data = response.data || {};
      setReportData({
        ...data,
        exam: normalizeExam(data.exam || normalized),
        candidates: Array.isArray(data.candidates) ? data.candidates.map(normalizeReportCandidate) : [],
      });
    } catch (error) {
      setReportData(null);
      setReportError(error?.response?.data?.detail || error?.message || "Cumulative report could not be loaded.");
    } finally {
      setReportLoading(false);
    }
  }, [headers]);
  const shareIndividualReport = useCallback(async () => {
    if (!shareReportCandidate?.assessmentid || !reportData?.exam?.examid) return;
    setShareReportWorking(true);
    try {
      const response = await axios.post(`${API}/api/exams/${reportData.exam.examid}/assessments/${shareReportCandidate.assessmentid}/share-report`, {}, { headers });
      const sharedAt = response.data?.shared_at || new Date().toISOString();
      const shareId = response.data?.share_id || null;
      setReportData((current) => current ? { ...current, candidates: (current.candidates || []).map((candidate) => candidate.assessmentid === shareReportCandidate.assessmentid ? { ...candidate, reportshared: true, report_shared: true, reportsharedat: sharedAt, report_shared_at: sharedAt, reportshareid: shareId, report_share_id: shareId } : candidate) } : current);
      setActionMsg(response.data?.message || "Report shared securely with the candidate");
      setShareReportCandidate(null);
      window.setTimeout(() => setActionMsg(""), 4000);
    } catch (error) {
      setActionMsg(error?.response?.data?.detail || error?.message || "Report sharing failed");
      window.setTimeout(() => setActionMsg(""), 5000);
    } finally { setShareReportWorking(false); }
  }, [shareReportCandidate, reportData, headers]);
  const openMonitor = async (exam) => {
    const normalized = normalizeExam(exam);
    setSelectedExam(normalized);
    setSelectedCandidate(null);
    setViolations([]);
    setWarningEvents([]);
    setViolationEvents([]);
    setCandidateEventTab("warnings");
    setSelectedEvidence(null);
    setEvidenceModalOpen(false);
    setLiveData({});
    setAttendanceData(null);
    setReentryRequests([]);
    setCandidateSearch("");
    setLiveCategoryFilter("ONLINE");
    setChatOpen(false);
    setUnreadPrivateMessages({});
    setView("monitor");
    setMonitorTab("grid");
    const [requests] = await Promise.all([
      loadReentryRequests(normalized?.examid),
      loadExamById(normalized?.examid),
      loadCandidates(normalized?.examid),
      loadAttendance(normalized?.examid),
    ]);
    const hasPending =
      Array.isArray(requests) &&
      requests.some((r) => String(r.status).toUpperCase() === "PENDING");
    setMonitorTab(hasPending ? "requests" : "grid");
  };

  useEffect(() => {
    if (!socket || !selectedExamId || candidates.length === 0) return undefined;

    const requestMissingStreams = (force = false) => {
      if (!socket.connected) return;

      candidates.forEach((candidate) => {
        const candidateId = candidate?.candidateid;
        if (!candidateId) return;
        const status = normalizeStatusKey(candidate?.status);
        const finalStatus = normalizeStatusKey(candidate?.finalstatus ?? candidate?.final_status);
        const finalizedReason = normalizeStatusKey(candidate?.finalizedreason ?? candidate?.finalized_reason);
        const violationCount = Number(candidate?.violationcount ?? candidate?.violation_count ?? 0) || 0;
        const violationLimit = Math.max(1, Number(selectedExam?.violationthreshold ?? selectedExam?.violation_threshold ?? 10) || 10);
        const activeAfterReentry =
          ["ACTIVE", "RUNNING", "REENTRYAPPROVED", "REENTRY_APPROVED"].includes(status) ||
          ["ACTIVE", "RUNNING", "REENTRYAPPROVED", "REENTRY_APPROVED"].includes(finalStatus);
        const terminalCandidate =
          !activeAfterReentry &&
          (Boolean(candidate?.thresholdreached ?? candidate?.threshold_reached) ||
            status === "LOCKED" ||
            finalStatus === "LOCKED" ||
            ["VIOLATIONTHRESHOLD", "VIOLATIONTHRESHOLDREACHED", "THRESHOLDREACHED"].includes(finalizedReason) ||
            violationCount >= violationLimit ||
            Boolean(candidate?.isfinalized ?? candidate?.is_finalized) ||
            ["COMPLETED", "TERMINATED"].includes(status) ||
            ["COMPLETED", "TERMINATED"].includes(finalStatus));
        if (terminalCandidate) return;

        const key = String(candidateId);
        const stream = candidateCameraStreams[key];
        const connectionState = candidateCameraStates[key];
        const hasLiveVideo = Boolean(
          stream
            ?.getVideoTracks?.()
            .some((track) => track.readyState === "live"),
        );
        const connectionInProgress = [
          "requesting",
          "connecting",
          "connected",
          "completed",
        ].includes(connectionState);

        if (!hasLiveVideo && (!connectionInProgress || force)) {
          requestCandidateCamera(
            candidateId,
            candidate.assessmentid,
            force,
          );
        }
      });
    };

    const initialTimer = window.setTimeout(
      () => requestMissingStreams(false),
      300,
    );
    const recoveryTimer = window.setTimeout(
      () => requestMissingStreams(true),
      2200,
    );
    const handleSocketConnect = () => {
      window.setTimeout(() => requestMissingStreams(true), 300);
    };

    socket.on("connect", handleSocketConnect);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearTimeout(recoveryTimer);
      socket.off("connect", handleSocketConnect);
    };
  }, [
    socket,
    selectedExamId,
    candidates,
    candidateCameraStreams,
    candidateCameraStates,
    requestCandidateCamera,
    selectedExam?.violationthreshold,
  ]);
  const extendSessionTime = async (minutes) => {
    if (!isExamRunning) { setExtendTimeOpen(false); setActionMsg("The session is no longer running. Time can no longer be extended."); setTimeout(() => setActionMsg(""), 4500); return; }
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1) { setActionMsg("Enter a positive whole number of minutes."); setTimeout(() => setActionMsg(""), 3500); return; }
    setExtendTimeSaving(true);
    try {
      const response = await axios.patch(`${API}/api/exams/${selectedExamId}/extend-time`, { minutes: value }, { headers });
      const updated = normalizeExam(response.data?.exam ?? response.data);
      setSelectedExam((previous) => ({ ...(previous || {}), ...updated }));
      setExams((previous) => previous.map((item) => item.examid === updated.examid ? { ...item, ...updated } : item));
      setActionMsg(`${value} minute${value === 1 ? "" : "s"} added to the current session`);
      setTimeout(() => setActionMsg(""), 3500); setExtendTimeInput(""); setExtendTimeOpen(false);
    } catch (error) { const message = error?.response?.data?.detail || error?.message || "Time extension failed."; setActionMsg(`Time extension failed: ${message}`); setTimeout(() => setActionMsg(""), 4500); }
    finally { setExtendTimeSaving(false); }
  };
  const reduceSessionTime = async (minutes) => {
    if (!isExamRunning) { setExtendTimeOpen(false); setActionMsg("The session is no longer running. Time can no longer be reduced."); setTimeout(() => setActionMsg(""), 4500); return; }
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1) { setActionMsg("Enter a positive whole number of minutes."); setTimeout(() => setActionMsg(""), 3500); return; }
    if (value * 60000 >= sessionRemainingMs) { setActionMsg("Cannot reduce more time than the session currently has remaining."); setTimeout(() => setActionMsg(""), 4500); return; }
    setReduceTimeSaving(true);
    try {
      const response = await axios.patch(`${API}/api/exams/${selectedExamId}/reduce-time`, { minutes: value }, { headers });
      const updated = normalizeExam(response.data?.exam ?? response.data);
      setSelectedExam((previous) => ({ ...(previous || {}), ...updated }));
      setExams((previous) => previous.map((item) => item.examid === updated.examid ? { ...item, ...updated } : item));
      setActionMsg(`${value} minute${value === 1 ? "" : "s"} reduced from the current session`);
      setTimeout(() => setActionMsg(""), 3500); setReduceTimeInput(""); setExtendTimeOpen(false);
    } catch (error) { const message = error?.response?.data?.detail || error?.message || "Time reduction failed."; setActionMsg(`Time reduction failed: ${message}`); setTimeout(() => setActionMsg(""), 4500); }
    finally { setReduceTimeSaving(false); }
  };
  const showStopModeLockedMessage = () => {
    setStopModeOpen(false);
    setActionMsg(sessionDeadlineExpired
      ? "Session time has ended. The ending mode can no longer be changed."
      : "The session is no longer running. The ending mode cannot be changed.");
    setTimeout(() => setActionMsg(""), 4500);
  };
  const updateStopMode = async (nextMode) => {
    if (sessionModeLocked) { showStopModeLockedMessage(); return; }
    if (!selectedExamId || stopModeSaving || nextMode === stopMode) return;
    setStopModeSaving(true);
    try {
      const response = await axios.patch(`${API}/api/exams/${selectedExamId}/stop-mode`, { stop_mode: nextMode }, { headers });
      const updatedExam = normalizeExam(response.data?.exam ?? response.data);
      if (updatedExam?.examid) {
        setSelectedExam((previous) => ({ ...(previous || {}), ...updatedExam }));
        setExams((previous) => previous.map((item) => item.examid === updatedExam.examid ? { ...item, ...updatedExam } : item));
      }
      const label = nextMode === "BOTH" ? "Manual or Automatic" : nextMode.charAt(0) + nextMode.slice(1).toLowerCase();
      setActionMsg(`Session ending changed to ${label}`);
      setTimeout(() => setActionMsg(""), 3000);
      setStopModeOpen(false);
    } catch (error) {
      const message = error?.response?.data?.detail || error?.message || "Stop mode update failed.";
      setActionMsg(`Stop mode update failed: ${message}`);
      setTimeout(() => setActionMsg(""), 4000);
    } finally { setStopModeSaving(false); }
  };
  const saveViolationThreshold = async () => {
    if (!selectedExamId || thresholdSaving || isExamEnded) return;
    const value = Number(thresholdInput);
    if (!Number.isInteger(value) || value < 1) {
      setThresholdError("Violation threshold must be a whole number of at least 1.");
      return;
    }
    setThresholdSaving(true);
    setThresholdError("");
    try {
      const response = await axios.patch(
        `${API}/api/exams/${selectedExamId}/violation-threshold`,
        { violationthreshold: value },
        { headers },
      );
      const updatedExam = normalizeExam(response.data?.exam ?? response.data);
      if (updatedExam?.examid) {
        setSelectedExam((previous) => ({ ...(previous || {}), ...updatedExam }));
        setExams((previous) =>
          previous.map((item) =>
            item.examid === updatedExam.examid ? { ...item, ...updatedExam } : item,
          ),
        );
      } else {
        await loadExamById(selectedExamId);
      }
      setThresholdInput(String(value));
      setThresholdEditing(false);
      setActionMsg(`Violation threshold updated to ${value}`);
      setTimeout(() => setActionMsg(""), 3000);
    } catch (error) {
      const message = error?.response?.data?.detail || error?.message || "Threshold update failed.";
      setThresholdError(message);
      setActionMsg(`Threshold update failed: ${message}`);
      setTimeout(() => setActionMsg(""), 4000);
    } finally {
      setThresholdSaving(false);
    }
  };



  const startExam = async () => {
    if (!selectedExamId || startingExam || !canStartExam) return;
    setStartingExam(true);
    setTransition({
      variant: "start",
      title: isMultiSessionExam && isExamCompleted ? "Starting the next session" : "Starting the exam",
      subtitle: "Going live for eligible candidates...",
    });
    try {
      await axios.patch(
        `${API}/api/exams/${selectedExamId}/start`,
        {},
        { headers },
      );
      if (socket) socket.emit("start_exam", { exam_id: selectedExamId });
      await Promise.all([
        loadExamById(selectedExamId),
        loadCandidates(selectedExamId),
        loadReentryRequests(selectedExamId),
        loadAttendance(selectedExamId),
      ]);
      setRefreshTick((v) => v + 1);
      await new Promise((r) => setTimeout(r, 900));
      setActionMsg(isMultiSessionExam ? "Multi-session exam is now running" : "Exam is now running");
      setTimeout(() => setActionMsg(""), 5000);
    } catch (e) {
      setActionMsg(
        `Could not start the exam: ${e.response?.data?.detail || e.message}`,
      );
      setTimeout(() => setActionMsg(""), 5000);
    } finally {
      setTransition(null);
      setStartingExam(false);
    }
  };

  const performEndExam = async () => {
    if (!selectedExamId || endingExam || isExamCompleted) return;
    setEndingExam(true);
    setConfirmEndOpen(false);
    setTransition({
      variant: "end",
      title: isMultiSessionExam ? "Ending the current session" : "Ending the exam",
      subtitle: "Closing all active candidate sessions...",
    });
    try {
      await axios.patch(
        `${API}/api/exams/${selectedExamId}/end`,
        {},
        { headers },
      );
      await Promise.all([
        loadExamById(selectedExamId),
        loadCandidates(selectedExamId),
        loadReentryRequests(selectedExamId),
        loadAttendance(selectedExamId),
      ]);
      setRefreshTick((v) => v + 1);
      await new Promise((r) => setTimeout(r, 900));
      setActionMsg(isMultiSessionExam ? "Current session ended successfully" : "Exam ended successfully");
      setTimeout(() => setActionMsg(""), 5000);
    } catch (e) {
      setActionMsg(
        `Could not end the exam: ${e.response?.data?.detail || e.message}`,
      );
      setTimeout(() => setActionMsg(""), 5000);
    } finally {
      setTransition(null);
      setEndingExam(false);
    }
  };

  const performStopExam = async () => {
    if (!selectedExamId || stoppingExam || !isMultiSessionExam || isExamStopped) return;
    setStoppingExam(true);
    setConfirmStopOpen(false);
    setTransition({ variant: "end", title: "Stopping the exam", subtitle: "Permanently closing this multi-session exam..." });
    try {
      await axios.patch(`${API}/api/exams/${selectedExamId}/stop`, {}, { headers });
      await Promise.all([loadExamById(selectedExamId), loadCandidates(selectedExamId), loadReentryRequests(selectedExamId), loadAttendance(selectedExamId)]);
      setRefreshTick((value) => value + 1);
      setActionMsg("Multi-session exam permanently stopped");
      setTimeout(() => setActionMsg(""), 5000);
    } catch (error) {
      setActionMsg(`Could not stop the exam: ${error.response?.data?.detail || error.message}`);
      setTimeout(() => setActionMsg(""), 5000);
    } finally {
      setTransition(null);
      setStoppingExam(false);
    }
  };

  const triggerAutomaticExamEnd = useCallback(
    async (targetExam, deadlineKey) => {
      const targetExamId = targetExam?.examid ?? targetExam?.exam_id;
      if (!targetExamId || !accessToken) return;
      const key = `${targetExamId}:${deadlineKey || "expired"}`;
      if (autoEndTriggeredRef.current.has(key)) return;
      autoEndTriggeredRef.current.add(key);

      const targetIsMulti =
        String(targetExam?.examtype ?? targetExam?.exam_type ?? "").toUpperCase() ===
        "MULTI_SESSION";

      try {
        try {
          await axios.patch(
            `${API}/api/exams/${targetExamId}/auto-end`,
            {},
            { headers },
          );
        } catch (autoErr) {
          if ([403, 404, 405].includes(autoErr?.response?.status)) {
            await axios.patch(
              `${API}/api/exams/${targetExamId}/end`,
              {},
              { headers },
            );
          } else {
            throw autoErr;
          }
        }

        if (view === "monitor" && String(targetExamId) === String(selectedExamId)) {
          await Promise.all([
            loadExamById(selectedExamId),
            loadCandidates(selectedExamId),
            loadReentryRequests(selectedExamId),
            loadAttendance(selectedExamId),
          ]);
          setActionMsg(
            targetIsMulti
              ? "Session time expired — current session ended automatically"
              : "Time expired — assessment completed automatically",
          );
          setTimeout(() => setActionMsg(""), 5000);
        } else {
          await loadExams();
        }
        setRefreshTick((v) => v + 1);
      } catch (error) {
        autoEndTriggeredRef.current.delete(key);
        console.error("Automatic session end failed:", error);
      }
    },
    [
      accessToken,
      headers,
      view,
      selectedExamId,
      loadExamById,
      loadCandidates,
      loadReentryRequests,
      loadAttendance,
      loadExams,
    ],
  );

  // Automatically complete/end the active monitor exam when Automatic / Manual+Auto stop mode reaches 00:00:00
  useEffect(() => {
    if (
      view !== "monitor" ||
      !selectedExamId ||
      !isExamRunning ||
      !automaticSessionEndEnabled ||
      !sessionDeadlineExpired ||
      endingExam
    ) {
      return;
    }
    void triggerAutomaticExamEnd(selectedExam, effectiveDeadlineMs);
  }, [
    view,
    selectedExamId,
    selectedExam,
    isExamRunning,
    automaticSessionEndEnabled,
    sessionDeadlineExpired,
    endingExam,
    effectiveDeadlineMs,
    triggerAutomaticExamEnd,
  ]);

  // Also automatically complete any expired RUNNING exam with Automatic / Manual+Auto stop mode on the list view
  useEffect(() => {
    if (view !== "list" || !exams.length || !accessToken) return;
    const nowMs = clock.getTime();
    for (const examItem of exams) {
      if (String(examItem?.status || "").toUpperCase() !== "RUNNING") continue;
      const mode = String(examItem?.stopmode ?? examItem?.stop_mode ?? "BOTH").toUpperCase();
      if (mode !== "AUTOMATIC" && mode !== "BOTH") continue;
      const extMin = Number(examItem?.timeextensionminutes ?? 0) || 0;
      const dlMs = parseServerDateMs(examItem?.sessiondeadlineat ?? examItem?.session_deadline_at);
      const stMs = parseServerDateMs(examItem?.startedat ?? examItem?.started_at);
      const fbDlMs = stMs > 0 ? stMs + (Number(examItem?.durationminutes || 0) + extMin) * 60000 : 0;
      const effDlMs = Number.isFinite(dlMs) && dlMs > 0 ? dlMs : fbDlMs;
      if (effDlMs > 0 && nowMs >= effDlMs) {
        void triggerAutomaticExamEnd(examItem, effDlMs);
      }
    }
  }, [view, exams, clock, accessToken, triggerAutomaticExamEnd]);
  const requestAction = (assessmentId, action) => {
    if (!assessmentId) return;
    const currentStatus = normalizeStatusKey(selectedCandidate?.status);
    if (action === "pause" && currentStatus !== "ACTIVE") {
      setActionMsg(currentStatus === "PAUSED" ? "Assessment is already paused" : "Only an active assessment can be paused");
      setTimeout(() => setActionMsg(""), 3500);
      return;
    }
    if (action === "resume" && currentStatus !== "PAUSED") {
      setActionMsg(currentStatus === "ACTIVE" ? "Assessment is already active" : "Only a paused assessment can be resumed");
      setTimeout(() => setActionMsg(""), 3500);
      return;
    }
    if (action === "terminate" && ["TERMINATED", "COMPLETED", "LOCKED"].includes(currentStatus)) {
      setActionMsg("Finalized assessment cannot be modified");
      setTimeout(() => setActionMsg(""), 3500);
      return;
    }
    setReasonText("");
    setReasonModal({ assessmentid: assessmentId, action });
  };

  const performAction = async () => {
    if (!reasonModal) return;
    const { assessmentid, action } = reasonModal;
    const reason = reasonText.trim();
    const requiredConfirmation =
      action === "pause"
        ? "pause"
        : action === "resume"
          ? "resume"
          : action === "terminate"
            ? "terminate"
            : null;
    if (!reason) return;
    if (requiredConfirmation && reason.toLowerCase() !== requiredConfirmation) return;
    setReasonWorking(true);
    try {
      await axios.post(
        `${API}/api/assessments/${assessmentid}/action`,
        { action, reason },
        { headers },
      );
      if (socket) {
        socket.emit("examiner_control", {
          exam_id: selectedExamId,
          examid: selectedExamId,
          assessment_id: assessmentid,
          assessmentid: assessmentid,
          candidate_id: selectedCandidate?.candidateid,
          candidateid: selectedCandidate?.candidateid,
          action,
          status: action === "terminate" ? "TERMINATED" : undefined,
        });
      }
      setActionMsg(
        `${action.charAt(0).toUpperCase() + action.slice(1)} applied`,
      );
      setTimeout(() => setActionMsg(""), 3000);
      await loadCandidates(selectedExamId);
      if (selectedCandidate?.candidateid)
        await loadViolations(selectedCandidate.candidateid, selectedExamId);
      await loadExamById(selectedExamId);
      await loadReentryRequests(selectedExamId);
      setReasonModal(null);
      setReasonText("");
    } catch (e) {
      setActionMsg(`Action failed: ${e.response?.data?.detail || e.message}`);
      setTimeout(() => setActionMsg(""), 4000);
    } finally {
      setReasonWorking(false);
    }
  };

  const sendBroadcast = () => {
    if (!broadcastMsg.trim() || !socket || !selectedExamId) return;
    socket.emit("broadcast_message", {
      exam_id: selectedExamId,
      examiner_id: user?.user_id ?? user?.userid,
      message: broadcastMsg.trim(),
    });
    setBroadcastMsg("");
    setActionMsg("Broadcast sent to all candidates");
    setTimeout(() => setActionMsg(""), 3000);
  };

  const goBack = () => {
    setView("list");
    setSelectedExam(null);
    setSelectedCandidate(null);
    setCandidates([]);
    setLiveData({});
    setViolations([]);
    setWarningEvents([]);
    setViolationEvents([]);
    setCandidateEventTab("warnings");
    setSelectedEvidence(null);
    setEvidenceModalOpen(false);
    setAttendanceData(null);
    setReentryRequests([]);
    setMonitorTab("grid");
    setUnreadPrivateMessages({});
    loadExams();
  };

  const handleReentryReview = async (
    request,
    approve,
    suppliedReason = "",
  ) => {
    const requestId = request?.requestid;
    if (!requestId) return;

    if (!approve && !suppliedReason.trim()) {
      setRequestRejectionReason("");
      setRequestRejectionModal(request);
      return;
    }

    const decision = approve ? "APPROVED" : "REJECTED";
    const rejectionReason = approve ? "" : suppliedReason.trim();
    setReviewingRequestId(requestId);

    try {
      await axios.patch(
        `${API}/api/requests/${requestId}/review`,
        {
          decision,
          reason: approve ? undefined : rejectionReason,
        },
        { headers },
      );

      if (socket) {
        socket.emit("reentry_decision", {
          request_id: requestId,
          requestid: requestId,
          assessment_id: request?.assessmentid,
          assessmentid: request?.assessmentid,
          candidate_id: request?.candidateid,
          candidateid: request?.candidateid,
          approved: approve,
          exam_id: selectedExamId,
          examid: selectedExamId,
          decision,
          type: request?.type,
          next_status: approve
            ? request?.type === "LATEENTRY" || request?.type === "LATE_ENTRY"
              ? "LATEENTRY_APPROVED"
              : "REENTRY_APPROVED"
            : request?.type === "LATEENTRY" || request?.type === "LATE_ENTRY"
              ? "LATEENTRY_REJECTED"
              : "REENTRY_REJECTED",
        });
      }

      await Promise.all([
        loadReentryRequests(selectedExamId),
        loadCandidates(selectedExamId),
        loadExamById(selectedExamId),
      ]);

      if (!approve) {
        setRequestRejectionModal(null);
        setRequestRejectionReason("");
      }

      setActionMsg(approve ? "Request approved" : "Request rejected");
      setTimeout(() => setActionMsg(""), 3000);
    } catch (err) {
      console.error(err);
      setActionMsg(`${err.response?.data?.detail || err.message}`);
      setTimeout(() => setActionMsg(""), 4000);
    } finally {
      setReviewingRequestId(null);
    }
  };

  /* ============= CREATE / ASSIGN passthrough ============= */

  if (view === "create") {
    return (
      <CreateExam
        onBack={() => setView("list")}
        onCreated={(newExam) => {
          const normalized = normalizeExam(newExam);
          if (!normalized?.examid) return;
          setExams((previous) =>
            previous.some((item) => item.examid === normalized.examid)
              ? previous.map((item) =>
                  item.examid === normalized.examid ? normalized : item,
                )
              : [normalized, ...previous],
          );
          setSelectedExam(normalized);
          setView("assign");
        }}
      />
    );
  }

  if (view === "assign") {
    return (
      <AssignCandidates
        exam={selectedExam}
        onBack={() => {
          setSelectedExam(null);
          setView("list");
        }}
      />
    );
  }

  if (view === "report") {
    const summary = reportData?.summary || {};
    const rows = Array.isArray(reportData?.candidates) ? reportData.candidates : [];
    const statusOptions = ["ALL", ...Array.from(new Set(rows.map((row) => String(row.status || "UNKNOWN").toUpperCase())))];
    const query = reportSearch.trim().toLowerCase();
    const filteredRows = rows.filter((row) => {
      if (reportStatus !== "ALL" && String(row.status || "UNKNOWN").toUpperCase() !== reportStatus) return false;
      if (!query) return true;
      return [row.candidatename, row.candidateid, row.candidateemail, row.status]
        .filter(Boolean).join(" ").toLowerCase().includes(query);
    });
    const statCards = [
      ["Candidates", summary.total_candidates ?? rows.length, t.accent],
      ["Violations", summary.total_violations ?? rows.reduce((sum, row) => sum + row.violationcount, 0), t.danger],
      ["Avg credibility", `${summary.average_credibility ?? 0}%`, t.success],
      ["Assessment window", `${formatReportDateTime(summary.started_at)} → ${formatReportDateTime(summary.ended_at)}`, t.info],
    ];
    return (
      <div style={{ height: "100vh", maxHeight: "100vh", display: "flex", flexDirection: "column", overflow: "hidden", background: t.canvas, backgroundImage: t.canvasTint, color: t.textPrimary, fontFamily: "'Inter', sans-serif" }}>
        <GlobalStyles theme={theme} />
        <header style={{ minHeight: 68, padding: "0 24px", display: "flex", alignItems: "center", gap: 14, borderBottom: `1px solid ${t.border}`, background: t.surface, position: "sticky", top: 0, zIndex: 30, backdropFilter: "blur(24px)" }}>
          <GhostButton theme={theme} onClick={() => { setView("list"); setReportData(null); setSelectedExam(null); }}>Back</GhostButton>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 800, fontFamily: "'Space Grotesk', sans-serif" }}>Cumulative Assessment Report</div>
            <div style={{ marginTop: 3, color: t.textMuted, fontSize: 11.5 }}>{reportData?.exam?.name || selectedExam?.name || "Assessment"}</div>
          </div>
          <GhostButton theme={theme} disabled={reportLoading || !reportData} onClick={() => exportCumulativeReportCsv(reportData)}>Download CSV</GhostButton>
          <GradientButton theme={theme} disabled={reportLoading || !reportData} onClick={() => exportCumulativeReportExcel(reportData)} gradient={t.successGradient} glow={t.glowSuccess} style={{ padding: "9px 14px" }}>Download Excel</GradientButton>
          {actionMsg ? <span style={{ color: t.success, fontSize: 11.5, fontWeight: 800 }}>{actionMsg}</span> : null}
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <GhostButton theme={theme} disabled={reportLoading} onClick={() => openCumulativeReport(reportData?.exam || selectedExam)}>Refresh</GhostButton>
        </header>
        <main className="cumulative-report-scroll" style={{ width: "100%", maxWidth: 1500, flex: 1, minHeight: 0, margin: "0 auto", padding: "24px", boxSizing: "border-box", overflowY: "scroll", overflowX: "hidden", scrollbarGutter: "stable" }}>
          {reportLoading ? <div style={{ padding: 70, textAlign: "center", color: t.textMuted }}>Loading cumulative report...</div> : reportError ? <div style={{ padding: 18, borderRadius: 14, background: t.dangerBg, border: `1px solid ${t.danger}55`, color: t.danger }}>{reportError}</div> : (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14, marginBottom: 20 }}>
                {statCards.map(([label, value, color]) => <div key={label} style={{ minHeight: 92, padding: 17, borderRadius: 17, background: t.cardSurface, border: `1px solid ${t.border}` }}><div style={{ color: t.textMuted, fontSize: 9.5, fontWeight: 800, letterSpacing: .7, textTransform: "uppercase" }}>{label}</div><div style={{ marginTop: 9, color, fontSize: label === "Assessment window" ? 12 : 24, fontWeight: 900, lineHeight: 1.35 }}>{value}</div></div>)}
              </div>
              <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                <input value={reportSearch} onChange={(event) => setReportSearch(event.target.value)} placeholder="Search candidate, ID, email or status..." style={{ flex: "1 1 320px", minHeight: 42, padding: "0 13px", borderRadius: 11, border: `1px solid ${t.border}`, background: t.inputBg, color: t.textPrimary, outline: "none" }} />
                <select value={reportStatus} onChange={(event) => setReportStatus(event.target.value)} style={{ minHeight: 42, padding: "0 12px", borderRadius: 11, border: `1px solid ${t.border}`, background: t.surfaceSolid, color: t.textPrimary }}>
                  {statusOptions.map((status) => <option key={status} value={status}>{status === "ALL" ? "All statuses" : formatStatus(status)}</option>)}
                </select>
              </div>
              <div style={{ overflowX: "auto", borderRadius: 17, border: `1px solid ${t.border}`, background: t.cardSurface }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1080 }}>
                  <thead><tr>{["Candidate", "Start time", "End time", "Duration", "Status", "Credibility", "Violations", "Details"].map((label) => <th key={label} style={{ padding: "13px 14px", textAlign: "left", color: t.textMuted, fontSize: 9.5, letterSpacing: .65, textTransform: "uppercase", borderBottom: `1px solid ${t.border}`, background: t.surfaceGlass }}>{label}</th>)}</tr></thead>
                  <tbody>{filteredRows.length === 0 ? <tr><td colSpan="8" style={{ padding: 40, textAlign: "center", color: t.textMuted }}>No candidates match this report filter.</td></tr> : filteredRows.map((row) => {
                    const expanded = Boolean(expandedReportCandidates[row.assessmentid]);
                    return <React.Fragment key={row.assessmentid || row.candidateid}>
                      <tr><td style={{ padding: 14, borderBottom: `1px solid ${t.border}` }}><div style={{ fontWeight: 800 }}>{row.candidatename}</div><div style={{ marginTop: 3, color: t.textMuted, fontSize: 10.5 }}>{row.candidateid}{row.candidateemail ? ` • ${row.candidateemail}` : ""}</div></td><td style={{ padding: 14, borderBottom: `1px solid ${t.border}`, fontSize: 12 }}>{formatReportDateTime(row.starttime)}</td><td style={{ padding: 14, borderBottom: `1px solid ${t.border}`, fontSize: 12 }}>{row.endtime ? formatReportDateTime(row.endtime) : "In progress"}</td><td style={{ padding: 14, borderBottom: `1px solid ${t.border}`, fontSize: 12 }}>{formatReportDuration(row.starttime, row.endtime)}</td><td style={{ padding: 14, borderBottom: `1px solid ${t.border}` }}><span style={{ color: statusColor(row.status, t), fontWeight: 800, fontSize: 11 }}>{formatStatus(row.status)}</span></td><td style={{ padding: 14, borderBottom: `1px solid ${t.border}`, color: row.credibilityscore >= 70 ? t.success : row.credibilityscore >= 40 ? t.warning : t.danger, fontWeight: 900 }}>{row.credibilityscore}%</td><td style={{ padding: 14, borderBottom: `1px solid ${t.border}`, color: row.violationcount ? t.danger : t.textMuted, fontWeight: 900 }}>{row.violationcount}</td><td style={{ padding: 14, borderBottom: `1px solid ${t.border}` }}><div style={{ display: "flex", gap: 7 }}><button type="button" onClick={() => setExpandedReportCandidates((current) => ({ ...current, [row.assessmentid]: !current[row.assessmentid] }))} style={{ padding: "7px 10px", borderRadius: 8, border: `1px solid ${t.border}`, background: t.surfaceGlass, color: t.textSecondary, cursor: "pointer", fontWeight: 700 }}>{expanded ? "Hide" : "View"}</button>{row.reportshared ? <button type="button" disabled title={`Report shared on ${formatReportDateTime(row.reportsharedat)}`} style={{ padding: "7px 10px", borderRadius: 8, border: `1px solid ${t.success}55`, background: t.successBg, color: t.success, cursor: "not-allowed", fontWeight: 800, whiteSpace: "nowrap", opacity: .92 }}>Shared on {formatReportDateTime(row.reportsharedat)}</button> : <button type="button" onClick={() => setShareReportCandidate(row)} style={{ padding: "7px 10px", borderRadius: 8, border: "none", background: t.accentGradient, color: "#fff", cursor: "pointer", fontWeight: 800 }}>Share</button>}</div></td></tr>
                      {expanded ? <tr><td colSpan="8" style={{ padding: "0 14px 16px", borderBottom: `1px solid ${t.border}` }}><div style={{ padding: 14, borderRadius: 12, background: t.surfaceGlass }}>{row.violations.length === 0 ? <div style={{ color: t.textMuted, fontSize: 12 }}>No confirmed violations recorded.</div> : <div style={{ display: "grid", gap: 8 }}>{row.violations.map((violation, index) => <div key={violation.violationid || violation.violation_id || `${row.assessmentid}-${index}`} style={{ display: "grid", gridTemplateColumns: "180px minmax(180px, .8fr) minmax(260px, 1fr) auto", alignItems: "center", gap: 12, padding: 10, borderRadius: 10, background: t.cardSurface, border: `1px solid ${t.danger}33` }}><span style={{ color: t.textMuted, fontSize: 11 }}>{formatReportDateTime(violation.timestamp)}</span><span style={{ color: t.danger, fontSize: 11.5, fontWeight: 800, textTransform: "capitalize" }}>{String(violation.type || violation.detail || "Violation").replaceAll("_", " ")}</span><span style={{ color: t.textSecondary, fontSize: 11.5 }}>{violation.message || violation.detail || "Violation recorded"}</span>{(violation.violationid || violation.violation_id) ? <button type="button" onClick={() => void openReportViolationEvidence(violation, row)} style={{ minHeight: 34, padding: "0 12px", borderRadius: 9, border: `1px solid ${t.danger}66`, background: t.dangerBg, color: t.danger, cursor: "pointer", fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap" }}>View Image Proof</button> : <span style={{ color: t.textFaint, fontSize: 10.5, whiteSpace: "nowrap" }}>Proof unavailable</span>}</div>)}</div>}</div></td></tr> : null}
                    </React.Fragment>;
                  })}</tbody>
                </table>
              </div>
            </>
          )}
        </main>
        <EvidenceModal open={evidenceModalOpen} theme={theme} evidence={selectedEvidence} loading={evidenceLoading} error={evidenceError} onClose={() => { setEvidenceModalOpen(false); setEvidenceLoading(false); setEvidenceError(""); setSelectedEvidence(null); }} />
        {shareReportCandidate ? <div style={{ position: "fixed", inset: 0, zIndex: 10020, display: "grid", placeItems: "center", padding: 20, background: t.overlay, backdropFilter: "blur(12px)" }}><div style={{ width: "min(520px,100%)", padding: 26, borderRadius: 20, background: t.surfaceSolid, border: `1px solid ${t.borderStrong}`, boxShadow: "0 28px 80px rgba(0,0,0,.55)" }}><h3 style={{ margin: 0, color: t.textPrimary }}>Share Individual Assessment Report</h3><p style={{ color: t.textSecondary, lineHeight: 1.6 }}>Share the secured in-app report for <strong>{shareReportCandidate.candidatename}</strong>. The candidate will see start and end time, duration, final status, credibility score, confirmed violations, and violation timings. Examiner-only evidence and internal metadata are excluded.</p><div style={{ padding: 12, borderRadius: 11, background: t.accentSoft, color: t.textSecondary, fontSize: 12 }}>{shareReportCandidate.candidateemail || "Candidate email unavailable"}<br/>Assessment: {reportData?.exam?.name}</div><div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20 }}><GhostButton theme={theme} disabled={shareReportWorking} onClick={() => setShareReportCandidate(null)}>Cancel</GhostButton><GradientButton theme={theme} disabled={shareReportWorking} onClick={shareIndividualReport}>{shareReportWorking ? "Sharing..." : "Share Report"}</GradientButton></div></div></div> : null}
      </div>
    );
  }
  /* ============= LIST VIEW ============= */

  if (view === "list") {
    const hour = clock.getHours();
    const greeting =
      hour < 5
        ? "Good night"
        : hour < 12
          ? "Good morning"
          : hour < 17
            ? "Good afternoon"
            : hour < 21
              ? "Good evening"
              : "Good night";
    const timeText = clock.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    const dateText = clock.toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
    });

    const availableProjects = (() => {
      const byId = new Map();
      for (const project of mappedProjects) {
        const normalized = normalizeProject(project);
        if (normalized) byId.set(normalized.project_id, normalized);
      }
      for (const exam of exams) {
        const id = String(exam.project_id || exam.projectid || "").trim();
        if (!id || id.toUpperCase() === "ALL") continue;
        const name = String(exam.project_name || exam.projectname || id).trim();
        if (!byId.has(id)) byId.set(id, { project_id: id, projectid: id, project_name: name, projectname: name });
      }
      return Array.from(byId.values()).sort((a, b) => String(a.project_name).localeCompare(String(b.project_name)));
    })();
    const projectExams = exams.filter((exam) => {
      const examProjectId = String(exam.project_id || exam.projectid || "").trim();
      const isCommonAssessment =
        !examProjectId || examProjectId.toUpperCase() === "ALL" || Boolean(exam.is_global || exam.isglobal);
      if (projectFilter === "ALL") return isCommonAssessment;
      return !isCommonAssessment && examProjectId === String(projectFilter);
    });

    const total = projectExams.length;
    const running = projectExams.filter(
      (e) => String(e.status).toUpperCase() === "RUNNING",
    ).length;
    const published = projectExams.filter(
      (e) => String(e.status).toUpperCase() === "PUBLISHED",
    ).length;
    const draft = projectExams.filter(
      (e) => String(e.status).toUpperCase() === "DRAFT",
    ).length;
    const completed = projectExams.filter((e) => {
      const s = String(e.status).toUpperCase();
      return s === "COMPLETED" || s === "TERMINATED";
    }).length;
    const activeCountExams = total - completed;

    const statusChips = [
      {
        key: "active",
        label: "Active",
        count: activeCountExams,
        color: t.accent,
      },
      { key: "running", label: "Running", count: running, color: t.success },
      { key: "published", label: "Published", count: published, color: t.info },
      //    { key: "draft", label: "Draft", count: draft, color: t.textMuted },
      {
        key: "completed",
        label: "Completed",
        count: completed,
        color: t.textSecondary,
      },
      { key: "all", label: "All", count: total, color: t.accent2 },
    ];

    const matchesStatusFilter = (e) => {
      const s = String(e.status).toUpperCase();
      const isCompleted = s === "COMPLETED" || s === "TERMINATED";
      switch (statusFilter) {
        case "all":
          return true;
        case "active":
          return !isCompleted;
        case "running":
          return s === "RUNNING";
        case "published":
          return s === "PUBLISHED";
        case "draft":
          return s === "DRAFT";
        case "completed":
          return isCompleted;
        default:
          return true;
      }
    };

    const filteredExams = projectExams.filter((e) => {
      if (!matchesStatusFilter(e)) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return [e.name, e.status, e.date, e.starttime, e.endtime]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
        .join(" ")
        .includes(q);
    });

    const selectedProjectLabel = projectFilter === "ALL"
      ? "Common Assessments"
      : availableProjects.find((project) => String(project.project_id) === String(projectFilter))?.project_name || "Common Assessments";
    const projectOptions = [{ project_id: "ALL", project_name: "Common Assessments" }, ...availableProjects];
    const projectSelector = (
      <div ref={projectDropdownRef} style={{ position: "relative", zIndex: 120, flexShrink: 0 }}>
        <button type="button" aria-haspopup="listbox" aria-expanded={projectDropdownOpen} onClick={() => setProjectDropdownOpen((open) => !open)} style={{ height: 40, minWidth: 164, padding: "0 12px", borderRadius: 11, border: `1px solid ${projectDropdownOpen ? t.borderAccent : t.border}`, background: projectDropdownOpen ? t.surfaceGlassHover : t.inputBg, color: t.textPrimary, display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: 11, cursor: "pointer", fontFamily: "'Inter', sans-serif", fontSize: 12, fontWeight: 750, boxShadow: projectDropdownOpen ? `0 0 0 3px ${t.accentSoft}` : "none" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={t.accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h6l2 2h10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2"/></svg><span style={{ maxWidth: 130, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{selectedProjectLabel}</span></span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transform: projectDropdownOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform .22s ease" }}><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        {projectDropdownOpen ? <div role="listbox" aria-label="Filter exams by project" style={{ position: "absolute", top: "calc(100% + 7px)", left: 0, zIndex: 1200, width: 220, maxHeight: 250, overflowY: "auto", padding: 6, borderRadius: 12, background: t.surfaceSolid, border: `1px solid ${t.borderStrong}`, boxShadow: t.name === "dark" ? "0 20px 46px rgba(0,0,0,.58)" : "0 20px 46px rgba(20,28,60,.2)" }}>
          {projectOptions.map((project) => { const value=String(project.project_id); const active=String(projectFilter)===value; return <button key={value} type="button" role="option" aria-selected={active} onClick={() => { setProjectFilter(value); setStatusFilter("active"); setSearch(""); setProjectDropdownOpen(false); }} style={{ width: "100%", minHeight: 38, padding: "0 10px", border: 0, borderRadius: 9, background: active ? t.accentSoft : "transparent", color: active ? t.accent : t.textSecondary, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, cursor: "pointer", textAlign: "left", fontFamily: "'Inter', sans-serif", fontSize: 12, fontWeight: active ? 850 : 650 }} onMouseEnter={(event) => { if(!active) event.currentTarget.style.background=t.surfaceGlassHover; }} onMouseLeave={(event) => { if(!active) event.currentTarget.style.background="transparent"; }}><span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{project.project_name}</span>{active ? <span style={{ color:t.accent, fontSize:14 }}>✓</span> : null}</button>; })}
        </div> : null}
      </div>
    );
    return (
      <div
        style={{
          minHeight: "100vh",
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          background: t.canvas,
          backgroundImage: t.canvasTint,
          overflow: "hidden",
          color: t.textPrimary,
          fontFamily:
            "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          transition: "background 0.7s ease, color 0.6s ease",
          position: "relative",
        }}
      >
        <GlobalStyles theme={theme} />
        <div
          style={{
            position: "absolute",
            top: "-10%",
            left: "-10%",
            width: 500,
            height: 500,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${t.accent}22 0%, transparent 65%)`,
            filter: "blur(40px)",
            animation: "floatBlob 22s ease-in-out infinite",
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-15%",
            right: "-10%",
            width: 620,
            height: 620,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${t.accent3}18 0%, transparent 65%)`,
            filter: "blur(50px)",
            animation: "floatBlob 28s ease-in-out infinite",
            pointerEvents: "none",
          }}
        />

        <header
          style={{
            height: 68,
            padding: "0 28px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
            borderBottom: `1px solid ${t.border}`,
            background: t.surface,
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            position: "relative",
            zIndex: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                lineHeight: 1.15,
              }}
            >
              <span
                style={{
                  fontWeight: 700,
                  fontSize: 16,
                  color: t.textPrimary,
                  fontFamily: "'Space Grotesk', sans-serif",
                  letterSpacing: -0.3,
                }}
              >
                3rdEyeZ360
              </span>
              <span
                style={{
                  fontSize: 9,
                  color: t.textMuted,
                  letterSpacing: 1.2,
                  textTransform: "uppercase",
                  fontWeight: 600,
                }}
              >
                {user?.role || "Examiner"} Workspace
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {user?.name && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "5px 14px 5px 5px",
                  borderRadius: 999,
                  background: t.surfaceGlass,
                  border: `1px solid ${t.border}`,
                }}
              >
                <div
                  className="avatar-gradient"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {String(user.name).charAt(0).toUpperCase()}
                </div>
                <span
                  style={{
                    fontSize: 13,
                    color: t.textPrimary,
                    fontWeight: 600,
                  }}
                >
                  {user.name}
                </span>
              </div>
            )}
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <IconMorphButton
              theme={theme}
              refreshing={false}
              loading={loadingExams}
              onClick={() => setRefreshTick((v) => v + 1)}
            />
            <LogoutButton theme={theme} />
            <GradientButton
              theme={theme}
              onClick={() => setView("create")}
              style={{ padding: "10px 18px" }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Create Exam
            </GradientButton>
          </div>
        </header>

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            padding: "32px 32px 40px",
            position: "relative",
            zIndex: 1,
          }}
        >
          <div style={{ maxWidth: 1440, margin: "0 auto" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)",
                gap: 24,
                marginBottom: 32,
                animation: "cardEnter 0.5s ease",
              }}
            >
              <div
                style={{
                  background: t.cardSurface,
                  backdropFilter: "blur(24px)",
                  WebkitBackdropFilter: "blur(24px)",
                  border: `1px solid ${t.border}`,
                  borderRadius: 24,
                  padding: "32px 34px",
                  position: "relative",
                  overflow: "hidden",
                  boxShadow:
                    t.name === "light"
                      ? "0 8px 30px rgba(20,28,60,0.08)"
                      : "none",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: -80,
                    right: -80,
                    width: 260,
                    height: 260,
                    borderRadius: "50%",
                    background: t.accentGradient,
                    opacity: t.name === "light" ? 0.18 : 0.14,
                    filter: "blur(60px)",
                    animation: "floatBlob 18s ease-in-out infinite",
                  }}
                />
                <div style={{ position: "relative", zIndex: 1 }}>
                  <div
                    style={{
                      fontSize: 11,
                      color: t.textMuted,
                      letterSpacing: 1.4,
                      textTransform: "uppercase",
                      fontWeight: 700,
                      marginBottom: 12,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span
                      style={{
                        display: "inline-block",
                        width: 24,
                        height: 1,
                        background: t.accentGradient,
                      }}
                    />
                    {dateText}
                  </div>
                  <h1
                    style={{
                      fontSize: 34,
                      fontWeight: 700,
                      margin: 0,
                      marginBottom: 10,
                      color: t.textPrimary,
                      fontFamily: "'Space Grotesk', sans-serif",
                      letterSpacing: -1,
                      lineHeight: 1.15,
                    }}
                  >
                    {greeting}
                    {user?.name ? (
                      <span className="gradient-text">
                        , {user.name.split(" ")[0]}
                      </span>
                    ) : null}
                  </h1>
                  <p
                    style={{
                      fontSize: 14.5,
                      color: t.textSecondary,
                      margin: 0,
                      lineHeight: 1.65,
                      maxWidth: 560,
                    }}
                  >
                    Create and monitor your exams, review candidate live-status,
                    and handle re-entry requests — all from one place.
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: 12,
                      marginTop: 22,
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 14px",
                        borderRadius: 999,
                        background: t.surfaceGlass,
                        border: `1px solid ${t.border}`,
                      }}
                    >
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: t.success,
                          boxShadow: `0 0 6px ${t.success}`,
                          animation: "pulseDot 1.5s ease-in-out infinite",
                        }}
                      />
                      <span
                        style={{
                          fontSize: 12,
                          color: t.textSecondary,
                          fontWeight: 600,
                        }}
                      >
                        Live monitoring active
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 14px",
                        borderRadius: 999,
                        background: t.surfaceGlass,
                        border: `1px solid ${t.border}`,
                      }}
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={t.textMuted}
                        strokeWidth="2.2"
                      >
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      </svg>
                      <span
                        style={{
                          fontSize: 12,
                          color: t.textSecondary,
                          fontWeight: 600,
                        }}
                      >
                        Secured proctoring
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div
                style={{
                  background: t.cardSurface,
                  backdropFilter: "blur(24px)",
                  WebkitBackdropFilter: "blur(24px)",
                  border: `1px solid ${t.border}`,
                  borderRadius: 24,
                  padding: 28,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  textAlign: "center",
                  position: "relative",
                  overflow: "hidden",
                  boxShadow:
                    t.name === "light"
                      ? "0 8px 30px rgba(20,28,60,0.08)"
                      : "none",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: t.accentGradientSoft,
                    opacity: 0.7,
                  }}
                />
                <div style={{ position: "relative", zIndex: 1 }}>
                  <div
                    style={{
                      fontSize: 9,
                      color: t.textMuted,
                      letterSpacing: 1.5,
                      textTransform: "uppercase",
                      fontWeight: 700,
                      marginBottom: 8,
                    }}
                  >
                    Local Time
                  </div>
                  <div
                    className="clock-gradient"
                    style={{
                      fontSize: 52,
                      fontWeight: 700,
                      fontFamily: "'Space Grotesk', sans-serif",
                      letterSpacing: -2,
                    }}
                  >
                    {timeText}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      color: t.textSecondary,
                      marginTop: 8,
                      fontWeight: 500,
                      letterSpacing: 0.3,
                    }}
                  >
                    {clock.toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 16,
                marginBottom: 24,
                animation: "cardEnter 0.55s ease",
              }}
            >
              <StatOrb
                theme={theme}
                label="Total Exams"
                value={total}
                total={Math.max(total, 1)}
                color={t.accent}
                gradient={t.accentGradient}
                icon={
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <rect x="4" y="4" width="16" height="16" rx="2" />
                    <path d="M9 10h6M9 14h4" />
                  </svg>
                }
              />
              <StatOrb
                theme={theme}
                label="Running"
                value={running}
                total={Math.max(total, 1)}
                color={t.success}
                gradient={t.successGradient}
                icon={
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                }
              />
              <StatOrb
                theme={theme}
                label="Published"
                value={published}
                total={Math.max(total, 1)}
                color={t.info}
                gradient={`linear-gradient(135deg, ${t.info}, ${t.accent2})`}
                icon={
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                }
              />
              <StatOrb
                theme={theme}
                label="Completed"
                value={completed}
                total={Math.max(total, 1)}
                color={t.textSecondary}
                gradient={`linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`}
                icon={
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                }
              />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 14,
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <h3 style={{ fontSize: 20, fontWeight: 700, color: t.textPrimary, margin: 0, fontFamily: "'Space Grotesk', sans-serif", letterSpacing: -0.4, whiteSpace: "nowrap" }}>
                    Your Exams
                  </h3>
                  {projectSelector}
                  <span style={{ minHeight: 28, padding: "0 10px", borderRadius: 999, display: "inline-flex", alignItems: "center", color: t.textMuted, background: t.surfaceGlass, border: `1px solid ${t.border}`, fontSize: 11, fontWeight: 750, whiteSpace: "nowrap" }}>
                    {filteredExams.length}{filteredExams.length !== total ? ` of ${total}` : ""}
                  </span>
                </div>
                <p
                  style={{
                    fontSize: 12.5,
                    color: t.textMuted,
                    margin: "4px 0 0",
                    letterSpacing: 0.2,
                  }}
                >
                  Create, monitor, and manage your assessments.
                </p>
              </div>
            </div>

            <div
              style={{
                marginBottom: 16,
                display: "flex",
                alignItems: "center",
                gap: 14,
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  position: "relative",
                  flex: "1 1 300px",
                  maxWidth: 420,
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={searchFocused ? t.accent : t.textMuted}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    position: "absolute",
                    left: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    transition: "stroke 0.25s ease",
                    pointerEvents: "none",
                  }}
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  placeholder="Search exams by name, status or date..."
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "11px 14px 11px 40px",
                    fontSize: 13.5,
                    color: t.textPrimary,
                    background: t.inputBg,
                    border: `1px solid ${searchFocused ? t.accent : t.border}`,
                    borderRadius: 12,
                    outline: "none",
                    fontFamily: "'Inter', sans-serif",
                    boxShadow: searchFocused
                      ? `0 0 0 3px ${t.accentSoft}`
                      : "none",
                  }}
                />
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                {statusChips.map((c) => {
                  const active = statusFilter === c.key;
                  return (
                    <button
                      key={c.key}
                      onClick={() => setStatusFilter(c.key)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 7,
                        padding: "8px 13px",
                        fontSize: 12,
                        fontWeight: 700,
                        letterSpacing: 0.3,
                        borderRadius: 999,
                        border: `1px solid ${active ? "transparent" : t.border}`,
                        background: active
                          ? `linear-gradient(135deg, ${c.color} 0%, ${c.color}cc 100%)`
                          : t.surfaceGlass,
                        color: active ? "#ffffff" : t.textSecondary,
                        cursor: "pointer",
                        fontFamily: "'Inter', sans-serif",
                        boxShadow: active ? `0 4px 12px ${c.color}55` : "none",
                        transition: "all 0.25s ease",
                      }}
                      onMouseEnter={(e) => {
                        if (!active)
                          e.currentTarget.style.background =
                            t.surfaceGlassHover;
                      }}
                      onMouseLeave={(e) => {
                        if (!active)
                          e.currentTarget.style.background = t.surfaceGlass;
                      }}
                    >
                      {c.label}
                      <span
                        style={{
                          fontSize: 9,
                          padding: "1px 7px",
                          borderRadius: 999,
                          background: active
                            ? "rgba(255,255,255,0.28)"
                            : t.surfaceGlassHover,
                          color: active ? "#ffffff" : t.textMuted,
                          fontWeight: 800,
                          minWidth: 18,
                          textAlign: "center",
                        }}
                      >
                        {c.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {loadingExams ? (
              <div
                style={{
                  textAlign: "center",
                  color: t.textMuted,
                  padding: 60,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    border: `3px solid ${t.border}`,
                    borderTopColor: t.accent,
                    borderRadius: "50%",
                    animation: "spin 0.8s linear infinite",
                  }}
                />
                Loading exams...
              </div>
            ) : filteredExams.length === 0 ? (
              <div
                style={{
                  background: t.cardSurface,
                  backdropFilter: "blur(20px)",
                  WebkitBackdropFilter: "blur(20px)",
                  border: `1px dashed ${t.borderStrong}`,
                  borderRadius: 20,
                  padding: "56px 24px",
                  color: t.textMuted,
                  fontSize: 14,
                  textAlign: "center",
                  animation: "fadeIn 0.3s ease",
                }}
              >
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: "50%",
                    background: t.accentGradientSoft,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 16px",
                    border: `1px solid ${t.border}`,
                  }}
                >
                  <svg
                    width="26"
                    height="26"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={t.accent}
                    strokeWidth="1.8"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                </div>
                <div
                  style={{
                    color: t.textPrimary,
                    fontWeight: 700,
                    marginBottom: 4,
                    fontSize: 16,
                    fontFamily: "'Space Grotesk', sans-serif",
                  }}
                >
                  {search
                    ? "No matching exams"
                    : statusFilter === "completed"
                      ? "No completed exams yet"
                      : statusFilter !== "active" && statusFilter !== "all"
                        ? `No ${statusFilter} exams`
                        : total === 0
                          ? "No exams yet"
                          : "Nothing here right now"}
                </div>
                <div>
                  {search
                    ? "Try a different search term."
                    : statusFilter !== "active" &&
                        statusFilter !== "all" &&
                        total > 0
                      ? "Switch to another filter to see your other exams."
                      : "Create your first exam to get started."}
                </div>
                {!search && total === 0 && (
                  <div style={{ marginTop: 16 }}>
                    <GradientButton
                      theme={theme}
                      onClick={() => setView("create")}
                      style={{ padding: "10px 24px", fontSize: 14 }}
                    >
                      Create your first exam
                    </GradientButton>
                  </div>
                )}
                {!search && total > 0 && statusFilter !== "active" && (
                  <div style={{ marginTop: 16 }}>
                    <GhostButton
                      theme={theme}
                      onClick={() => setStatusFilter("active")}
                      style={{ padding: "9px 18px", justifyContent: "center" }}
                    >
                      Back to active exams
                    </GhostButton>
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                  gap: 20,
                  alignItems: "start",
                }}
              >
                {filteredExams.map((exam, i) => (
                  <ExamCard
                    key={exam.examid}
                    exam={exam}
                    index={i}
                    theme={theme}
                    onMonitor={openMonitor}
                    onReport={openCumulativeReport}
                    pendingRequestCount={
                      pendingRequestCountsByExam[String(exam.examid)] || 0
                    }
                    onOpenRequests={(requestedExam) => {
                      openMonitor(requestedExam);
                      setMonitorTab("requests");
                    }}
                    onAssign={(ex) => {
                      setSelectedExam(ex);
                      setView("assign");
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ============= MONITOR VIEW (redesigned) ============= */

  if (view === "monitor") {
    const activeCount = candidates.filter(
      (c) => String(c.status).toUpperCase() === "ACTIVE",
    ).length;
    const interruptedCount = candidates.filter(
      (c) => String(c.status).toUpperCase() === "INTERRUPTED",
    ).length;
    const lockedCount = candidates.filter(
      (c) => String(c.status).toUpperCase() === "LOCKED",
    ).length;
    const avgCredibility =
      candidates.length > 0
        ? Math.round(
            candidates.reduce(
              (sum, c) => sum + Number(c.credibilityscore || 0),
              0,
            ) / candidates.length,
          )
        : 0;

    const violationLimit = Math.max(1, Number(selectedExam?.violationthreshold ?? 10) || 10);
    const neverAttendedIds = new Set();
    const attendedIds = new Set();
    for (const row of attendanceData?.never_attended_candidates || []) {
      if (row?.assessment_id) neverAttendedIds.add(String(row.assessment_id));
      if (row?.candidate_id) neverAttendedIds.add(String(row.candidate_id));
    }
    for (const session of attendanceData?.sessions || []) {
      for (const row of session?.attended_candidates || []) {
        if (row?.assessment_id) attendedIds.add(String(row.assessment_id));
        if (row?.candidate_id) attendedIds.add(String(row.candidate_id));
      }
    }
    const candidateCategory = (candidate) => {
      const status = normalizeStatusKey(candidate?.status);
      const violationCount = Number(candidate?.violationcount ?? 0) || 0;
      const assessmentKey = String(candidate?.assessmentid || "");
      const key = String(candidate?.candidateid || "");
      const stream = candidateCameraStreams[key];
      const connectionState = String(candidateCameraStates[key] || "").toLowerCase();
      const hasLiveVideo = Boolean(stream?.getVideoTracks?.().some((track) => track.readyState === "live"));
      const isConnected = hasLiveVideo || ["connected", "completed"].includes(connectionState);
      const finalStatus = normalizeStatusKey(candidate?.finalstatus ?? candidate?.final_status);
      const finalizedReason = normalizeStatusKey(candidate?.finalizedreason ?? candidate?.finalized_reason);
      const thresholdReached = Boolean(candidate?.thresholdreached ?? candidate?.threshold_reached);
      const attendanceStatus = normalizeStatusKey(
        candidate?.attendancestatus ?? candidate?.attendance_status,
      );
      const hasEnteredField = candidate?.hasenteredexam ?? candidate?.has_entered_exam;
      const hasParticipationEvidence = Boolean(
        attendedIds.has(assessmentKey) ||
        attendedIds.has(key) ||
        hasEnteredField === true ||
        ["PRESENT", "ATTENDED"].includes(attendanceStatus) ||
        candidate?.starttime ||
        candidate?.start_time ||
        candidate?.startedat ||
        candidate?.started_at ||
        candidate?.joinedat ||
        candidate?.joined_at ||
        candidate?.attendedsessionnumber ||
        candidate?.attended_session_number
      );
      const neverAttended =
        neverAttendedIds.has(assessmentKey) ||
        neverAttendedIds.has(key) ||
        hasEnteredField === false ||
        ["NOTATTENDED", "NEVERATTENDED", "ABSENT"].includes(attendanceStatus) ||
        (Boolean(attendanceData) && !hasParticipationEvidence);
      const isReenteredActive =
        ["ACTIVE", "RUNNING", "REENTRYAPPROVED", "REENTRY_APPROVED"].includes(status) ||
        ["ACTIVE", "RUNNING", "REENTRYAPPROVED", "REENTRY_APPROVED"].includes(finalStatus) ||
        isConnected;

      const disqualifiedByReason = [
        "VIOLATIONTHRESHOLD",
        "VIOLATIONTHRESHOLDREACHED",
        "THRESHOLDREACHED",
      ].includes(finalizedReason);

      const isDisqualified =
        !isReenteredActive &&
        (thresholdReached ||
          status === "LOCKED" ||
          finalStatus === "LOCKED" ||
          disqualifiedByReason ||
          violationCount >= violationLimit);

      if (isDisqualified) return "DISQUALIFIED";
      if (neverAttended && !isConnected && !isReenteredActive) return "OFFLINE";

      const isCompleted =
        !isReenteredActive &&
        (Boolean(candidate?.isfinalized ?? candidate?.is_finalized) ||
          ["COMPLETED", "TERMINATED"].includes(status) ||
          ["COMPLETED", "TERMINATED"].includes(finalStatus));

      if (isCompleted) return "COMPLETED";

      const violationPct = (violationCount / violationLimit) * 100;
      if (violationPct >= 80 || violationCount >= Math.max(1, violationLimit - 2)) {
        return "CRITICAL";
      }
      if (isConnected || isReenteredActive) return "ONLINE";
      return "OFFLINE";
    };
    const categoryCounts = candidates.reduce((counts, candidate) => {
      counts[candidateCategory(candidate)] += 1;
      return counts;
    }, { ONLINE: 0, CRITICAL: 0, COMPLETED: 0, DISQUALIFIED: 0, OFFLINE: 0 });
    const liveCategories = [
      { key: "ONLINE", label: "Online", color: t.success },
      { key: "CRITICAL", label: "Critical", color: t.warning },
      { key: "COMPLETED", label: "Completed", color: t.info },
      { key: "DISQUALIFIED", label: "Disqualified", color: t.danger },
      { key: "OFFLINE", label: "Offline", color: t.textMuted },
    ];
    const qq = candidateSearch.trim().toLowerCase();
    const filteredCandidates = candidates.filter((candidate) => {
      if (candidateCategory(candidate) !== liveCategoryFilter) return false;
      if (!qq) return true;
      return [candidate.candidatename, candidate.candidateid, candidate.status].filter(Boolean).map((value) => String(value).toLowerCase()).join(" ").includes(qq);
    });

    const selectedCandidateEvents =
      candidateEventTab === "warnings" ? warningEvents : violationEvents;
    const selectedCandidateEventCount =
      candidateEventTab === "warnings"
        ? Number(selectedCandidate?.warningcount || warningEvents.length || 0)
        : Number(selectedCandidate?.violationcount || violationEvents.length || 0);
    const reasonMeta =
      reasonModal?.action === "terminate"
        ? {
            title: "Terminate assessment",
            label: "Terminate",
            gradient: t.dangerGradient,
            glow: t.glowDanger,
          }
        : reasonModal?.action === "pause"
          ? {
              title: "Pause assessment",
              label: "Pause",
              gradient: t.warningGradient,
              glow: t.glowWarning,
            }
          : {
              title: "Resume assessment",
              label: "Resume",
              gradient: t.successGradient,
              glow: t.glowSuccess,
            };

    const selectedAssessmentStatus = normalizeStatusKey(selectedCandidate?.status);
    const selectedAssessmentFinalized = ["TERMINATED", "COMPLETED", "LOCKED"].includes(
      selectedAssessmentStatus,
    );
    const canPauseSelected = selectedAssessmentStatus === "ACTIVE";
    const canResumeSelected = selectedAssessmentStatus === "PAUSED";
    const canTerminateSelected = Boolean(selectedCandidate) && !selectedAssessmentFinalized;
    const attendanceSessions = attendanceData?.sessions || [];
    const selectedAttendanceSession = attendanceSessions.find((item) => `SESSION_${item.session_number}` === attendanceSession) || attendanceSessions[0];
    const attendanceRows = attendanceSession === "NEVER_ATTENDED" ? (attendanceData?.never_attended_candidates || []) : (selectedAttendanceSession?.attended_candidates || []);
    const attendanceQuery = attendanceSearch.trim().toLowerCase();
    const filteredAttendanceRows = attendanceRows.filter((item) => !attendanceQuery || [item.candidate_name,item.candidate_id,item.candidate_email].filter(Boolean).join(" ").toLowerCase().includes(attendanceQuery));
    return (
      <div
        style={{
          height: "calc(100vh - 50px)",
          maxHeight: "calc(100vh - 50px)",
          display: "flex",
          flexDirection: "column",
          background: t.canvas,
          backgroundImage: t.canvasTint,
          color: t.textPrimary,
          fontFamily:
            "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          transition: "background 0.7s ease, color 0.6s ease",
          overflow: "hidden",
        }}
      >
        <GlobalStyles theme={theme} />

        {/* Control bar */}
        <div
          style={{
            minHeight: 62,
            background: t.surface,
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            borderBottom: `1px solid ${t.border}`,
            display: "flex",
            alignItems: "center",
            padding: "8px 20px",
            gap: 14,
            flexShrink: 0,
            flexWrap: "nowrap",
            position: "relative",
            zIndex: 200,
            overflow: "visible",
          }}
        >
          <GhostButton
            theme={theme}
            onClick={goBack}
            style={{ padding: "8px 14px" }}
          >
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
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Back
          </GhostButton>

          <div
            style={{ display: "flex", flexDirection: "column", justifyContent: "center", minWidth: 180, flexShrink: 1 }}
          >
            <span
              style={{
                fontWeight: 700,
                fontSize: 15.5,
                color: t.textPrimary,
                fontFamily: "'Space Grotesk', sans-serif",
                letterSpacing: -0.3,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                maxWidth: 260,
              }}
            >
              {selectedExam?.name}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: t.textMuted, fontWeight: 600, lineHeight: 1.2, whiteSpace: "nowrap" }}>
              <span>{candidates.length} candidate{candidates.length !== 1 ? "s" : ""}</span>
              <span aria-hidden="true" style={{ color: t.borderStrong }}>•</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                </svg>
                Live monitor
              </span>
            </span>
          </div>
          <StatusPill status={selectedExam?.status} theme={theme} />
          {actionMsg && (
            <span style={{ fontSize: 12, color: t.success, fontWeight: 700 }}>
              {actionMsg}
            </span>
          )}

          <div
            style={{
              marginLeft: "auto",
              display: "flex",
              gap: 10,
              alignItems: "center",
              flexWrap: "nowrap",
              flexShrink: 0,
            }}
          >
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <div
              style={{
                height: 46,
                minHeight: 46,
                padding: thresholdEditing ? "4px 6px 4px 14px" : "4px 6px 4px 14px",
                borderRadius: 12,
                border: `1px solid ${thresholdEditing && !isExamEnded ? t.borderAccent : t.border}`,
                background: thresholdEditing && !isExamEnded ? t.accentSoft : t.surfaceGlass,
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                flexShrink: 0,
                boxSizing: "border-box",
                opacity: isExamEnded ? 0.62 : 1,
              }}
              title={
                isExamEnded
                  ? "Violation limit cannot be edited after the exam has ended"
                  : "Confirmed violation limit before automatic candidate exit"
              }
            >
              <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.05 }}>
                <span style={{ color: t.textMuted, fontSize: 8, fontWeight: 800, letterSpacing: 0.7, textTransform: "uppercase", whiteSpace: "nowrap" }}>
                  Violation Limit
                </span>
                {!thresholdEditing || isExamEnded ? (
                  <span style={{ marginTop: 3, color: t.danger, fontSize: 16, fontWeight: 900, fontFamily: "'Space Grotesk', sans-serif" }}>
                    {selectedExam?.violationthreshold ?? 10}
                  </span>
                ) : null}
              </div>
              {thresholdEditing && !isExamEnded ? (
                <>
                  <input
                    autoFocus type="number" min="1" step="1" value={thresholdInput}
                    disabled={thresholdSaving}
                    onChange={(event) => { setThresholdInput(event.target.value); setThresholdError(""); }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") { event.preventDefault(); void saveViolationThreshold(); }
                      if (event.key === "Escape") {
                        setThresholdInput(String(selectedExam?.violationthreshold ?? 10));
                        setThresholdEditing(false); setThresholdError("");
                      }
                    }}
                    aria-label="Violation threshold"
                    style={{ width: 62, height: 30, boxSizing: "border-box", borderRadius: 8, border: `1px solid ${thresholdError ? t.danger : t.borderStrong}`, background: t.inputBg, color: t.textPrimary, padding: "0 8px", outline: "none", fontSize: 14, fontWeight: 800, textAlign: "center" }}
                  />
                  <button type="button" disabled={thresholdSaving} onClick={() => void saveViolationThreshold()} title="Save violation threshold" style={{ width: 36, height: 36, padding: 0, border: "none", borderRadius: 9, background: thresholdSaving ? t.borderStrong : t.successGradient, color: "#fff", cursor: thresholdSaving ? "wait" : "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    {thresholdSaving ? (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                        <path d="M21 3v6h-6" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m5 12 4 4L19 6" />
                      </svg>
                    )}
                  </button>
                  <button type="button" disabled={thresholdSaving} onClick={() => { setThresholdInput(String(selectedExam?.violationthreshold ?? 10)); setThresholdEditing(false); setThresholdError(""); }} title="Cancel threshold edit" style={{ width: 36, height: 36, padding: 0, borderRadius: 9, border: `1px solid ${t.border}`, background: t.surfaceGlass, color: t.textSecondary, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={isExamEnded}
                  onClick={() => {
                    if (isExamEnded) return;
                    setThresholdInput(String(selectedExam?.violationthreshold ?? 10));
                    setThresholdEditing(true);
                    setThresholdError("");
                  }}
                  title={isExamEnded ? "Violation limit cannot be edited after the exam has ended" : "Edit violation threshold"}
                  style={{
                    width: 36,
                    height: 36,
                    padding: 0,
                    borderRadius: 9,
                    border: `1px solid ${t.border}`,
                    background: t.surfaceGlass,
                    color: t.textSecondary,
                    cursor: isExamEnded ? "not-allowed" : "pointer",
                    opacity: isExamEnded ? 0.5 : 1,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <svg width="16" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                </button>
              )}
            </div>


            {canStartExam ? (
              <GradientButton theme={theme} onClick={startExam} disabled={startingExam} gradient={t.successGradient} glow={t.glowSuccess}>
                {startingExam ? "Starting..." : isMultiSessionExam && isExamCompleted ? "Start Next Session" : isMultiSessionExam ? "Start First Session" : "Start Exam"}
              </GradientButton>
            ) : isExamRunning ? (
              <GradientButton theme={theme} disabled gradient={t.successGradient}>Running</GradientButton>
            ) : null}
            <div ref={extendTimeMenuRef} style={{ position: "relative", zIndex: 221, flexShrink: 0 }}>
              <button type="button" onClick={() => isExamRunning ? setExtendTimeOpen((open) => !open) : void extendSessionTime(0)} style={{ height: 40, minWidth: 142, padding: "0 8px 0 11px", borderRadius: 10, border: `1px solid ${extendTimeOpen ? t.borderAccent : t.border}`, background: extendTimeOpen ? t.surfaceGlassHover : t.surfaceGlass, color: sessionRemainingMs <= 300000 ? t.warning : t.textPrimary, display: "inline-flex", alignItems: "center", gap: 8, cursor: isExamRunning ? "pointer" : "not-allowed", opacity: isExamRunning ? 1 : 0.62, fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 800 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg><span>{sessionTimerText}</span><span style={{ marginLeft: "auto", width: 22, height: 22, borderRadius: 7, display: "inline-flex", alignItems: "center", justifyContent: "center", background: t.accentSoft, color: t.accent, fontSize: 16 }}>+</span>
              </button>
              {extendTimeOpen ? <div style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 10000, width: 252, padding: 10, borderRadius: 12, background: t.surfaceSolid, border: `1px solid ${t.borderStrong}`, boxShadow: "0 18px 44px rgba(0,0,0,0.5)" }}>
                <div style={{ color: t.textPrimary, fontSize: 12, fontWeight: 800, marginBottom: 8 }}>Adjust current session</div>
                <div style={{ color: t.textMuted, fontSize: 9, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", marginBottom: 6 }}>Add time</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>{[5,10,15].map((m) => <button key={`add-${m}`} disabled={extendTimeSaving || reduceTimeSaving} onClick={() => void extendSessionTime(m)} style={{ height: 34, borderRadius: 8, border: `1px solid ${t.border}`, background: t.surfaceGlass, color: t.accent, cursor: "pointer", fontWeight: 800 }}>+{m}</button>)}</div>
                <div style={{ display: "flex", gap: 6, marginTop: 8 }}><input type="number" min="1" step="1" value={extendTimeInput} disabled={extendTimeSaving || reduceTimeSaving} onChange={(e) => setExtendTimeInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void extendSessionTime(extendTimeInput); }} placeholder="Custom min" style={{ width: 0, flex: 1, height: 34, padding: "0 9px", borderRadius: 8, border: `1px solid ${t.border}`, background: t.inputBg, color: t.textPrimary }}/><button disabled={extendTimeSaving || reduceTimeSaving} onClick={() => void extendSessionTime(extendTimeInput)} style={{ border: 0, borderRadius: 8, padding: "0 11px", background: t.accentGradient, color: "#fff", fontWeight: 800 }}>{extendTimeSaving ? "..." : "Add"}</button></div>
                <div style={{ height: 1, background: t.border, margin: "10px 0" }} />
                <div style={{ color: t.textMuted, fontSize: 9, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", marginBottom: 6 }}>Reduce time</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>{[1,5,10].map((m) => <button key={`reduce-${m}`} disabled={extendTimeSaving || reduceTimeSaving || m * 60000 >= sessionRemainingMs} onClick={() => void reduceSessionTime(m)} style={{ height: 34, borderRadius: 8, border: `1px solid ${t.danger}55`, background: t.dangerBg, color: t.danger, cursor: m * 60000 >= sessionRemainingMs ? "not-allowed" : "pointer", opacity: m * 60000 >= sessionRemainingMs ? 0.45 : 1, fontWeight: 800 }}>-{m}</button>)}</div>
                <div style={{ display: "flex", gap: 6, marginTop: 8 }}><input type="number" min="1" step="1" value={reduceTimeInput} disabled={extendTimeSaving || reduceTimeSaving} onChange={(e) => setReduceTimeInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void reduceSessionTime(reduceTimeInput); }} placeholder="Custom min" style={{ width: 0, flex: 1, height: 34, padding: "0 9px", borderRadius: 8, border: `1px solid ${t.danger}55`, background: t.inputBg, color: t.textPrimary }}/><button disabled={extendTimeSaving || reduceTimeSaving} onClick={() => void reduceSessionTime(reduceTimeInput)} style={{ border: 0, borderRadius: 8, padding: "0 11px", background: t.dangerGradient, color: "#fff", fontWeight: 800 }}>{reduceTimeSaving ? "..." : "Reduce"}</button></div>
                {sessionExtensionMinutes !== 0 ? <div style={{ marginTop: 8, color: t.textMuted, fontSize: 10 }}>Net adjustment this session: {sessionExtensionMinutes > 0 ? "+" : ""}{sessionExtensionMinutes} min</div> : null}
              </div> : null}
            </div>
            <div ref={stopModeMenuRef} style={{ position: "relative", zIndex: 220, flexShrink: 0 }}>
              <button type="button" disabled={stopModeSaving} onClick={() => { if (sessionModeLocked) { showStopModeLockedMessage(); return; } setStopModeOpen((open) => !open); }} aria-haspopup="listbox" aria-expanded={stopModeOpen} style={{ height: 40, minWidth: 148, padding: "0 11px", borderRadius: 10, border: `1px solid ${stopModeOpen ? t.borderAccent : t.border}`, background: stopModeOpen ? t.surfaceGlassHover : t.surfaceGlass, color: stopMode === "AUTOMATIC" ? t.warning : stopMode === "MANUAL" ? t.info : t.success, display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: 9, cursor: stopModeSaving ? "wait" : sessionModeLocked ? "not-allowed" : "pointer", opacity: sessionModeLocked ? 0.62 : 1, fontFamily: "'Inter', sans-serif", fontSize: 11.5, fontWeight: 800, boxShadow: stopModeOpen ? `0 0 0 3px ${t.accentSoft}` : "none" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: stopMode === "AUTOMATIC" ? t.warning : stopMode === "MANUAL" ? t.info : t.success, boxShadow: `0 0 7px ${stopMode === "AUTOMATIC" ? t.warning : stopMode === "MANUAL" ? t.info : t.success}88` }} />{stopModeSaving ? "Saving..." : stopMode === "AUTOMATIC" ? "Automatic End" : stopMode === "MANUAL" ? "Manual End" : "Manual + Auto"}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: stopModeOpen ? "rotate(180deg)" : "rotate(0deg)" }}><polyline points="6 9 12 15 18 9" /></svg>
              </button>
              {stopModeOpen ? (
                <div role="listbox" aria-label="Session ending mode" style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 10000, width: 220, padding: 6, borderRadius: 12, background: t.surfaceSolid, border: `1px solid ${t.borderStrong}`, boxShadow: "0 18px 44px rgba(0,0,0,0.5)", overflow: "hidden" }}>
                  {[{ value: "MANUAL", label: "Manual End", color: t.info }, { value: "AUTOMATIC", label: "Automatic End", color: t.warning }, { value: "BOTH", label: "Manual + Auto", color: t.success }].map((option) => {
                    const active = option.value === stopMode;
                    return <button key={option.value} type="button" role="option" aria-selected={active} disabled={stopModeSaving} onClick={() => void updateStopMode(option.value)} style={{ width: "100%", height: 38, padding: "0 10px", border: "none", borderRadius: 8, background: active ? `${option.color}18` : "transparent", color: active ? option.color : t.textSecondary, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 9, cursor: stopModeSaving ? "wait" : "pointer", fontFamily: "'Inter', sans-serif", fontSize: 11.5, fontWeight: active ? 800 : 700, textAlign: "left" }}><span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: option.color }} />{option.label}</span>{active ? <span style={{ color: option.color }}>✓</span> : null}</button>;
                  })}
                </div>
              ) : null}
            </div>
            {isExamRunning && manualSessionEndAllowed ? (
              <GradientButton theme={theme} onClick={() => setConfirmEndOpen(true)} disabled={endingExam} gradient={t.warningGradient} glow={t.glowWarning}>
                {endingExam ? "Ending..." : isMultiSessionExam ? "End Current Session" : "End Exam"}
              </GradientButton>
            ) : null}
            {isMultiSessionExam && !isExamStopped ? (
              <GradientButton theme={theme} onClick={() => setConfirmStopOpen(true)} disabled={stoppingExam} gradient={t.dangerGradient} glow={t.glowDanger}>
                {stoppingExam ? "Stopping..." : "Stop Exam"}
              </GradientButton>
            ) : null}
            <GhostButton
              theme={theme}
              onClick={() => {
                setSelectedExam(selectedExam);
                setView("assign");
              }}
            >
              Assign
            </GhostButton>
            <GhostButton
              theme={theme}
              onClick={() => {
                loadExamById(selectedExamId);
                loadCandidates(selectedExamId);
                loadReentryRequests(selectedExamId);
                loadAttendance(selectedExamId);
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
                <polyline points="23 4 23 10 17 10" />
                <polyline points="1 20 1 14 7 14" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Refresh
            </GhostButton>
            <LogoutButton theme={theme} />
          </div>
        </div>
        {thresholdError ? (
          <div style={{ flexShrink: 0, padding: "8px 20px", background: t.dangerBg, borderBottom: `1px solid ${t.danger}55`, color: t.danger, fontSize: 11.5, fontWeight: 700 }}>
            {thresholdError}
          </div>
        ) : null}


        {/* Tabs + broadcast */}
        <div
          style={{
            minHeight: 52,
            background: t.surface,
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            borderBottom: `1px solid ${t.border}`,
            display: "flex",
            alignItems: "center",
            padding: "8px 20px",
            gap: 10,
            flexShrink: 0,
            flexWrap: "wrap",
            position: "relative",
            zIndex: 20,
          }}
        >
          <MonitorTabButton
            theme={theme}
            active={monitorTab === "grid"}
            label="Live Grid"
            onClick={() => setMonitorTab("grid")}
            icon={
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
              </svg>
            }
          />
          <MonitorTabButton theme={theme} active={monitorTab === "attendance"} label="Attendance" count={attendanceData?.total_assigned ?? candidates.length} onClick={() => setMonitorTab("attendance")} icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="9" cy="7" r="4"/><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><polyline points="16 11 18 13 22 9"/></svg>} />
          <MonitorTabButton
            theme={theme}
            active={monitorTab === "requests"}
            label="Requests"
            count={pendingRequestsCount}
            onClick={() => setMonitorTab("requests")}
            icon={
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            }
          />
        </div>

        {monitorTab === "attendance" ? (
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 20 }}>
            {attendanceLoading && !attendanceData ? <div style={{ padding: 60, textAlign: "center", color: t.textMuted }}>Loading attendance...</div> : attendanceError ? <div style={{ padding: 18, color: t.danger, background: t.dangerBg, borderRadius: 14 }}>{attendanceError}</div> : <div style={{ width: "min(1180px,100%)", display: "grid", gap: 16 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 12 }}>{[["Total Assigned",attendanceData?.total_assigned ?? candidates.length,t.accent],["Attended",attendanceData?.total_attended ?? 0,t.success],["Never Attended",attendanceData?.never_attended_count ?? 0,t.danger]].map(([label,value,color])=><div key={label} style={{ padding:16,borderRadius:15,background:t.cardSurface,border:`1px solid ${t.border}` }}><div style={{ color:t.textMuted,fontSize:9,fontWeight:800,textTransform:"uppercase" }}>{label}</div><div style={{ marginTop:7,color,fontSize:25,fontWeight:900 }}>{value}</div></div>)}</div>
              <div style={{ display:"flex",gap:8,flexWrap:"wrap" }}>{attendanceSessions.map((session)=>{const key=`SESSION_${session.session_number}`;const active=attendanceSession===key;return <button key={key} onClick={()=>setAttendanceSession(key)} style={{height:38,padding:"0 13px",borderRadius:10,border:`1px solid ${active?t.borderAccent:t.border}`,background:active?t.accentSoft:t.surfaceGlass,color:active?t.accent:t.textSecondary,cursor:"pointer",fontWeight:800}}>Session {session.session_number} • {session.attended_count}</button>})}<button onClick={()=>setAttendanceSession("NEVER_ATTENDED")} style={{height:38,padding:"0 13px",borderRadius:10,border:`1px solid ${attendanceSession==="NEVER_ATTENDED"?t.danger:t.border}`,background:attendanceSession==="NEVER_ATTENDED"?t.dangerBg:t.surfaceGlass,color:attendanceSession==="NEVER_ATTENDED"?t.danger:t.textSecondary,cursor:"pointer",fontWeight:800}}>Never Attended • {attendanceData?.never_attended_count ?? 0}</button></div>
              <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><h3 style={{margin:0,color:t.textPrimary}}>{attendanceSession==="NEVER_ATTENDED"?"Never Attended":`Session ${selectedAttendanceSession?.session_number||1} Attendance`}</h3><div style={{marginTop:4,color:t.textMuted,fontSize:11.5}}>{attendanceSession==="NEVER_ATTENDED"?"Candidates who did not participate in any session.":"Candidates who attended this session. A candidate can attend only one session."}</div></div><input value={attendanceSearch} onChange={(e)=>setAttendanceSearch(e.target.value)} placeholder="Search candidate, ID or email..." style={{width:310,height:40,padding:"0 12px",borderRadius:10,border:`1px solid ${t.border}`,background:t.inputBg,color:t.textPrimary}}/></div>
              <div style={{overflowX:"auto",borderRadius:15,border:`1px solid ${t.border}`,background:t.cardSurface}}><table style={{width:"100%",borderCollapse:"collapse",minWidth:980}}><thead><tr>{["Candidate","Candidate ID","Status","Session","Joined At","Left At","Participation Time"].map(label=><th key={label} style={{padding:12,textAlign:"left",color:t.textMuted,borderBottom:`1px solid ${t.border}`}}>{label}</th>)}</tr></thead><tbody>{filteredAttendanceRows.length===0?<tr><td colSpan="7" style={{padding:40,textAlign:"center",color:t.textMuted}}>No candidates in this attendance section.</td></tr>:filteredAttendanceRows.map(item=><tr key={item.assessment_id}><td style={{padding:12,borderBottom:`1px solid ${t.border}`}}><b>{item.candidate_name}</b><div style={{color:t.textMuted,fontSize:10}}>{item.candidate_email}</div></td><td style={{padding:12,borderBottom:`1px solid ${t.border}`}}>{item.candidate_id}</td><td style={{padding:12,borderBottom:`1px solid ${t.border}`,color:item.attended?t.success:t.danger,fontWeight:800}}>{item.attended?"Attended":"Never Attended"}</td><td style={{padding:12,borderBottom:`1px solid ${t.border}`}}>{item.session_number?`Session ${item.session_number}`:"—"}</td><td style={{padding:12,borderBottom:`1px solid ${t.border}`}}>{formatSystemDateTime(item.joined_at)}</td><td style={{padding:12,borderBottom:`1px solid ${t.border}`}}>{formatSystemDateTime(item.left_at)}</td><td style={{padding:12,borderBottom:`1px solid ${t.border}`,color:item.attended?t.info:t.textMuted,fontWeight:800}}>{item.attended?formatParticipationTime(item.participation_seconds,item.joined_at,item.left_at,clock.getTime()):"—"}</td></tr>)}</tbody></table></div>
            </div>}
          </div>
        ) : monitorTab === "requests" ? (
          <div
            style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 20 }}
          >
            {reentryRequests.length === 0 ? (
              <div
                style={{
                  color: t.textMuted,
                  textAlign: "center",
                  padding: "60px 0",
                  fontSize: 14,
                }}
              >
                No pending requests.
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gap: 12,
                  width: "min(900px, 100%)",
                  margin: 0,
                }}
              >
                {reentryRequests.map((req) => {
                  const meta = requestStatusMeta(req.status, t);
                  return (
                    <div
                      key={req.requestid}
                      style={{
                        background: t.cardSurface,
                        backdropFilter: "blur(20px)",
                        WebkitBackdropFilter: "blur(20px)",
                        border: `1px solid ${t.border}`,
                        borderRadius: 16,
                        padding: 18,
                        boxShadow:
                          t.name === "light"
                            ? "0 6px 20px rgba(20,28,60,0.07)"
                            : "none",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          marginBottom: 8,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: 15,
                            color: t.textPrimary,
                            fontFamily: "'Space Grotesk', sans-serif",
                          }}
                        >
                          {requestTypeLabel(req.type)} Request
                        </div>
                        <span
                          style={{
                            background: meta.gradient,
                            color: "#fff",
                            padding: "4px 11px",
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                            boxShadow: `0 4px 12px ${meta.color}44`,
                          }}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: t.textMuted,
                          marginBottom: 10,
                        }}
                      >
                        {req.candidatename ? `${req.candidatename} • ` : ""}
                        Candidate {req.candidateid} • Assessment{" "}
                        {req.assessmentid}
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          color: t.textSecondary,
                          marginBottom: 12,
                          lineHeight: 1.6,
                        }}
                      >
                        {req.reason || "No reason provided"}
                      </div>
                      {req.createdat && (
                        <div
                          style={{
                            fontSize: 11,
                            color: t.textMuted,
                            marginBottom: 8,
                          }}
                        >
                          Requested at{" "}
                          {new Date(req.createdat).toLocaleString()}
                        </div>
                      )}
                      {req.reviewedat && req.status !== "PENDING" && (
                        <div
                          style={{
                            fontSize: 11,
                            color: t.textMuted,
                            marginBottom: 8,
                          }}
                        >
                          Reviewed at{" "}
                          {new Date(req.reviewedat).toLocaleString()}
                        </div>
                      )}
                      {req.reviewreason && req.status !== "PENDING" && (
                        <div
                          style={{
                            fontSize: 12,
                            color: t.textSecondary,
                            marginBottom: 12,
                          }}
                        >
                          Review reason: {req.reviewreason}
                        </div>
                      )}
                      {req.type === "REENTRY" ? (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                            gap: 8,
                            marginBottom: 12,
                          }}
                        >
                          {[
                            ["Warnings", req.warningcount ?? req.warning_count ?? 0, t.warning],
                            ["Violations", req.violationcount ?? req.violation_count ?? 0, t.danger],
                            ["Limit", req.violationthreshold ?? req.violation_threshold ?? "-", t.danger],
                            ["Credibility", `${req.credibilityscore ?? req.credibility_score ?? 100}%`, t.accent],
                          ].map(([label, value, color]) => (
                            <div
                              key={label}
                              style={{
                                padding: "9px 6px",
                                borderRadius: 10,
                                textAlign: "center",
                                background: t.surfaceGlass,
                                border: `1px solid ${t.border}`,
                              }}
                            >
                              <div style={{ color: t.textMuted, fontSize: 8.5, fontWeight: 800, textTransform: "uppercase" }}>
                                {label}
                              </div>
                              <div style={{ marginTop: 4, color, fontSize: 16, fontWeight: 900 }}>
                                {value}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {req.status === "PENDING" ? (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          {req.type === "REENTRY" ? (
                            <GhostButton
                              theme={theme}
                              onClick={() => {
                                const candidate = candidates.find(
                                  (item) =>
                                    String(item.candidateid) ===
                                    String(req.candidateid),
                                );
                                if (candidate) {
                                  setSelectedCandidate(candidate);
                                  void loadCandidateIdentityReference(candidate.assessmentid);
                                  setCandidateEventTab("violations");
                                  setMonitorTab("grid");
                                  void loadMonitoringEvents(
                                    candidate.candidateid,
                                    selectedExamId,
                                  );
                                }
                              }}
                              style={{ padding: "8px 16px" }}
                            >
                              Review evidence
                            </GhostButton>
                          ) : null}
                          <GradientButton
                            theme={theme}
                            onClick={() => handleReentryReview(req, true)}
                            disabled={reviewingRequestId === req.requestid}
                            gradient={t.successGradient}
                            glow={t.glowSuccess}
                            style={{ padding: "8px 16px" }}
                          >
                            {reviewingRequestId === req.requestid
                              ? "Working..."
                              : "Approve"}
                          </GradientButton>
                          <GradientButton
                            theme={theme}
                            onClick={() => handleReentryReview(req, false)}
                            disabled={reviewingRequestId === req.requestid}
                            gradient={t.dangerGradient}
                            glow={t.glowDanger}
                            style={{ padding: "8px 16px" }}
                          >
                            {reviewingRequestId === req.requestid
                              ? "Working..."
                              : "Reject"}
                          </GradientButton>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: "flex",
              overflow: "hidden",
            }}
          >
            {/* LEFT: candidate grid + search */}
            <div
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div style={{ padding: "14px 20px 10px", flexShrink: 0 }}>
                <div style={{ position: "relative", maxWidth: 380 }}>
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={t.textMuted}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{
                      position: "absolute",
                      left: 13,
                      top: "50%",
                      transform: "translateY(-50%)",
                      pointerEvents: "none",
                    }}
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    value={candidateSearch}
                    onChange={(e) => setCandidateSearch(e.target.value)}
                    placeholder="Search candidates by name, ID or status..."
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      padding: "10px 12px 10px 38px",
                      fontSize: 13,
                      background: t.inputBg,
                      border: `1px solid ${t.border}`,
                      borderRadius: 11,
                      color: t.textPrimary,
                      outline: "none",
                      fontFamily: "'Inter', sans-serif",
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = t.accent;
                      e.target.style.boxShadow = `0 0 0 3px ${t.accentSoft}`;
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = t.border;
                      e.target.style.boxShadow = "none";
                    }}
                  />
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                  {liveCategories.map((category) => {
                    const active = liveCategoryFilter === category.key;
                    return <button key={category.key} type="button" onClick={() => setLiveCategoryFilter(category.key)} aria-pressed={active} style={{ minHeight: 34, padding: "0 12px", borderRadius: 999, border: `1px solid ${active ? category.color : t.border}`, background: active ? `${category.color}1f` : t.surfaceGlass, color: active ? category.color : t.textSecondary, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 7, fontSize: 11, fontWeight: 800, boxShadow: active ? `0 0 0 3px ${category.color}12` : "none" }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: category.color, boxShadow: active ? `0 0 7px ${category.color}` : "none" }} />{category.label}<span style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", background: active ? `${category.color}22` : t.surfaceGlassHover, color: active ? category.color : t.textMuted, fontSize: 9.5, fontWeight: 900 }}>{categoryCounts[category.key]}</span></button>;
                  })}
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  overflowX: "visible",
                  padding: "20px 34px 24px 20px",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
                  gap: 18,
                  alignContent: "start",
                }}
              >
                {candidates.length === 0 ? (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      textAlign: "center",
                      color: t.textMuted,
                      padding: "60px 0",
                      fontSize: 13.5,
                    }}
                  >
                    No candidates assigned yet.{" "}
                    <span
                      onClick={() => setView("assign")}
                      style={{
                        color: t.accent,
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                    >
                      Assign candidates
                    </span>
                  </div>
                ) : filteredCandidates.length === 0 ? (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      textAlign: "center",
                      color: t.textMuted,
                      padding: "50px 0",
                      fontSize: 13.5,
                    }}
                  >
                    {qq ? `No ${liveCategoryFilter.toLowerCase()} candidates match your search.` : `No candidates are currently classified as ${liveCategoryFilter.toLowerCase()}.`}
                  </div>
                ) : (
                  filteredCandidates.map((c) => (
                    <CandidateTile
                      key={c.candidateid}
                      c={c}
                      stream={candidateCameraStreams[String(c.candidateid)]}
                      connectionState={
                        candidateCameraStates[String(c.candidateid)]
                      }
                      isActive={
                        c.candidateid === selectedCandidate?.candidateid
                      }
                      unreadCount={
                        unreadPrivateMessages[String(c.candidateid)] || 0
                      }
                      onClick={() => {
                        const category = candidateCategory(c);
                        setSelectedCandidate(c);
                        void loadCandidateIdentityReference(c.assessmentid);
                        loadMonitoringEvents(c.candidateid, selectedExamId);
                        if (!["COMPLETED", "DISQUALIFIED"].includes(category)) {
                          requestCandidateCamera(c.candidateid, c.assessmentid);
                        }
                      }}
                      theme={theme}
                      category={candidateCategory(c)}
                    />
                  ))
                )}
              </div>
            </div>

            {/* RIGHT: detail panel — proper size + scrolling */}
            <div
              style={{
                width: 420,
                maxWidth: "38vw",
                minWidth: 380,
                flexShrink: 0,
                borderLeft: `1px solid ${t.border}`,
                background: t.panelBg,
                display: "flex",
                flexDirection: "column",
                height: "100%",
                minHeight: 0,
                overflow: "hidden",
                boxSizing: "border-box",
                transition: "background 0.55s ease, border-color 0.5s ease",
              }}
            >
              {!selectedCandidate ? (
                <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
                  <ChatWindow
                    examId={selectedExamId}
                    currentUser={user}
                    conversationType="GENERAL"
                    allowConversationSwitch={false}
                    title="Common chat"
                    embedded
                    theme={t}
                  />
                </div>
              ) : chatOpen ? (
                <>
                  <button
                    type="button"
                    onClick={() => setChatOpen(false)}
                    style={{
                      height: 52,
                      minHeight: 52,
                      width: "100%",
                      padding: "0 18px",
                      border: "none",
                      borderBottom: `1px solid ${t.border}`,
                      background: t.surfaceGlass,
                      color: t.textSecondary,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      cursor: "pointer",
                      flex: "0 0 52px",
                      boxSizing: "border-box",
                      position: "relative",
                      zIndex: 5,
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
                        width="15"
                        height="15"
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
                      Candidate details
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
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  <div style={{ flex: "1 1 0", height: 0, minHeight: 0, overflow: "hidden", boxSizing: "border-box" }}>
                    <ChatWindow
                      examId={selectedExamId}
                      assessmentId={selectedCandidate.assessmentid}
                      candidateId={selectedCandidate.candidateid}
                      currentUser={user}
                      selectedUserName={selectedCandidate.candidatename}
                      conversationType="PRIVATE"
                      embedded
                      theme={t}
                      initialUnreadCounts={{
                        PRIVATE: Number(unreadPrivateMessages[String(selectedCandidate.candidateid)] || 0),
                        GENERAL: Number(unreadCommonMessages || 0),
                      }}
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* FIXED HEADER */}
                  <div
                    style={{
                      padding: "18px 20px 16px",
                      borderBottom: `1px solid ${t.border}`,
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        marginBottom: 14,
                      }}
                    >
                      <div
                        className="avatar-gradient"
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 13,
                          color: "#fff",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 17,
                          fontWeight: 800,
                          flexShrink: 0,
                          fontFamily: "'Space Grotesk', sans-serif",
                        }}
                      >
                        {String(selectedCandidate.candidatename || "C")
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 17,
                            fontWeight: 700,
                            color: t.textPrimary,
                            fontFamily: "'Space Grotesk', sans-serif",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {selectedCandidate.candidatename}
                        </div>
                        <div
                          style={{
                            marginTop: 3,
                            fontSize: 11,
                            color: t.textMuted,
                            fontFamily: "'JetBrains Mono', monospace",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {selectedCandidate.candidateid}
                        </div>
                      </div>
                      <span
                        style={{
                          padding: "4px 12px",
                          borderRadius: 999,
                          fontSize: 11,
                          fontWeight: 800,
                          color: statusColor(selectedCandidate.status, t),
                          background: `${statusColor(selectedCandidate.status, t)}18`,
                          border: `1px solid ${statusColor(selectedCandidate.status, t)}55`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatStatus(selectedCandidate.status)}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                        gap: 8,
                      }}
                    >
                      {[
                        ["Warnings", selectedCandidate.warningcount, t.warning],
                        [
                          "Violations",
                          selectedCandidate.violationcount,
                          t.danger,
                        ],
                        [
                          "Credibility",
                          `${selectedCandidate.credibilityscore}%`,
                          t.accent,
                        ],
                      ].map(([label, value, color]) => (
                        <div
                          key={label}
                          style={{
                            minWidth: 0,
                            padding: "11px 6px",
                            borderRadius: 11,
                            background: t.surfaceGlass,
                            border: `1px solid ${t.border}`,
                            textAlign: "center",
                          }}
                        >
                          <div
                            style={{
                              fontSize: 8.5,
                              color: t.textMuted,
                              fontWeight: 800,
                              letterSpacing: 0.4,
                              textTransform: "uppercase",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {label}
                          </div>
                          <div
                            style={{
                              marginTop: 4,
                              fontSize: 19,
                              color,
                              fontWeight: 800,
                              fontFamily: "'Space Grotesk', sans-serif",
                            }}
                          >
                            {value}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                        gap: 8,
                        marginTop: 12,
                      }}
                    >
                      <GhostButton
                        theme={theme}
                        disabled={!canPauseSelected}
                        onClick={() =>
                          requestAction(selectedCandidate.assessmentid, "pause")
                        }
                        style={{ padding: "9px 6px", justifyContent: "center" }}
                      >
                        Pause
                      </GhostButton>
                      <GradientButton
                        theme={theme}
                        disabled={!canResumeSelected}
                        onClick={() =>
                          requestAction(
                            selectedCandidate.assessmentid,
                            "resume",
                          )
                        }
                        gradient={t.successGradient}
                        glow={t.glowSuccess}
                        style={{ padding: "9px 6px", width: "100%" }}
                      >
                        Resume
                      </GradientButton>
                      <GradientButton
                        theme={theme}
                        disabled={!canTerminateSelected}
                        onClick={() =>
                          requestAction(
                            selectedCandidate.assessmentid,
                            "terminate",
                          )
                        }
                        gradient={t.dangerGradient}
                        glow={t.glowDanger}
                        style={{ padding: "9px 6px", width: "100%" }}
                      >
                        Terminate
                      </GradientButton>
                    </div>
                  </div>

                  {/* SCROLLABLE MIDDLE: recent warnings and violations only. */}
                  <div
                    style={{
                      flex: "1 1 auto",
                      height: 0,
                      minHeight: 0,
                      overflowY: "auto",
                      overflowX: "hidden",
                      padding: "16px 20px 20px",
                      boxSizing: "border-box",
                      scrollbarGutter: "stable",
                    }}
                  >
                <div style={{ marginBottom: 14, padding: 12, borderRadius: 13, background: t.surfaceGlass, border: `1px solid ${t.border}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 9 }}>
                    <span style={{ color: t.textPrimary, fontSize: 11.5, fontWeight: 800 }}>PreCheck Reference Photo</span>
                    {candidateIdentityReference?.capturedAt ? <span style={{ color: t.textMuted, fontSize: 9.5 }}>{formatSystemDateTime(candidateIdentityReference.capturedAt)}</span> : null}
                  </div>
                  {candidateIdentityLoading ? <div style={{ height: 140, display: "grid", placeItems: "center", color: t.textMuted, fontSize: 11.5 }}>Loading captured photo...</div> : candidateIdentityReference?.imageUrl ? <img src={candidateIdentityReference.imageUrl} alt="Candidate PreCheck identity reference" style={{ display: "block", width: "100%", height: 180, objectFit: "cover", borderRadius: 10, background: "#050608", border: `1px solid ${t.borderStrong}` }} /> : <div style={{ minHeight: 80, display: "grid", placeItems: "center", padding: 12, color: candidateIdentityError ? t.danger : t.textMuted, background: candidateIdentityError ? t.dangerBg : "transparent", borderRadius: 10, fontSize: 11.5, textAlign: "center" }}>{candidateIdentityError || "No validated PreCheck photo is available for this candidate."}</div>}
                </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        marginBottom: 12,
                        position: "sticky",
                        top: -16,
                        zIndex: 2,
                        padding: "16px 0 10px",
                        background: t.panelBg,
                      }}
                    >
                      <div style={{ display: "flex", gap: 8, minWidth: 0 }}>
                        <button
                          type="button"
                          onClick={() => setCandidateEventTab("warnings")}
                          style={{
                            padding: "7px 11px",
                            borderRadius: 9,
                            border: `1px solid ${
                              candidateEventTab === "warnings"
                                ? t.warning + "88"
                                : t.border
                            }`,
                            background:
                              candidateEventTab === "warnings"
                                ? t.warningBg
                                : t.surfaceGlass,
                            color:
                              candidateEventTab === "warnings"
                                ? t.warning
                                : t.textSecondary,
                            cursor: "pointer",
                            fontSize: 10.5,
                            fontWeight: 800,
                          }}
                        >
                          Warnings {selectedCandidate?.warningcount ?? warningEvents.length}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCandidateEventTab("violations")}
                          style={{
                            padding: "7px 11px",
                            borderRadius: 9,
                            border: `1px solid ${
                              candidateEventTab === "violations"
                                ? t.danger + "88"
                                : t.border
                            }`,
                            background:
                              candidateEventTab === "violations"
                                ? t.dangerBg
                                : t.surfaceGlass,
                            color:
                              candidateEventTab === "violations"
                                ? t.danger
                                : t.textSecondary,
                            cursor: "pointer",
                            fontSize: 10.5,
                            fontWeight: 800,
                          }}
                        >
                          Violations {selectedCandidate?.violationcount ?? violationEvents.length}
                        </button>
                      </div>
                      <span
                        style={{
                          minWidth: 24,
                          height: 24,
                          padding: "0 8px",
                          borderRadius: 999,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: t.textSecondary,
                          background: t.surfaceGlass,
                          border: `1px solid ${t.border}`,
                          fontSize: 10.5,
                          fontWeight: 800,
                        }}
                      >
                        {selectedCandidateEventCount}
                      </span>
                    </div>

                    {eventsLoading ? (
                      <div
                        style={{
                          color: t.textMuted,
                          fontSize: 12.5,
                          padding: "26px 14px",
                          textAlign: "center",
                          background: t.surfaceGlass,
                          borderRadius: 12,
                          border: `1px dashed ${t.border}`,
                        }}
                      >
                        Loading monitoring events...
                      </div>
                    ) : selectedCandidateEvents.length === 0 ? (
                      <div
                        style={{
                          color: t.textMuted,
                          fontSize: 12.5,
                          padding: "26px 14px",
                          textAlign: "center",
                          background: t.surfaceGlass,
                          borderRadius: 12,
                          border: `1px dashed ${t.border}`,
                        }}
                      >
                        No {candidateEventTab === "warnings" ? "warnings" : "violations"} recorded.
                      </div>
                    ) : (
                      <div style={{ display: "grid", gap: 10 }}>
                        {selectedCandidateEvents.map((event, index) => {
                          const isWarning = candidateEventTab === "warnings";
                          const isDismissed = !isWarning && ["DISMISSED", "REJECTED"].includes(String(event.review_status ?? event.reviewstatus ?? event.status ?? "").toUpperCase());
                          const color = isDismissed ? t.success : isWarning ? t.warning : t.danger;
                          const label = isDismissed ? "Dismissed" : isWarning ? "Warning" : "Violation";
                          const detail = String(
                            event.detail ??
                              event.type ??
                              event.violation_type ??
                              "Monitoring event",
                          ).replaceAll("_", " ");
                          const message =
                            event.message ??
                            event.description ??
                            event.candidateaction ??
                            event.candidate_action ??
                            "No description";
                          const confidenceValue = Number(event.confidence);
                          const hasConfidence = Number.isFinite(confidenceValue);
                          const confidence = hasConfidence
                            ? confidenceValue <= 1
                              ? Math.round(confidenceValue * 100)
                              : Math.round(confidenceValue)
                            : null;

                          return (
                            <div
                              key={
                                event.violationid ??
                                event.violation_id ??
                                event.eventid ??
                                event.event_id ??
                                `${event.eventType}-${event.timestamp}-${index}`
                              }
                              style={{
                                background: t.surfaceGlass,
                                border: `1px solid ${color}55`,
                                borderLeft: `4px solid ${color}`,
                                borderRadius: 12,
                                padding: "12px 13px",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 10,
                                  marginBottom: 7,
                                }}
                              >
                                <span
                                  style={{
                                    color,
                                    background: `${color}18`,
                                    border: `1px solid ${color}44`,
                                    borderRadius: 999,
                                    padding: "3px 8px",
                                    fontSize: 9.5,
                                    fontWeight: 900,
                                    textTransform: "uppercase",
                                    letterSpacing: 0.5,
                                  }}
                                >
                                  {label}
                                </span>
                                <span style={{ color: t.textMuted, fontSize: 10.5 }}>
                                  {event.timestamp
                                    ? new Date(event.timestamp).toLocaleString()
                                    : "Time unavailable"}
                                </span>
                              </div>
                              <div
                                style={{
                                  color,
                                  fontSize: 12.5,
                                  fontWeight: 800,
                                  textTransform: "capitalize",
                                  marginBottom: 5,
                                }}
                              >
                                {detail}
                              </div>
                              <div
                                style={{
                                  color: t.textSecondary,
                                  fontSize: 12.5,
                                  lineHeight: 1.5,
                                  wordBreak: "break-word",
                                }}
                              >
                                {message}
                              </div>
                              {confidence !== null ? (
                                <div
                                  style={{
                                    marginTop: 7,
                                    color: t.textMuted,
                                    fontSize: 10.5,
                                  }}
                                >
                                  Confidence: {confidence}%
                                </div>
                              ) : null}
                              {!isWarning &&
                              Boolean(
                                event.evidenceavailable ??
                                  event.evidence_available ??
                                  event.evidenceobject ??
                                  event.evidence_object ??
                                  event.screenshotpath ??
                                  event.screenshot_path,
                              ) ? (
                                <button
                                  type="button"
                                  onClick={() => openViolationEvidence(event)}
                                  style={{
                                    marginTop: 10,
                                    width: "100%",
                                    minHeight: 36,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 8,
                                    borderRadius: 9,
                                    border: `1px solid ${t.danger}66`,
                                    background: t.dangerBg,
                                    color: t.danger,
                                    cursor: "pointer",
                                    fontSize: 11,
                                    fontWeight: 800,
                                  }}
                                >
                                  <svg
                                    width="15"
                                    height="15"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <rect x="3" y="3" width="18" height="18" rx="2" />
                                    <circle cx="8.5" cy="8.5" r="1.5" />
                                    <polyline points="21 15 16 10 5 21" />
                                  </svg>
                                  View captured evidence
                                </button>
                              ) : null}
                              {!isWarning ? (
                                  <button
                                    type="button"
                                    disabled={isDismissed || dismissingViolationId === (event.violationid ?? event.violation_id)}
                                    onClick={() => { setDismissViolationReason("False positive"); setDismissViolationModal(event); }}
                                    style={{ marginTop: 8, width: "100%", minHeight: 36, borderRadius: 9, border: `1px solid ${isDismissed ? t.success : t.accent}66`, background: isDismissed ? t.successBg : t.accentSoft, color: isDismissed ? t.success : t.accent, cursor: isDismissed ? "not-allowed" : "pointer", fontSize: 11, fontWeight: 800, opacity: isDismissed ? 0.85 : 1 }}
                                  >
                                    {isDismissed ? "Dismissed as false positive" : "Dismiss violation"}
                                  </button>
                                ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  {/* Expand chat into the complete right-side panel. */}
                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    style={{
                      minHeight: 48,
                      width: "100%",
                      padding: "0 20px",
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
                      {(() => {
                        const totalUnread = Number(unreadPrivateMessages[String(selectedCandidate?.candidateid || "")] || 0) + Number(unreadCommonMessages || 0);
                        return totalUnread > 0 ? (
                          <span aria-label={`${totalUnread} unread chat messages`} style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", background: t.danger, color: "#ffffff", fontSize: 10, fontWeight: 900, lineHeight: 1 }}>
                            {totalUnread > 99 ? "99+" : totalUnread}
                          </span>
                        ) : null;
                      })()}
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
        )}

        {/* End-exam confirmation */}
        <ConfirmModal
          open={confirmEndOpen}
          theme={theme}
          danger
          title={isMultiSessionExam ? "End current session?" : "End this exam?"}
          message={isMultiSessionExam ? "Candidates who entered this session will be finalized. Candidates who did not enter can attend a later session." : "This will close the exam for every candidate. Any active or paused sessions will be ended and cannot be resumed."}
          confirmLabel={isMultiSessionExam ? "Yes, end session" : "Yes, end exam"}
          cancelLabel="No, keep running"
          working={endingExam}
          onCancel={() => setConfirmEndOpen(false)}
          onConfirm={performEndExam}
        />

        <ConfirmModal
          open={confirmStopOpen}
          theme={theme}
          danger
          title="Stop this multi-session exam permanently?"
          message="This permanently closes the exam. Candidates who have not attended will lose access, and the exam cannot be started again."
          confirmLabel="Yes, stop permanently"
          cancelLabel="Cancel"
          working={stoppingExam}
          onCancel={() => setConfirmStopOpen(false)}
          onConfirm={performStopExam}
        />
        {/* Action reason modal */}
        <ReasonModal
          open={!!reasonModal}
          theme={theme}
          title={reasonMeta.title}
          actionLabel={reasonMeta.label}
          actionGradient={reasonMeta.gradient}
          actionGlow={reasonMeta.glow}
          reason={reasonText}
          onChange={setReasonText}
          onCancel={() => {
            if (!reasonWorking) {
              setReasonModal(null);
              setReasonText("");
            }
          }}
          onConfirm={performAction}
          working={reasonWorking}
        />

        {/* Themed request rejection modal */}
        <RequestRejectionModal
          open={!!requestRejectionModal}
          theme={theme}
          request={requestRejectionModal}
          reason={requestRejectionReason}
          onChange={setRequestRejectionReason}
          working={
            reviewingRequestId === requestRejectionModal?.requestid
          }
          onCancel={() => {
            if (!reviewingRequestId) {
              setRequestRejectionModal(null);
              setRequestRejectionReason("");
            }
          }}
          onConfirm={() =>
            handleReentryReview(
              requestRejectionModal,
              false,
              requestRejectionReason,
            )
          }
        />

        <ReasonModal
          open={!!dismissViolationModal}
          theme={theme}
          title="Dismiss violation"
          actionLabel="Dismiss violation"
          actionGradient={t.successGradient}
          actionGlow={t.glowSuccess}
          reason={dismissViolationReason}
          onChange={setDismissViolationReason}
          onCancel={() => { if (!dismissingViolationId) { setDismissViolationModal(null); setDismissViolationReason("False positive"); } }}
          onConfirm={dismissViolation}
          working={Boolean(dismissingViolationId)}
        />
        <EvidenceModal
          open={evidenceModalOpen}
          theme={theme}
          evidence={selectedEvidence}
          loading={evidenceLoading}
          error={evidenceError}
          onClose={() => {
            setEvidenceModalOpen(false);
            setEvidenceLoading(false);
            setEvidenceError("");
            setSelectedEvidence(null);
          }}
        />
        {/* Start / End transition overlay */}
        <TransitionOverlay
          open={!!transition}
          theme={theme}
          variant={transition?.variant}
          title={transition?.title}
          subtitle={transition?.subtitle}
        />
      </div>
    );
  }

  return null;
}
