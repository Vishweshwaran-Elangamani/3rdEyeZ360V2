export const ALL_PROJECTS_ID = "ALL";

export function firstValue(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== "") return value;
  }
  return null;
}

export function toUpper(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function normalizeList(...sources) {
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

export function normalizeProject(raw) {
  if (!raw) return null;
  const id = firstValue(raw.project_id, raw.projectid);
  const name = firstValue(raw.project_name, raw.projectname, raw.name, id);
  if (!id || !name || String(id).trim().toUpperCase() === ALL_PROJECTS_ID) return null;
  return {
    ...raw,
    project_id: String(id).trim(),
    projectid: String(id).trim(),
    project_name: String(name).trim(),
    projectname: String(name).trim(),
  };
}

export function normalizeItem(raw) {
  if (!raw) return null;
  const assessmentStatusRaw =
    firstValue(
      raw.assessmentstatus,
      raw.assessment_status,
      raw.assessmentStatus,
      raw.status,
      raw.finalstatus,
      raw.final_status,
    ) || "";
  const examStatusRaw =
    firstValue(
      raw.examstatus,
      raw.exam_status,
      raw.examStatus,
      raw.exam_status_text,
      raw.runtime_status,
      raw.runtimestatus,
      raw.status_exam,
      raw.examruntimestatus,
    ) || "";
  return {
    ...raw,
    assessmentid: firstValue(raw.assessmentid, raw.assessment_id),
    examid: firstValue(raw.examid, raw.exam_id),
    candidateid: firstValue(raw.candidateid, raw.candidate_id),
    examinerid: firstValue(raw.examinerid, raw.examiner_id),
    name: firstValue(raw.name, raw.examname, raw.exam_name, "Upcoming Exam"),
    description: firstValue(raw.description, raw.examdescription, raw.exam_description, ""),
    date: firstValue(raw.date, raw.examdate, raw.exam_date, ""),
    starttime: firstValue(raw.starttime, raw.start_time, raw.examstarttime, raw.exam_start_time, ""),
    endtime: firstValue(raw.endtime, raw.end_time, raw.examendtime, raw.exam_end_time, ""),
    durationminutes: Number(firstValue(raw.durationminutes, raw.duration_minutes, 0)) || 0,
    status: toUpper(assessmentStatusRaw),
    assessmentstatus: toUpper(assessmentStatusRaw),
    examstatus: toUpper(examStatusRaw),
    finalstatus: toUpper(firstValue(raw.finalstatus, raw.final_status)),
    examtype: toUpper(firstValue(raw.examtype, raw.exam_type, "SINGLE_SESSION")),
    timeframes: raw.timeframes || raw.flexibleintervals || raw.flexible_intervals || [],
    sessionnumber: Number(firstValue(raw.sessionnumber, raw.session_number, 0)) || 0,
    permanentlystopped: Boolean(firstValue(raw.permanentlystopped, raw.permanently_stopped, false)),
    isfinalized: Boolean(firstValue(raw.isfinalized, raw.is_finalized, false)),
    rejectionreason: firstValue(
      raw.rejectionreason,
      raw.rejection_reason,
      raw.reviewreason,
      raw.review_reason,
      raw.requestreviewreason,
      raw.request_review_reason,
      raw.lastrequestreviewreason,
      raw.last_request_review_reason,
      raw.latestrequest?.reviewreason,
      raw.latestrequest?.review_reason,
      raw.latest_request?.reviewreason,
      raw.latest_request?.review_reason,
      "",
    ),
    hasenteredexam: Boolean(firstValue(raw.hasenteredexam, raw.has_entered_exam, false)),
    requiresreentryapproval: Boolean(
      firstValue(raw.requiresreentryapproval, raw.requires_reentry_approval, false),
    ),
    thresholdreached: Boolean(firstValue(raw.thresholdreached, raw.threshold_reached, false)),
    warningcount: Number(firstValue(raw.warningcount, raw.warning_count, 0)) || 0,
    violationcount: Number(firstValue(raw.violationcount, raw.violation_count, 0)) || 0,
    violationthreshold:
      Number(firstValue(raw.violationthreshold, raw.violation_threshold, raw.threshold, 10)) || 10,
    credibilityscore: Number(firstValue(raw.credibilityscore, raw.credibility_score, 100)),
    allowedwebsites: normalizeList(raw.allowedwebsites, raw.allowed_websites),
    allowedapplications: normalizeList(raw.allowedapplications, raw.allowed_applications),
    project_id: firstValue(raw.project_id, raw.projectid),
    projectid: firstValue(raw.projectid, raw.project_id),
    project_name: firstValue(raw.project_name, raw.projectname, raw.project_name_snapshot, ""),
    projectname: firstValue(raw.projectname, raw.project_name, raw.project_name_snapshot, ""),
    is_global: Boolean(
      firstValue(
        raw.is_global,
        raw.isglobal,
        firstValue(raw.project_id, raw.projectid) === ALL_PROJECTS_ID,
      ),
    ),
    isglobal: Boolean(
      firstValue(
        raw.isglobal,
        raw.is_global,
        firstValue(raw.project_id, raw.projectid) === ALL_PROJECTS_ID,
      ),
    ),
  };
}

export function hasCompleteExamDetails(item) {
  return Boolean(
    item &&
      item.name &&
      item.name !== "Upcoming Exam" &&
      item.date &&
      item.starttime &&
      item.endtime &&
      Number(item.durationminutes) > 0,
  );
}

const PRESERVED_ASSESSMENT_FIELDS = [
  "name",
  "description",
  "date",
  "starttime",
  "endtime",
  "durationminutes",
  "examstatus",
  "examtype",
  "timeframes",
  "sessionnumber",
  "permanentlystopped",
  "isfinalized",
  "hasenteredexam",
  "requiresreentryapproval",
  "thresholdreached",
  "warningcount",
  "violationcount",
  "violationthreshold",
  "credibilityscore",
  "project_id",
  "projectid",
  "project_name",
  "projectname",
  "is_global",
  "isglobal",
];

export function mergeAssessmentUpdate(current, incoming) {
  if (!current) return incoming;
  if (!incoming) return current;
  const merged = { ...current, ...incoming };
  for (const key of PRESERVED_ASSESSMENT_FIELDS) {
    const value = incoming[key];
    const missing =
      value === undefined ||
      value === null ||
      value === "" ||
      (key === "name" && value === "Upcoming Exam") ||
      (key === "durationminutes" && Number(value) === 0);
    if (missing && current[key] !== undefined) merged[key] = current[key];
  }
  if (!incoming.allowedwebsites?.length && current.allowedwebsites?.length) {
    merged.allowedwebsites = current.allowedwebsites;
  }
  if (!incoming.allowedapplications?.length && current.allowedapplications?.length) {
    merged.allowedapplications = current.allowedapplications;
  }
  return merged;
}

export function normalizeRequest(raw) {
  if (!raw) return null;
  return {
    ...raw,
    requestid: firstValue(raw.requestid, raw.request_id),
    assessmentid: firstValue(raw.assessmentid, raw.assessment_id),
    examid: firstValue(raw.examid, raw.exam_id),
    candidateid: firstValue(raw.candidateid, raw.candidate_id),
    type: toUpper(firstValue(raw.type, raw.requesttype, raw.request_type)),
    status: toUpper(
      firstValue(
        raw.status,
        raw.decision,
        raw.requeststatus,
        raw.request_status,
        raw.reviewstatus,
        raw.review_status,
      ),
    ),
    reason: firstValue(raw.reason, ""),
    reviewreason: firstValue(
      raw.reviewreason,
      raw.review_reason,
      raw.rejectionreason,
      raw.rejection_reason,
      raw.decisionreason,
      raw.decision_reason,
      "",
    ),
    createdat: firstValue(raw.createdat, raw.created_at),
    reviewedat: firstValue(raw.reviewedat, raw.reviewed_at),
  };
}

export function formatApiError(error, fallback = "Failed to submit permission request.") {
  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item?.loc && item?.msg) return `${item.loc.join(".")}: ${item.msg}`;
        if (item?.msg) return item.msg;
        return JSON.stringify(item);
      })
      .join(", ");
  }
  if (detail && typeof detail === "object") {
    if (detail.msg) return detail.msg;
    return JSON.stringify(detail);
  }
  return error?.message || fallback;
}
