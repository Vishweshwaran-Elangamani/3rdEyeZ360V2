export const IDENTITY_STABLE_FRAMES = 3;

export const VOICE_PARAGRAPH =
  "I confirm that I am the registered candidate completing this assessment without assistance.";

export const VOICE_PARAGRAPH_INTERVIEW =
  "I confirm that I am the registered candidate completing this interview without assistance.";

export function readStoredToken() {
  for (const key of ["access_token", "accessToken", "token", "authToken"]) {
    const value = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (value) return value;
  }
  return null;
}

export function normalizeStatusKey(status) {
  return String(status ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, "");
}

const STATUS_LABELS = {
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

const SUCCESS_STATUSES = [
  "RUNNING",
  "ACTIVE",
  "READY",
  "APPROVED",
  "LATEENTRYAPPROVED",
  "REENTRYAPPROVED",
  "COMPLETED",
];

const WARNING_STATUSES = [
  "PENDING",
  "PAUSED",
  "INTERRUPTED",
  "LATEENTRYREQUESTED",
  "REENTRYREQUESTED",
];

const DANGER_STATUSES = [
  "LOCKED",
  "TERMINATED",
  "REJECTED",
  "LATEENTRYREJECTED",
  "REENTRYREJECTED",
  "CANCELLED",
  "CANCELED",
];

export function formatStatus(status) {
  if (
    status === undefined ||
    status === null ||
    String(status).trim() === "" ||
    String(status).trim() === "—"
  ) {
    return "—";
  }

  const normalizedStatus = normalizeStatusKey(status);
  if (STATUS_LABELS[normalizedStatus]) {
    return STATUS_LABELS[normalizedStatus];
  }

  return String(status)
    .trim()
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function getStatusTone(status) {
  const normalizedStatus = normalizeStatusKey(status);
  if (SUCCESS_STATUSES.includes(normalizedStatus)) return "success";
  if (WARNING_STATUSES.includes(normalizedStatus)) return "warning";
  if (DANGER_STATUSES.includes(normalizedStatus)) return "danger";
  return "primary";
}

export function getStatusColor(status, t) {
  const tone = getStatusTone(status);
  if (tone === "success") return t.success;
  if (tone === "warning") return t.warning;
  if (tone === "danger") return t.danger;
  return t.textPrimary;
}

export function toIdentityImageSource(payload) {
  const directUrl = payload?.data_url || payload?.image_url || payload?.imageurl || null;
  if (directUrl) return String(directUrl);
  const raw =
    payload?.image_b64 ||
    payload?.imageb64 ||
    payload?.reference_frame ||
    payload?.frame ||
    null;
  if (!raw) return null;
  const value = String(raw).trim();
  if (!value) return null;
  return value.startsWith("data:") ? value : `data:image/jpeg;base64,${value}`;
}

export function buildPreCheckExamView(exam, isInterview, interviewAssignmentId) {
  const parseIso = (val) => {
    if (!val) return null;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const schedStart = parseIso(exam?.scheduled_start_at || exam?.scheduledStartAt);
  const schedEnd = parseIso(exam?.scheduled_end_at || exam?.scheduledEndAt);

  const pad2 = (n) => String(n).padStart(2, "0");
  const fmtDate = (d) =>
    `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  const fmtHHMM = (d) => `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;

  const rawDate = exam?.date || (schedStart ? fmtDate(schedStart) : "");
  const rawStart =
    exam?.starttime || exam?.start_time || (schedStart ? fmtHHMM(schedStart) : "");
  const rawEnd = exam?.endtime || exam?.end_time || (schedEnd ? fmtHHMM(schedEnd) : "");

  const format12h = (hhmm) => {
    if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return hhmm || "—";
    const [h, m] = String(hhmm).trim().split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, "0")} ${period}`;
  };

  const formatDisplayDate = (dateStr) => {
    if (!dateStr) return "—";
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())) {
      const [y, mo, da] = String(dateStr).trim().split("-").map(Number);
      const dt = new Date(y, mo - 1, da);
      if (!Number.isNaN(dt.getTime())) {
        return dt.toLocaleDateString(undefined, {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        });
      }
    }
    return dateStr;
  };

  const websites = Array.isArray(exam?.allowedwebsites)
    ? exam.allowedwebsites
    : Array.isArray(exam?.allowed_websites)
      ? exam.allowed_websites
      : [];
  const apps = Array.isArray(exam?.allowedapplications)
    ? exam.allowedapplications
    : Array.isArray(exam?.allowed_applications)
      ? exam.allowed_applications
      : [];

  return {
    name: exam?.name || (isInterview ? "Upcoming Interview" : "Upcoming Exam"),
    assessmentid: exam?.assessmentid || exam?.assessmentId || exam?.assessment_id || "—",
    displayAssignmentId: isInterview
      ? interviewAssignmentId ||
        exam?.source_assignment_id ||
        exam?.assessmentid ||
        exam?.assessmentId ||
        exam?.assessment_id ||
        "—"
      : exam?.assessmentid || exam?.assessmentId || exam?.assessment_id || "—",
    examid: exam?.examid || exam?.examId || exam?.exam_id || "—",
    durationminutes: exam?.durationminutes || exam?.duration_minutes || "—",
    date: formatDisplayDate(rawDate),
    starttime: rawStart ? format12h(rawStart) : "—",
    endtime: rawEnd ? format12h(rawEnd) : "—",
    status: exam?.status || exam?.interview_status || "—",
    examstatus: exam?.examstatus || exam?.exam_status || exam?.status || "—",
    interviewMode: String(exam?.interview_mode || "").toUpperCase(),
    allowedwebsites: websites,
    allowedapplications: apps,
  };
}
