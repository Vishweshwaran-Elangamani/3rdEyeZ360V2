/* ============= Data normalizers ============= */

export const STATUS_KEY = {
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

export function statusColor(status, t) {
  const key = STATUS_KEY[String(status || "").toUpperCase()];
  return t[key] || t.textMuted;
}

export function normalizeStatusKey(status) {
  return String(status ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, "");
}

export function formatStatus(status) {
  if (status === undefined || status === null || String(status).trim() === "") return "Unknown";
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

export function parseServerDateMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const text = String(value).trim();
  if (!text) return 0;
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const timestamp = new Date(hasTimezone ? text : `${text}Z`).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}
export function formatReportDateTime(value) {
  const timestamp = parseServerDateMs(value);
  if (!timestamp) return "Not available";
  return new Date(timestamp).toLocaleString();
}
export function formatSystemDateTime(value) {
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
export function formatParticipationTime(secondsValue, startValue, endValue, nowValue = Date.now()) {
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
export function formatReportDuration(startValue, endValue) {
  const start = parseServerDateMs(startValue);
  const end = parseServerDateMs(endValue);
  if (!start) return "Not started";
  if (!end || end < start) return "In progress";
  const totalMinutes = Math.max(0, Math.round((end - start) / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

export {
  sanitizeReportFileName,
  downloadReportFile,
  csvValue,
  reportExportColumns,
  createReportExportRows,
  exportCumulativeReportCsv,
  escapeExcelHtml,
  exportCumulativeReportExcel,
} from "../report/examinerReportExport";

export function identityImageSource(payload) {
  const directUrl = payload?.data_url || payload?.image_url || payload?.imageurl || null;
  if (directUrl) return String(directUrl);
  const raw = payload?.image_b64 || payload?.imageb64 || null;
  if (!raw) return null;
  const value = String(raw).trim();
  if (!value) return null;
  return value.startsWith("data:") ? value : `data:image/jpeg;base64,${value}`;
}

export function normalizeReportCandidate(candidate) {
  return {
    ...candidate,
    assessmentid: candidate.assessmentid ?? candidate.assessment_id ?? "",
    candidateid: candidate.candidateid ?? candidate.candidate_id ?? "",
    candidatename:
      candidate.candidatename ?? candidate.candidate_name ?? candidate.candidateid ?? "Candidate",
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
export function normalizeProject(project) {
  if (!project) return null;
  const id = project.project_id ?? project.projectid ?? null;
  const name = project.project_name ?? project.projectname ?? project.name ?? id;
  if (!id || !name || String(id).trim().toUpperCase() === "ALL") return null;
  return {
    ...project,
    project_id: String(id).trim(),
    projectid: String(id).trim(),
    project_name: String(name).trim(),
    projectname: String(name).trim(),
  };
}

export function normalizeExam(exam) {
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
    timeextensionminutes:
      Number(exam.timeextensionminutes ?? exam.time_extension_minutes ?? 0) || 0,
    sessiondeadlineat: exam.sessiondeadlineat ?? exam.session_deadline_at ?? null,
    examtype: String(exam.examtype ?? exam.exam_type ?? "SINGLE_SESSION").toUpperCase(),
    timeframes: exam.timeframes ?? exam.flexibleintervals ?? exam.flexible_intervals ?? [],
    sessionnumber: Number(exam.sessionnumber ?? exam.session_number ?? 0),
    permanentlystopped: Boolean(exam.permanentlystopped ?? exam.permanently_stopped),
    project_id: exam.project_id ?? exam.projectid ?? null,
    projectid: exam.projectid ?? exam.project_id ?? null,
    project_name: exam.project_name ?? exam.projectname ?? exam.project_name_snapshot ?? "",
    projectname: exam.projectname ?? exam.project_name ?? exam.project_name_snapshot ?? "",
    is_global: Boolean(
      exam.is_global ??
      exam.isglobal ??
      String(exam.project_id ?? exam.projectid ?? "").toUpperCase() === "ALL",
    ),
    isglobal: Boolean(
      exam.isglobal ??
      exam.is_global ??
      String(exam.project_id ?? exam.projectid ?? "").toUpperCase() === "ALL",
    ),
    stopmode: String(exam.stopmode ?? exam.stop_mode ?? "BOTH").toUpperCase(),
    violationthreshold: Math.max(
      1,
      Number(exam.violationthreshold ?? exam.violation_threshold ?? exam.threshold ?? 10) || 10,
    ),
  };
}

export function normalizeCandidate(c) {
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
    starttime:
      c.starttime ??
      c.start_time ??
      c.startedat ??
      c.started_at ??
      c.joinedat ??
      c.joined_at ??
      null,
    attendedsessionnumber:
      c.attendedsessionnumber ??
      c.attended_session_number ??
      c.sessionnumber ??
      c.session_number ??
      null,
    finalstatus: c.finalstatus ?? c.final_status ?? "",
    finalizedreason: c.finalizedreason ?? c.finalized_reason ?? "",
    isfinalized: Boolean(c.isfinalized ?? c.is_finalized),
    thresholdreached: Boolean(c.thresholdreached ?? c.threshold_reached),
  };
}

export function normalizeRequest(r) {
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

export function examStatusMeta(status, t) {
  const s = String(status || "").toUpperCase();
  if (s === "RUNNING") return { label: "Running", color: t.success, gradient: t.successGradient };
  if (s === "DRAFT")
    return {
      label: "Draft",
      color: t.textMuted,
      gradient: `linear-gradient(135deg, ${t.textMuted}, ${t.textFaint})`,
    };
  if (s === "PUBLISHED") return { label: "Published", color: t.accent, gradient: t.accentGradient };
  if (s === "COMPLETED")
    return {
      label: "Completed",
      color: t.textSecondary,
      gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
    };
  if (s === "STOPPED") return { label: "Stopped", color: t.danger, gradient: t.dangerGradient };
  if (s === "TERMINATED")
    return { label: "Terminated", color: t.danger, gradient: t.dangerGradient };
  return {
    label: status || "Unknown",
    color: t.textSecondary,
    gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
  };
}

export function requestTypeLabel(type) {
  const t = String(type || "").toUpperCase();
  if (t === "REENTRY" || t === "RE-ENTRY") return "Re-entry";
  if (t === "LATEENTRY" || t === "LATE_ENTRY") return "Late entry";
  return t || "Request";
}

export function requestStatusMeta(status, t) {
  const s = String(status || "").toUpperCase();
  if (s === "PENDING") return { color: t.warning, gradient: t.warningGradient, label: "Pending" };
  if (s === "APPROVED") return { color: t.success, gradient: t.successGradient, label: "Approved" };
  if (s === "REJECTED") return { color: t.danger, gradient: t.dangerGradient, label: "Rejected" };
  return {
    color: t.textSecondary,
    gradient: `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`,
    label: status || "Unknown",
  };
}
