export function firstValue(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }
  return null;
}

export function toUpper(value) {
  return String(value ?? "")
    .trim()
    .toUpperCase();
}

function normalizeList(...sources) {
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
    firstValue(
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
    examid: firstValue(raw.examid, raw.exam_id),
    assessmentid: firstValue(raw.assessmentid, raw.assessment_id),
    candidateid: firstValue(raw.candidateid, raw.candidate_id),
    examinerid: firstValue(raw.examinerid, raw.examiner_id),
    name: firstValue(raw.name, raw.examname, raw.exam_name, "Exam"),
    description: firstValue(raw.description, raw.examdescription, raw.exam_description, ""),
    date: firstValue(raw.date, raw.examdate, raw.exam_date, ""),
    starttime: firstValue(
      raw.starttime,
      raw.start_time,
      raw.examstarttime,
      raw.exam_start_time,
      "",
    ),
    endtime: firstValue(raw.endtime, raw.end_time, raw.examendtime, raw.exam_end_time, ""),
    durationminutes: Number(firstValue(raw.durationminutes, raw.duration_minutes, 0)) || 0,
    violationthreshold: Number(firstValue(raw.violationthreshold, raw.violation_threshold, 0)) || 0,
    instructions: firstValue(raw.instructions, ""),
    allowedwebsites: normalizeList(raw.allowedwebsites, raw.allowed_websites),
    allowedapplications: normalizeList(raw.allowedapplications, raw.allowed_applications),
    status: examStatus,
    examstatus: examStatus,
  };
}

export function normalizeAssessment(raw) {
  if (!raw) return null;

  const assessmentStatus = toUpper(
    firstValue(
      raw.assessmentstatus,
      raw.assessment_status,
      raw.assessmentStatus,
      raw.status,
      raw.finalstatus,
      raw.final_status,
    ),
  );

  const examStatus = toUpper(
    firstValue(
      raw.examstatus,
      raw.exam_status,
      raw.examStatus,
      raw.status_exam,
      raw.runtime_status,
      raw.runtimestatus,
    ),
  );

  const finalStatus = toUpper(firstValue(raw.finalstatus, raw.final_status));

  return {
    ...raw,
    assessmentid: firstValue(raw.assessmentid, raw.assessment_id),
    examid: firstValue(raw.examid, raw.exam_id),
    candidateid: firstValue(raw.candidateid, raw.candidate_id),
    examinerid: firstValue(raw.examinerid, raw.examiner_id),
    name: firstValue(raw.name, raw.examname, raw.exam_name, "Upcoming Exam"),
    description: firstValue(raw.description, raw.examdescription, raw.exam_description, ""),
    date: firstValue(raw.date, raw.examdate, raw.exam_date, ""),
    starttime: firstValue(
      raw.starttime,
      raw.start_time,
      raw.examstarttime,
      raw.exam_start_time,
      "",
    ),
    endtime: firstValue(raw.endtime, raw.end_time, raw.examendtime, raw.exam_end_time, ""),
    durationminutes: Number(firstValue(raw.durationminutes, raw.duration_minutes, 0)) || 0,
    violationthreshold: Number(firstValue(raw.violationthreshold, raw.violation_threshold, 0)) || 0,
    instructions: firstValue(raw.instructions, ""),
    allowedwebsites: normalizeList(raw.allowedwebsites, raw.allowed_websites),
    allowedapplications: normalizeList(raw.allowedapplications, raw.allowed_applications),
    status: assessmentStatus,
    assessmentstatus: assessmentStatus,
    examstatus: examStatus,
    finalstatus: finalStatus,
    waitingsessionid: firstValue(raw.waitingsessionid, raw.waiting_session_id),
    waitingregisteredat: firstValue(raw.waitingregisteredat, raw.waiting_registered_at),
  };
}

export function mergeExamAssessment(exam, assessment) {
  const normalizedExam = normalizeExam(exam);
  const normalizedAssessment = normalizeAssessment(assessment);

  return {
    ...normalizedExam,
    ...normalizedAssessment,
    examid: firstValue(normalizedAssessment?.examid, normalizedExam?.examid),
    assessmentid: firstValue(normalizedAssessment?.assessmentid, normalizedExam?.assessmentid),
    candidateid: firstValue(normalizedAssessment?.candidateid, normalizedExam?.candidateid),
    examinerid: firstValue(normalizedAssessment?.examinerid, normalizedExam?.examinerid),
    name: firstValue(normalizedAssessment?.name, normalizedExam?.name, "Exam"),
    description: firstValue(normalizedAssessment?.description, normalizedExam?.description, ""),
    date: firstValue(normalizedAssessment?.date, normalizedExam?.date, ""),
    starttime: firstValue(normalizedAssessment?.starttime, normalizedExam?.starttime, ""),
    endtime: firstValue(normalizedAssessment?.endtime, normalizedExam?.endtime, ""),
    durationminutes:
      Number(
        firstValue(normalizedAssessment?.durationminutes, normalizedExam?.durationminutes, 0),
      ) || 0,
    violationthreshold:
      Number(
        firstValue(normalizedAssessment?.violationthreshold, normalizedExam?.violationthreshold, 0),
      ) || 0,
    instructions: firstValue(normalizedAssessment?.instructions, normalizedExam?.instructions, ""),
    allowedwebsites: normalizeList(
      normalizedAssessment?.allowedwebsites,
      normalizedExam?.allowedwebsites,
    ),
    allowedapplications: normalizeList(
      normalizedAssessment?.allowedapplications,
      normalizedExam?.allowedapplications,
    ),
    status: toUpper(
      firstValue(normalizedAssessment?.assessmentstatus, normalizedAssessment?.status),
    ),
    assessmentstatus: toUpper(
      firstValue(normalizedAssessment?.assessmentstatus, normalizedAssessment?.status),
    ),
    examstatus: toUpper(firstValue(normalizedAssessment?.examstatus, normalizedExam?.examstatus)),
    finalstatus: toUpper(firstValue(normalizedAssessment?.finalstatus)),
  };
}
