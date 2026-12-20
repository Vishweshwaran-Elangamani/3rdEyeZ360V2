import apiClient from "./apiClient";
import {
  identityImageSource,
  normalizeCandidate,
  normalizeExam,
  normalizeProject,
  normalizeReportCandidate,
  normalizeRequest,
} from "../../pages/examiner/utils/examinerUtils";

export async function fetchExaminerProjects() {
  const { data } = await apiClient.get("/api/projects/me");
  return Array.isArray(data) ? data.map(normalizeProject).filter(Boolean) : [];
}

export async function fetchExaminerExams() {
  const { data } = await apiClient.get("/api/exams");
  return Array.isArray(data) ? data.map(normalizeExam) : [];
}

export async function fetchExamById(examId) {
  const { data } = await apiClient.get(`/api/exams/${examId}`);
  return normalizeExam(data);
}

export async function fetchExamAssessments(examId) {
  const { data } = await apiClient.get(`/api/exams/${examId}/assessments`);
  return Array.isArray(data) ? data.map(normalizeCandidate) : [];
}

export async function fetchExamAttendance(examId) {
  const { data } = await apiClient.get(`/api/exams/${examId}/attendance`);
  return data || null;
}

export async function fetchIdentityReference(assessmentId) {
  const { data } = await apiClient.get(`/api/assessments/${assessmentId}/identity-reference`);
  const payload = data || {};
  return {
    ...payload,
    imageUrl: identityImageSource(payload),
    capturedAt: payload.captured_at || payload.capturedat || null,
  };
}

export async function fetchMonitoringEvents(examId, candidateId) {
  const { data } = await apiClient.get(`/api/violations/${examId}/${candidateId}/events`);
  const payload = data || {};
  return {
    ...payload,
    warnings: Array.isArray(payload.warnings) ? payload.warnings : [],
    violations: Array.isArray(payload.violations) ? payload.violations : [],
  };
}

export async function fetchViolationEvidence(violationId) {
  const { data } = await apiClient.get(`/api/violations/${violationId}/evidence`);
  return data || {};
}

export async function dismissViolationReview(violationId, reason) {
  const { data } = await apiClient.patch(
    `/api/violations/${encodeURIComponent(violationId)}/review`,
    { status: "REJECTED", reason },
  );
  return {
    ...data,
    assessment: data?.assessment ? normalizeCandidate(data.assessment) : null,
  };
}

export async function fetchPendingRequests(examId) {
  const { data } = await apiClient.get(`/api/requests/exam/${examId}/pending`);
  return Array.isArray(data) ? data.map(normalizeRequest) : [];
}

export async function reviewEntryRequest(requestId, decision, reason) {
  const { data } = await apiClient.patch(`/api/requests/${requestId}/review`, {
    decision,
    reason,
  });
  return data;
}

export async function fetchCumulativeReport(examId, fallbackExam) {
  const { data } = await apiClient.get(`/api/exams/${examId}/cumulative-report`);
  const payload = data || {};
  return {
    ...payload,
    exam: normalizeExam(payload.exam || fallbackExam),
    candidates: Array.isArray(payload.candidates)
      ? payload.candidates.map(normalizeReportCandidate)
      : [],
  };
}

export async function shareCandidateReport(examId, assessmentId) {
  const { data } = await apiClient.post(
    `/api/exams/${examId}/assessments/${assessmentId}/share-report`,
    {},
  );
  return data || {};
}

export async function extendExamTime(examId, minutes) {
  const { data } = await apiClient.patch(`/api/exams/${examId}/extend-time`, { minutes });
  return normalizeExam(data?.exam ?? data);
}

export async function reduceExamTime(examId, minutes) {
  const { data } = await apiClient.patch(`/api/exams/${examId}/reduce-time`, { minutes });
  return normalizeExam(data?.exam ?? data);
}

export async function updateExamStopMode(examId, stopMode) {
  const { data } = await apiClient.patch(`/api/exams/${examId}/stop-mode`, {
    stop_mode: stopMode,
  });
  return normalizeExam(data?.exam ?? data);
}

export async function updateExamViolationThreshold(examId, violationthreshold) {
  const { data } = await apiClient.patch(`/api/exams/${examId}/violation-threshold`, {
    violationthreshold,
  });
  return normalizeExam(data?.exam ?? data);
}

export async function startExamSession(examId) {
  await apiClient.patch(`/api/exams/${examId}/start`, {});
}

export async function endExamSession(examId) {
  await apiClient.patch(`/api/exams/${examId}/end`, {});
}

export async function stopExamSession(examId) {
  await apiClient.patch(`/api/exams/${examId}/stop`, {});
}

export async function autoEndExamSession(examId) {
  try {
    await apiClient.patch(`/api/exams/${examId}/auto-end`, {});
  } catch (error) {
    if ([403, 404, 405].includes(error?.response?.status)) {
      await apiClient.patch(`/api/exams/${examId}/end`, {});
      return;
    }
    throw error;
  }
}

export async function submitAssessmentAction(assessmentId, action, reason) {
  await apiClient.post(`/api/assessments/${assessmentId}/action`, { action, reason });
}

export async function createExam(payload) {
  const { data } = await apiClient.post("/api/exams", payload);
  return data;
}

export async function fetchEligibleCandidates({ examProjectId, isAllProjectsExam }) {
  const endpoint =
    !isAllProjectsExam && examProjectId
      ? `/api/projects/${examProjectId}/eligible/Candidate`
      : "/api/users?role=Candidate";
  const { data } = await apiClient.get(endpoint);
  return (Array.isArray(data) ? data : [])
    .map((candidate) => ({
      ...candidate,
      user_id: candidate.user_id || candidate.userid || candidate.id || "",
      name: candidate.name || candidate.fullname || candidate.full_name || "",
      email: candidate.email || candidate.email_address || "",
    }))
    .filter((candidate) => candidate.user_id);
}

export async function fetchAssignedCandidateIds(examId) {
  const { data } = await apiClient.get(`/api/exams/${examId}/assessments`);
  const ids = (Array.isArray(data) ? data : [])
    .map((assessment) => assessment.candidate_id || assessment.candidateid || "")
    .filter(Boolean);
  return Array.from(new Set(ids));
}

export async function assignSingleCandidate(examId, candidateId) {
  const { data } = await apiClient.post(`/api/exams/${examId}/assign`, {
    candidate_id: candidateId,
  });
  return data;
}

export async function removeSingleCandidate(examId, candidateId) {
  await apiClient.delete(`/api/exams/${examId}/assign/${encodeURIComponent(candidateId)}`);
}

export async function assignBulkCandidates(examId, candidateIds) {
  const { data } = await apiClient.post(`/api/exams/${examId}/assign-candidates`, {
    candidate_ids: candidateIds,
  });
  return data || {};
}

export async function removeBulkCandidates(examId, candidateIds) {
  const { data } = await apiClient.post(`/api/exams/${examId}/remove-candidates`, {
    candidate_ids: candidateIds,
  });
  return data || {};
}
