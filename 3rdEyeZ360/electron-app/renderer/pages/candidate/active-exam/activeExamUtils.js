export const TERMINAL_ASSESSMENT_STATUSES = new Set(["TERMINATED", "COMPLETED"]);
export const TERMINAL_EXAM_STATUSES = new Set(["COMPLETED", "TERMINATED", "STOPPED"]);

export function getAssessmentTimerStorageKey(assessmentId) {
  return assessmentId ? `3rdeyez360.assessment-timer.${assessmentId}` : null;
}

/* ============= Data helpers ============= */

export function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return null;
}
export function toUpper(value) {
  return String(value ?? "")
    .trim()
    .toUpperCase();
}
export function canonicalStatus(value) {
  return toUpper(value).replace(/\s+/g, "").replace(/_/g, "");
}

export function formatStatus(status) {
  if (
    status === undefined ||
    status === null ||
    String(status).trim() === "" ||
    String(status).trim() === "—"
  ) {
    return "—";
  }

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

  const key = canonicalStatus(status).replace(/-/g, "");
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
export function normalizeSites(...sources) {
  const unique = new Set();
  for (const source of sources) {
    if (!Array.isArray(source)) continue;
    for (const item of source) {
      const value = String(item || "").trim();
      if (value) unique.add(value);
    }
  }
  return Array.from(unique);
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
export function normalizeExam(raw) {
  if (!raw) return null;
  const status = toUpper(pick(raw.examstatus, raw.exam_status, raw.status, ""));
  return {
    ...raw,
    examid: pick(raw.examid, raw.exam_id),
    assessmentid: pick(raw.assessmentid, raw.assessment_id),
    candidateid: pick(raw.candidateid, raw.candidate_id),
    name: pick(raw.name, raw.examname, raw.exam_name, "Exam"),
    description: pick(raw.description, raw.examdescription, raw.exam_description, ""),
    date: pick(raw.date, raw.examdate, raw.exam_date, "—"),
    starttime: pick(raw.starttime, raw.start_time, raw.examstarttime, raw.exam_start_time, "—"),
    endtime: pick(raw.endtime, raw.end_time, raw.examendtime, raw.exam_end_time, "—"),
    durationminutes: Number(pick(raw.durationminutes, raw.duration_minutes, 0) || 0),
    timeextensionminutes: Number(
      pick(raw.timeextensionminutes, raw.time_extension_minutes, 0) || 0,
    ),
    startedat: pick(raw.startedat, raw.started_at),
    sessiondeadlineat: pick(raw.sessiondeadlineat, raw.session_deadline_at),
    pausedremainingseconds: pick(raw.pausedremainingseconds, raw.paused_remaining_seconds),
    instructions: pick(raw.instructions, ""),
    allowedwebsites: normalizeSites(raw.allowedwebsites, raw.allowed_websites),
    allowedapplications: Array.isArray(pick(raw.allowedapplications, raw.allowed_applications))
      ? pick(raw.allowedapplications, raw.allowed_applications)
      : [],
    status,
    examstatus: status,
    examtype: toUpper(pick(raw.examtype, raw.exam_type, "SINGLE_SESSION")),
    sessionnumber: Number(pick(raw.sessionnumber, raw.session_number, 0)) || 0,
    permanentlystopped: Boolean(pick(raw.permanentlystopped, raw.permanently_stopped, false)),
    stopmode: toUpper(pick(raw.stopmode, raw.stop_mode, "BOTH")),
  };
}
export function normalizeAssessment(raw) {
  if (!raw) return null;
  const status = toUpper(pick(raw.assessmentstatus, raw.assessment_status, raw.status, ""));
  const finalstatus = toUpper(pick(raw.finalstatus, raw.final_status, ""));
  const examstatus = toUpper(
    pick(raw.examstatus, raw.exam_status, raw.runtimestatus, raw.status_exam, ""),
  );
  return {
    ...raw,
    assessmentid: pick(raw.assessmentid, raw.assessment_id),
    examid: pick(raw.examid, raw.exam_id),
    candidateid: pick(raw.candidateid, raw.candidate_id),
    examinerid: pick(raw.examinerid, raw.examiner_id),
    name: pick(raw.name, raw.examname, raw.exam_name, "Upcoming Exam"),
    description: pick(raw.description, raw.examdescription, raw.exam_description, ""),
    date: pick(raw.date, raw.examdate, raw.exam_date, "—"),
    starttime: pick(raw.starttime, raw.start_time, raw.examstarttime, raw.exam_start_time, "—"),
    endtime: pick(raw.endtime, raw.end_time, raw.examendtime, raw.exam_end_time, "—"),
    durationminutes: Number(pick(raw.durationminutes, raw.duration_minutes, 0) || 0),
    timeextensionminutes: Number(
      pick(raw.timeextensionminutes, raw.time_extension_minutes, 0) || 0,
    ),
    startedat: pick(raw.startedat, raw.started_at),
    sessiondeadlineat: pick(raw.sessiondeadlineat, raw.session_deadline_at),
    pausedremainingseconds: pick(raw.pausedremainingseconds, raw.paused_remaining_seconds),
    instructions: pick(raw.instructions, ""),
    allowedwebsites: normalizeSites(raw.allowedwebsites, raw.allowed_websites),
    allowedapplications: Array.isArray(pick(raw.allowedapplications, raw.allowed_applications))
      ? pick(raw.allowedapplications, raw.allowed_applications)
      : [],
    status,
    assessmentstatus: status,
    finalstatus,
    examstatus,
    examtype: toUpper(pick(raw.examtype, raw.exam_type, "SINGLE_SESSION")),
    sessionnumber: Number(pick(raw.sessionnumber, raw.session_number, 0)) || 0,
    permanentlystopped: Boolean(pick(raw.permanentlystopped, raw.permanently_stopped, false)),
    stopmode: toUpper(pick(raw.stopmode, raw.stop_mode, "BOTH")),
    isfinalized: Boolean(pick(raw.isfinalized, raw.is_finalized, false)),
  };
}
export function getExamStatus(source) {
  return canonicalStatus(pick(source?.examstatus, source?.exam_status, source?.status, ""));
}
export function getAssessmentStatus(source) {
  return canonicalStatus(
    pick(source?.assessmentstatus, source?.assessment_status, source?.status, ""),
  );
}
export function getFinalStatus(source) {
  return canonicalStatus(pick(source?.finalstatus, source?.final_status, ""));
}
export function safeHost(url) {
  try {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    return new URL(normalized).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function formatViolationLabel(value) {
  const raw = String(value || "Violation").trim();
  return raw
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
export function formatViolationTime(value) {
  if (!value) return "—";
  const timestamp = parseServerDateMs(value);
  return timestamp > 0 ? new Date(timestamp).toLocaleString() : "—";
}
export function findIdentityContinuitySignal(payload) {
  const queue = [payload];
  const visited = new Set();
  while (queue.length) {
    const value = queue.shift();
    if (!value || typeof value !== "object" || visited.has(value)) continue;
    visited.add(value);
    const type = String(
      pick(
        value.type,
        value.detector,
        value.category,
        value.violationtype,
        value.violation_type,
        "",
      ),
    ).toLowerCase();
    const detail = String(
      pick(
        value.detail,
        value.issue,
        value.reason,
        value.violationdetail,
        value.violation_detail,
        "",
      ),
    ).toLowerCase();
    const decision = String(
      pick(
        value.identity_decision,
        value.identityDecision,
        value.continuity_decision,
        value.decision,
        "",
      ),
    ).toUpperCase();
    const identityRelated =
      type.includes("identity") ||
      type.includes("continuity") ||
      detail.includes("different_person") ||
      detail.includes("identity_mismatch") ||
      ["DIFFERENT_PERSON", "CONTINUITY_REVIEW_REQUIRED", "SAME_PERSON"].includes(decision);
    if (identityRelated) {
      const mismatch =
        decision === "DIFFERENT_PERSON" ||
        decision === "CONTINUITY_REVIEW_REQUIRED" ||
        detail.includes("different_person") ||
        detail.includes("identity_mismatch");
      const samePerson = decision === "SAME_PERSON" || detail === "same_person";
      if (mismatch || samePerson) {
        return {
          mismatch,
          samePerson,
          decision: decision || (mismatch ? "DIFFERENT_PERSON" : "SAME_PERSON"),
          similarity: pick(value.identity_similarity, value.identitySimilarity, value.similarity),
          message: pick(
            value.message,
            value.warningmessage,
            value.warning_message,
            mismatch
              ? "The person currently visible does not match the validated PreCheck reference photo."
              : "The registered candidate is visible again.",
          ),
        };
      }
    }
    for (const child of Object.values(value)) {
      if (Array.isArray(child)) queue.push(...child);
      else if (child && typeof child === "object") queue.push(child);
    }
  }
  return null;
}
