import apiClient from "./apiClient";

export async function loginWithCredentials({ email, password }) {
  const { data } = await apiClient.post("/api/auth/login", { email, password });
  return data;
}

export async function logoutAuthSession(refreshToken) {
  await apiClient.post("/api/auth/logout", { refreshtoken: refreshToken });
}
