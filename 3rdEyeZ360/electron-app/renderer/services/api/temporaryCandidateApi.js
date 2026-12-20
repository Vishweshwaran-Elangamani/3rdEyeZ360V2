import apiClient from "./apiClient";

const DETECTION_URL = import.meta.env.VITE_DETECTION_URL || "http://localhost:5001";

export async function fetchCandidateInterviewAssignments() {
  const { data } = await apiClient.get("/api/interviews/candidate/mine");
  return Array.isArray(data) ? data : [];
}

export async function submitTempCandidateProfile(assignmentId, payload) {
  const { data } = await apiClient.post(
    `/api/interviews/assignments/${assignmentId}/profile`,
    payload,
  );
  return data;
}

export async function uploadTempCandidateResume(assignmentId, file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await apiClient.post(
    `/api/interviews/assignments/${assignmentId}/resume`,
    formData,
  );
  return data;
}

export async function selectTempCandidateSession(assignmentId, sessionId) {
  const { data } = await apiClient.post(
    `/api/interviews/assignments/${assignmentId}/session`,
    { session_id: sessionId },
  );
  return data;
}

export async function logoutTempCandidateSession(refreshToken) {
  await apiClient.post("/api/auth/logout", { refreshtoken: refreshToken });
}

export async function validateTempFaceReferenceFrame(frame) {
  const response = await fetch(`${DETECTION_URL}/detect/face/reference/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ frame }),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}
