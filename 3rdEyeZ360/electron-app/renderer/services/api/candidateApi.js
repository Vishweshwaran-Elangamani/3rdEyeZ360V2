import apiClient from "./apiClient";
import { normalizeItem, normalizeProject } from "../../pages/candidate/utils/candidateUtils";

export async function fetchCandidateProjects() {
  const { data } = await apiClient.get("/api/projects/me");
  return Array.isArray(data) ? data.map(normalizeProject).filter(Boolean) : [];
}

export async function fetchUpcomingAssessments() {
  const { data } = await apiClient.get("/api/exams/candidate/upcoming");
  return Array.isArray(data)
    ? data
        .map(normalizeItem)
        .filter(Boolean)
        .filter((item) => item.assessmentid || item.examid)
    : [];
}

export async function fetchAssessmentById(assessmentId) {
  const { data } = await apiClient.get(`/api/assessments/${assessmentId}`);
  return normalizeItem(data);
}

export async function fetchRawAssessmentById(assessmentId) {
  const { data } = await apiClient.get(`/api/assessments/${assessmentId}`);
  return data;
}

export async function fetchExamById(examId) {
  const { data } = await apiClient.get(`/api/exams/${examId}`);
  return data;
}

export async function fetchSharedReports() {
  const { data } = await apiClient.get("/api/exams/candidate/shared-reports");
  return Array.isArray(data) ? data : [];
}

export async function fetchSharedReportDetail(shareId) {
  const { data } = await apiClient.get(`/api/exams/candidate/shared-reports/${shareId}`);
  return data || null;
}

export async function fetchSharedViolationEvidence(shareId, violationId) {
  const { data } = await apiClient.get(
    `/api/violations/shared-report/${shareId}/violations/${violationId}/evidence`,
  );
  return data || null;
}

export async function submitPermissionRequestApi(payload) {
  return apiClient.post("/api/requests", payload, {
    timeout: 15000,
    validateStatus: (status) => status >= 200 && status < 500,
  });
}

export async function logoutCandidateSession(refreshToken) {
  await apiClient.post("/api/auth/logout", { refreshtoken: refreshToken });
}

export async function submitReentryRequestApi(assessmentId, reason) {
  const { data } = await apiClient.post(`/api/assessments/${assessmentId}/reentry`, {
    reason,
  });
  return data;
}

export async function fetchCandidateIdentityReference(assessmentId) {
  const { data } = await apiClient.get(
    `/api/assessments/${encodeURIComponent(assessmentId)}/identity-reference`,
  );
  return data;
}

export async function fetchCandidateViolationSummary(assessmentId) {
  const { data } = await apiClient.get(
    `/api/violations/assessment/${assessmentId}/candidate-summary`,
  );
  return data;
}

export async function interruptCandidateAssessment(assessmentId, { reason, source, sessionId }) {
  await apiClient.post(`/api/assessments/${assessmentId}/interrupt`, {
    reason,
    source,
    sessionid: sessionId,
  });
}

export async function enterCandidateAssessment(assessmentId, { sessionId, fromWaitingRoom }) {
  const { data } = await apiClient.post(`/api/assessments/${assessmentId}/enter`, {
    sessionid: sessionId,
    fromwaitingroom: fromWaitingRoom,
  });
  return data;
}

export async function sendCandidateHeartbeat(assessmentId, sessionId) {
  await apiClient.post(`/api/assessments/${assessmentId}/heartbeat`, {
    sessionid: sessionId,
  });
}

export async function autoEndCandidateExam(examId) {
  await apiClient.patch(`/api/exams/${examId}/auto-end`, {});
}

const DETECTION_URL = import.meta.env.VITE_DETECTION_URL || "http://localhost:5001";

function authConfig(token, extra = {}) {
  return {
    ...extra,
    headers: {
      ...(extra.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };
}

export async function checkBackendHealth() {
  try {
    const response = await apiClient.get("/health", {
      headers: { "Cache-Control": "no-cache" },
      validateStatus: () => true,
    });
    return response.status >= 200 && response.status < 300;
  } catch (error) {
    console.warn("Backend health check failed:", error);
    return false;
  }
}

export async function fetchIdentityReferenceStatus(assessmentId, token) {
  return apiClient.get(
    `/api/assessments/${encodeURIComponent(assessmentId)}/identity-reference`,
    authConfig(token, {
      headers: { "Cache-Control": "no-cache" },
      validateStatus: () => true,
    }),
  );
}

export async function saveIdentityReferenceStatus(assessmentId, payload, token) {
  return apiClient.post(
    `/api/assessments/${encodeURIComponent(assessmentId)}/identity-reference`,
    payload,
    authConfig(token, {
      validateStatus: () => true,
    }),
  );
}

export async function validateFaceReferenceFrame(frame) {
  const response = await fetch(`${DETECTION_URL}/detect/face/reference/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ frame }),
  });
  const result = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data: result };
}

const BACKEND_BASE_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3000";

export function sendInterruptKeepalive(assessmentId, { reason, source, sessionId }, token) {
  if (!assessmentId || !token) return;
  fetch(`${BACKEND_BASE_URL}/api/assessments/${assessmentId}/interrupt`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      reason,
      source,
      sessionid: sessionId,
    }),
    keepalive: true,
  }).catch((error) => {
    console.warn("Unmount interruption keepalive failed:", error);
  });
}

export async function fetchRawUpcomingAssessments() {
  const { data } = await apiClient.get("/api/exams/candidate/upcoming");
  return Array.isArray(data) ? data : [];
}
