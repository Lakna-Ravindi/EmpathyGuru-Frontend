// src/api/adminApi.js
import api from "../utils/axiosInstance";
export { getSafetyCases, resolveSafetyRestriction } from "./chatApi";

export async function getAdminOverview() {
  const { data } = await api.get("/api/admin/overview");
  return data;
}

export async function listUsers() {
  const { data } = await api.get("/api/users");
  return Array.isArray(data?.users) ? data.users : [];
}

export async function getUserById(userId) {
  const { data } = await api.get(`/api/users/${encodeURIComponent(userId)}`);
  return data?.user;
}

export async function updateUserById(userId, payload) {
  const { data } = await api.put(`/api/users/${encodeURIComponent(userId)}`, payload);
  return data?.user;
}

export async function deleteUserById(userId) {
  const { data } = await api.delete(`/api/users/${encodeURIComponent(userId)}`);
  return data;
}

export async function createAdminUser(payload) {
  const { data } = await api.post("/api/users/admin", payload);
  return data;
}

export async function getEvaluationSummary() {
  const { data } = await api.get("/api/evaluations/summary");
  return data;
}

export async function getAdminInteractions(params = {}) {
  const { data } = await api.get("/api/admin/interactions", { params });
  return data;
}

export async function submitInteractionEvaluation(interactionId, payload) {
  const { data } = await api.post(
    `/api/interactions/${encodeURIComponent(interactionId)}/evaluation`,
    payload
  );
  return data;
}
