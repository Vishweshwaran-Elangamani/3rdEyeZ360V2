import apiClient from "./apiClient";

export async function logoutInterviewerSession(refreshToken) {
  await apiClient.post("/api/auth/logout", { refreshtoken: refreshToken });
}

export async function fetchMyInterviews() {
  const { data } = await apiClient.get("/api/interviews/mine");
  return Array.isArray(data) ? data : [];
}

export async function fetchTodayInterviewSchedule() {
  const { data } = await apiClient.get("/api/interviews/schedule/today");
  return Array.isArray(data) ? data : [];
}

export async function fetchEligibleInterviewCandidates() {
  const { data } = await apiClient.get("/api/interviews/eligible-candidates");
  return data || {};
}

export async function fetchProjectTemporaryCandidates(projectId) {
  const { data } = await apiClient.get(`/api/projects/${projectId}/eligible/TemporaryCandidate`);
  return Array.isArray(data) ? data : [];
}

export async function createExamStyleInterview(payload) {
  const { data } = await apiClient.post("/api/interviews/exam-style", payload);
  return data;
}

export async function fetchInterviewCandidates(interviewId) {
  const { data } = await apiClient.get(`/api/interviews/${interviewId}/candidates`);
  return data || {};
}

export async function assignInterviewCandidates(interviewId, candidateIds) {
  const { data } = await apiClient.post(`/api/interviews/${interviewId}/assign`, {
    candidate_ids: candidateIds,
  });
  return data;
}

export async function fetchAssignmentResume(assignmentId) {
  const { data } = await apiClient.get(`/api/interviews/assignments/${assignmentId}/resume`);
  return data;
}

export async function fetchAssignmentLocation(assignmentId) {
  const { data } = await apiClient.get(`/api/interviews/assignments/${assignmentId}/location`);
  return data;
}

export async function submitAssignmentLocation(assignmentId, stage, point, token) {
  const config = token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
  const { data } = await apiClient.post(
    `/api/interviews/assignments/${assignmentId}/location/${stage}`,
    point,
    config,
  );
  return data;
}

export async function startInterviewCandidateFlow(assignmentId) {
  const { data } = await apiClient.post(
    `/api/interviews/assignments/${assignmentId}/candidate-flow`,
    {},
  );
  return data;
}

export async function fetchAssignmentAdmission(assignmentId) {
  const { data } = await apiClient.get(`/api/interviews/assignments/${assignmentId}/admission`);
  return data;
}

export async function submitAdmissionDecision(assignmentId, decision) {
  const { data } = await apiClient.post(
    `/api/interviews/assignments/${assignmentId}/admission-decision`,
    { decision },
  );
  return data;
}

export async function requestInterviewEntry(assignmentId) {
  const { data } = await apiClient.post(
    `/api/interviews/assignments/${assignmentId}/request-entry`,
    {},
  );
  return data;
}

export async function saveAssignmentReentryReason(assignmentId, requestNumber, reason) {
  const { data } = await apiClient.patch(
    `/api/interviews/assignments/${assignmentId}/reentry/${requestNumber}/reason`,
    { reason },
  );
  return data;
}

export async function updateAssignmentStatus(assignmentId, status) {
  const { data } = await apiClient.post(`/api/interviews/assignments/${assignmentId}/status`, {
    status,
  });
  return data;
}

export async function fetchInterviewMonitorData(assignmentId) {
  const { data } = await apiClient.get(`/api/interviews/assignments/${assignmentId}/monitor`);
  return data;
}

export async function submitThresholdDecision(assignmentId, decision) {
  const { data } = await apiClient.patch(
    `/api/interviews/assignments/${assignmentId}/threshold-decision`,
    { decision },
  );
  return data;
}

export async function adjustInterviewExamTime(examId, action, minutes) {
  const { data } = await apiClient.patch(`/api/exams/${examId}/${action}-time`, { minutes });
  return data;
}

export async function fetchInterviewReport(interviewId) {
  const { data } = await apiClient.get(`/api/interviews/${interviewId}/report`);
  return data;
}

export async function fetchInterviewViolationEvidence(violationId) {
  const { data } = await apiClient.get(`/api/violations/${violationId}/evidence`);
  return data;
}

export async function reviewInterviewViolation(violationId, { status, reason }) {
  const { data } = await apiClient.patch(`/api/violations/${violationId}/review`, {
    status,
    reason,
  });
  return data;
}

export async function enterInterviewAssessment(assessmentId, payload) {
  const { data } = await apiClient.post(`/api/assessments/${assessmentId}/enter`, payload);
  return data;
}
