// src/utils/axiosInstance.js
import axios from "axios";
import { getAccessToken, handleAuthFailure, recordSessionActivity } from "./authSession.js";

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || "http://localhost:5000",
});

// Request interceptor: attach Bearer token and active UI language
api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    config.authToken = token;
    if (!(config.url || "").includes("/auth/refresh")) {
      recordSessionActivity();
    }
  }
  try {
    const lang = localStorage.getItem("app-language");
    if (lang && ["en", "si", "ta"].includes(lang)) {
      config.headers["Accept-Language"] = lang;
    }
  } catch {
    // Ignore storage access errors
  }
  return config;
});

// Requests where a 401 means "these credentials were wrong" rather than
// "your session expired" — these should NOT trigger the global redirect,
// or the login/register page never gets a chance to show its own error.
const AUTH_ENTRY_ROUTES = ["/auth/login", "/auth/register", "/auth/logout"];

// Response interceptor: sign out when the session is no longer valid
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const requestUrl = error.config?.url || "";
    const isAuthEntryRequest = AUTH_ENTRY_ROUTES.some((path) =>
      requestUrl.includes(path)
    );

    if (!isAuthEntryRequest && !error.config?.skipAuthRedirect) {
      handleAuthFailure({
        status: error.response?.status,
        code: error.response?.data?.code,
        requestToken: error.config?.authToken,
      });
    }
    return Promise.reject(error);
  }
);

export default api;
