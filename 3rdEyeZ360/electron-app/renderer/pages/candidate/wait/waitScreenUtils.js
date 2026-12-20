export const TERMINAL_ASSESSMENT_STATUSES = new Set(["TERMINATED", "LOCKED", "COMPLETED"]);
export const TERMINAL_EXAM_STATUSES = new Set(["COMPLETED", "TERMINATED", "STOPPED"]);

export const APPROVED_ENTRY_STATUSES = new Set([
  "ASSIGNED",
  "READY",
  "ACTIVE",
  "PAUSED",
  "REENTRYAPPROVED",
  "REENTRY_APPROVED",
  "LATEENTRYAPPROVED",
  "LATEENTRY_APPROVED",
]);

export const PENDING_ENTRY_STATUSES = new Set([
  "REENTRYREQUESTED",
  "REENTRY_REQUESTED",
  "LATEENTRYREQUESTED",
  "LATEENTRY_REQUESTED",
  "PENDING",
]);

export const REJECTED_ENTRY_STATUSES = new Set([
  "REENTRYREJECTED",
  "REENTRY_REJECTED",
  "LATEENTRYREJECTED",
  "LATEENTRY_REJECTED",
  "REJECTED",
]);

export function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }
  return null;
}

export function toUpper(value) {
  return String(value ?? "").trim().toUpperCase();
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

export function normalizeExam(raw) {
  if (!raw) return null;
  const examStatus = toUpper(
    pick(
      raw.examstatus,
      raw.exam_status,
      raw.examStatus,
      raw.runtime_status,
      raw.runtimestatus,
      raw.status,
    ),
  );
  return {
    ...raw,
    examid: pick(raw.examid, raw.exam_id),
    assessmentid: pick(raw.assessmentid, raw.assessment_id),
    candidateid: pick(raw.candidateid, raw.candidate_id),
    name: pick(raw.name, raw.examname, raw.exam_name, "Exam"),
    date: pick(raw.date, raw.examdate, raw.exam_date, "—"),
    starttime: pick(raw.starttime, raw.start_time, raw.examstarttime, raw.exam_start_time, "—"),
    endtime: pick(raw.endtime, raw.end_time, raw.examendtime, raw.exam_end_time, "—"),
    durationminutes: Number(pick(raw.durationminutes, raw.duration_minutes, 0)) || 0,
    allowedwebsites: normalizeSites(raw.allowedwebsites, raw.allowed_websites),
    allowedapplications: normalizeSites(raw.allowedapplications, raw.allowed_applications),
    status: examStatus,
    examstatus: examStatus,
    examtype: toUpper(pick(raw.examtype, raw.exam_type, "SINGLE_SESSION")),
    sessionnumber: Number(pick(raw.sessionnumber, raw.session_number, 0)) || 0,
    permanentlystopped: Boolean(pick(raw.permanentlystopped, raw.permanently_stopped, false)),
  };
}

export function normalizeAssessment(raw) {
  if (!raw) return null;
  const assessmentStatus = toUpper(
    pick(
      raw.assessmentstatus,
      raw.assessment_status,
      raw.assessmentStatus,
      raw.status,
      raw.finalstatus,
      raw.final_status,
    ),
  );
  const finalStatus = toUpper(pick(raw.finalstatus, raw.final_status));
  const examStatus = toUpper(
    pick(
      raw.examstatus,
      raw.exam_status,
      raw.examStatus,
      raw.status_exam,
      raw.runtime_status,
      raw.runtimestatus,
    ),
  );
  return {
    ...raw,
    assessmentid: pick(raw.assessmentid, raw.assessment_id),
    examid: pick(raw.examid, raw.exam_id),
    candidateid: pick(raw.candidateid, raw.candidate_id),
    name: pick(raw.name, raw.examname, raw.exam_name, "Upcoming Exam"),
    date: pick(raw.date, raw.examdate, raw.exam_date, "—"),
    starttime: pick(raw.starttime, raw.start_time, raw.examstarttime, raw.exam_start_time, "—"),
    endtime: pick(raw.endtime, raw.end_time, raw.examendtime, raw.exam_end_time, "—"),
    durationminutes: Number(pick(raw.durationminutes, raw.duration_minutes, 0)) || 0,
    allowedwebsites: normalizeSites(raw.allowedwebsites, raw.allowed_websites),
    allowedapplications: normalizeSites(raw.allowedapplications, raw.allowed_applications),
    status: assessmentStatus,
    assessmentstatus: assessmentStatus,
    finalstatus: finalStatus,
    examstatus: examStatus,
    examtype: toUpper(pick(raw.examtype, raw.exam_type, "SINGLE_SESSION")),
    sessionnumber: Number(pick(raw.sessionnumber, raw.session_number, 0)) || 0,
    permanentlystopped: Boolean(pick(raw.permanentlystopped, raw.permanently_stopped, false)),
    isfinalized: Boolean(pick(raw.isfinalized, raw.is_finalized, false)),
  };
}

export function getExamStatus(exam) {
  return toUpper(pick(exam?.examstatus, exam?.status));
}

export function getAssessmentStatus(assessment) {
  return toUpper(pick(assessment?.assessmentstatus, assessment?.status));
}

export function getFinalStatus(assessment) {
  return toUpper(pick(assessment?.finalstatus));
}

export function isMultiSession(exam, assessment) {
  return (
    toUpper(pick(assessment?.examtype, exam?.examtype, "SINGLE_SESSION")) === "MULTI_SESSION"
  );
}

export function isPermanentlyClosedExam(exam, assessment) {
  const status = getExamStatus(exam);
  return (
    status === "STOPPED" ||
    Boolean(pick(assessment?.permanentlystopped, exam?.permanentlystopped, false))
  );
}

export function isFinalizedAssessment(assessment) {
  const status = getAssessmentStatus(assessment);
  const finalStatus = getFinalStatus(assessment);
  return (
    Boolean(assessment?.isfinalized) ||
    TERMINAL_ASSESSMENT_STATUSES.has(status) ||
    TERMINAL_ASSESSMENT_STATUSES.has(finalStatus)
  );
}

export function formatDateTime(date, time) {
  if (!date && !time) return "—";
  try {
    return new Date(`${date}T${time}:00`).toLocaleString();
  } catch (error) {
    console.warn("Unable to format wait screen schedule timestamp:", error);
    return `${date || "—"} ${time || "—"}`;
  }
}

export function safeHost(url) {
  try {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    return new URL(normalized).hostname.replace(/^www\./, "");
  } catch (error) {
    console.warn("Unable to parse allowed website host:", error);
    return url;
  }
}

export function getWaitStatusMeta(status) {
  const value = toUpper(status);
  if (APPROVED_ENTRY_STATUSES.has(value)) return { label: value, tone: "success" };
  if (PENDING_ENTRY_STATUSES.has(value)) return { label: value, tone: "warning" };
  if (REJECTED_ENTRY_STATUSES.has(value)) return { label: value, tone: "danger" };
  if (value === "RUNNING") return { label: value, tone: "info" };
  if (TERMINAL_ASSESSMENT_STATUSES.has(value) || TERMINAL_EXAM_STATUSES.has(value)) {
    return { label: value, tone: "danger" };
  }
  return { label: value || "—", tone: "muted" };
}

export function buildWaitHeroState({
  approvedToEnter,
  examRunning,
  rejectedRequest,
  pendingApproval,
  isInterview,
}) {
  if (approvedToEnter && examRunning) {
    return {
      tone: "success",
      icon: "check",
      headline: isInterview
        ? "You're in — preparing your interview."
        : "You're in — preparing your exam.",
      sub: "Permission granted. The secured browser is opening now.",
    };
  }
  if (rejectedRequest) {
    return {
      tone: "danger",
      icon: "cross",
      headline: "Your permission request was declined.",
      sub: "Returning you to the dashboard shortly.",
    };
  }
  if (pendingApproval) {
    return {
      tone: "warning",
      icon: "clock",
      headline: isInterview
        ? "Your request is awaiting interviewer review."
        : "Your request is awaiting examiner review.",
      sub: "Please keep the camera and microphone enabled while waiting for approval.",
    };
  }
  if (examRunning && !approvedToEnter) {
    return {
      tone: "danger",
      icon: "alert",
      headline: isInterview
        ? "The interview is live, but your entry isn't approved yet."
        : "The exam is live, but your entry isn't approved yet.",
      sub: isInterview
        ? "Please contact your interviewer if this state persists."
        : "Please contact your examiner if this state persists.",
    };
  }
  if (!examRunning && approvedToEnter) {
    return {
      tone: "success",
      icon: "check",
      headline: isInterview
        ? "You're approved — waiting for the interview to start."
        : "You're approved — waiting for the assessment to start.",
      sub: isInterview
        ? "You'll be moved into the interview workspace automatically when it begins."
        : "You'll be moved into the assessment workspace automatically when it begins.",
    };
  }
  return {
    tone: "accent",
    icon: "clock",
    headline: "Sit tight — you're in the waiting window.",
    sub: "Keep the camera and microphone enabled. We're checking your status every few seconds.",
  };
}
