export function parseServerDateMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const text = String(value).trim();
  if (!text) return 0;
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const ts = new Date(hasTz ? text : `${text}Z`).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function formatDateTime(value, fallback = "Not available") {
  const ts = parseServerDateMs(value);
  if (!ts) return fallback;
  return new Date(ts).toLocaleString();
}

export function formatDuration(startValue, endValue) {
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

export function formatStatusLabel(status) {
  const s = String(status || "ASSIGNED")
    .trim()
    .toUpperCase();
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

export function statusTone(status, t) {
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

export function timelineEventMeta(eventName, t) {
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

export function sanitizeFileName(value) {
  return (
    String(value || "interview-report")
      .trim()
      .replace(/[^a-z0-9_-]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "interview-report"
  );
}

export function downloadFile(content, mimeType, fileName) {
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

export function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function escapeHtml(value) {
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

export const EXPORT_COLUMNS = [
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

export function buildExportRows(reportData) {
  return (Array.isArray(reportData?.candidates) ? reportData.candidates : []).map((c) => ({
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
    "Violation Timings": (c.violations || []).map((v) => formatDateTime(v.timestamp)).join(" | "),
    "Violation Details": (c.violations || [])
      .map(
        (v) =>
          `[${v.review_status || "PENDING"}] ${String(v.type || v.detail || "Violation").replaceAll(
            "_",
            " ",
          )}: ${v.message || v.detail || "Violation recorded"}`,
      )
      .join(" | "),
  }));
}

export function exportCsv(reportData) {
  if (!reportData) return;
  const rows = buildExportRows(reportData);
  const csv = [
    EXPORT_COLUMNS.map(csvCell).join(","),
    ...rows.map((row) => EXPORT_COLUMNS.map((col) => csvCell(row[col])).join(",")),
  ].join("\r\n");
  downloadFile(
    `\uFEFF${csv}`,
    "text/csv;charset=utf-8",
    `${sanitizeFileName(reportData?.interview?.name)}-interview-report.csv`,
  );
}

export function exportExcel(reportData) {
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
    .map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`)
    .join("")}</table><br><table class="data"><thead><tr>${EXPORT_COLUMNS.map(
    (col) => `<th>${escapeHtml(col)}</th>`,
  ).join("")}</tr></thead><tbody>${rows
    .map(
      (row) =>
        `<tr>${EXPORT_COLUMNS.map(
          (col) =>
            `<td${
              ["Credibility Score (%)", "Violation Count", "Re-entry Requests"].includes(col)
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

export function statusToneKey(status) {
  const s = String(status || "").toUpperCase();
  if (["COMPLETED", "APPROVED", "ACTIVE", "STARTED", "RUNNING"].includes(s)) return "success";
  if (["TERMINATED", "REJECTED", "DISMISSED"].includes(s)) return "danger";
  if (["PAUSED", "PENDING"].includes(s)) return "warning";
  return "accent";
}

export function timelineEventTone(eventName) {
  const key = String(eventName || "").toUpperCase();
  switch (key) {
    case "INTERVIEW_STARTED":
      return { label: "Interview Started", tone: "accent" };
    case "JOINED":
      return { label: "Candidate Joined", tone: "success" };
    case "LEFT_DISCONNECTED":
      return { label: "Left / Disconnected", tone: "danger" };
    case "REENTRY_REQUESTED":
      return { label: "Re-entry Requested", tone: "warning" };
    case "REENTRY_APPROVED":
      return { label: "Re-entry Approved", tone: "success" };
    case "REENTRY_REJECTED":
      return { label: "Re-entry Rejected", tone: "danger" };
    case "REJOINED":
      return { label: "Candidate Rejoined", tone: "info" };
    case "PAUSED":
      return { label: "Interview Paused", tone: "warning" };
    case "RESUMED":
      return { label: "Interview Resumed", tone: "success" };
    case "INTERVIEW_COMPLETED":
      return { label: "Interview Completed", tone: "success" };
    case "INTERVIEW_TERMINATED":
      return { label: "Interview Terminated", tone: "danger" };
    default:
      return { label: key.replaceAll("_", " ") || "Session Event", tone: "neutral" };
  }
}
