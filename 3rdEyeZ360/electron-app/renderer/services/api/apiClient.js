import axios from "axios";
import useAuthStore from "../../store/authStore";

export const API_BASE_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3000";

export const DETECTION_BASE_URL = import.meta.env.VITE_DETECTION_URL || "http://localhost:5001";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState()?.accessToken;
    if (token) {
      config.headers = config.headers || {};
      if (!config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

export function extractApiError(error, fallback = "An unexpected error occurred.") {
  if (!error) return fallback;
  if (error.code === "ERR_NETWORK" || error.message === "Network Error") {
    return "Unable to reach the server. Check your connection and try again.";
  }
  if (error.code === "ECONNABORTED") {
    return "The request timed out. Please try again.";
  }

  const detail = error?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) {
    return detail.trim();
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        const field = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : "";
        const message = item?.msg || "Invalid value";
        return field ? `${field}: ${message}` : message;
      })
      .join(", ");
  }
  if (detail && typeof detail === "object") {
    return detail.candidate_action || detail.message || detail.msg || fallback;
  }

  const message = error?.response?.data?.message || error?.message;
  return typeof message === "string" && message.trim() ? message.trim() : fallback;
}

export function pickDefined(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }
  return null;
}

export default apiClient;
