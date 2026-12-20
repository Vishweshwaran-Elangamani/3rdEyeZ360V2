import apiClient from "./apiClient";

export async function logoutAdminSession(refreshToken) {
  await apiClient.post("/api/auth/logout", { refresh_token: refreshToken });
}

export async function fetchAdminStats() {
  const { data } = await apiClient.get("/api/admin/stats");
  return data || {};
}

export async function fetchUsersByRole(role) {
  const { data } = await apiClient.get(`/api/users?role=${encodeURIComponent(role)}`);
  return Array.isArray(data) ? data : [];
}

export async function fetchAdminExams() {
  const { data } = await apiClient.get("/api/exams");
  return Array.isArray(data) ? data : [];
}

export async function fetchAdminAuditLogs() {
  const { data } = await apiClient.get("/api/admin/audit-logs");
  return Array.isArray(data) ? data : [];
}

export async function toggleAdminUserStatus(userId, action) {
  const { data } = await apiClient.post(`/api/users/${userId}/${action}`, {});
  return data;
}

export async function sendUserPasswordEmail(userId) {
  const { data } = await apiClient.post(`/api/users/${userId}/send-password-email`, {});
  return data;
}

export async function createAdminUser({ name, email, role }) {
  const isTemporaryCandidate = role === "TemporaryCandidate";
  const endpoint = isTemporaryCandidate ? "/api/users/temporary-candidates" : "/api/users";
  const payload = isTemporaryCandidate ? { name, email } : { name, email, role };
  const { data } = await apiClient.post(endpoint, payload);
  return data;
}

export async function validateBulkUsersFile({ filename, contentBase64 }) {
  const { data } = await apiClient.post("/api/users/bulk/validate", {
    filename,
    content_base64: contentBase64,
  });
  return data;
}

export async function createBulkUsersFile({ filename, contentBase64, onUploadProgress }) {
  const { data } = await apiClient.post(
    "/api/users/bulk/create",
    {
      filename,
      content_base64: contentBase64,
    },
    onUploadProgress ? { onUploadProgress } : undefined,
  );
  return data;
}

export async function fetchProjects() {
  const { data } = await apiClient.get("/api/projects");
  return Array.isArray(data) ? data : [];
}

export async function createProject(projectName) {
  const { data } = await apiClient.post("/api/projects", { project_name: projectName });
  return data;
}

export async function renameProject(projectId, projectName) {
  const { data } = await apiClient.patch(`/api/projects/${projectId}`, {
    project_name: projectName,
  });
  return data;
}

export async function deleteProject(projectId) {
  const { data } = await apiClient.delete(`/api/projects/${projectId}`);
  return data;
}

export async function fetchProjectMembers(projectId) {
  const { data } = await apiClient.get(`/api/projects/${projectId}/members`);
  return Array.isArray(data) ? data : [];
}

export async function fetchProjectMembershipOverview(projectId, role) {
  const { data } = await apiClient.get(
    `/api/projects/${projectId}/membership-overview/${encodeURIComponent(role)}`,
  );
  return data || {};
}

export async function mapProjectMembers(projectId, userIds, role) {
  const { data } = await apiClient.post(`/api/projects/${projectId}/members`, {
    user_ids: userIds,
    role,
  });
  return data;
}

export async function unmapProjectMembers(projectId, userIds, role) {
  const { data } = await apiClient.delete(`/api/projects/${projectId}/members`, {
    data: { user_ids: userIds, role },
  });
  return data;
}
