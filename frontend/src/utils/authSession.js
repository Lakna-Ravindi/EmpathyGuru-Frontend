// src/utils/authSession.js
// The one place that starts and ends a signed-in session in this browser tab.
// The token itself lives only in authStore, which persists to sessionStorage.
import { getTokenLifetimeMs, useAuthStore } from "../store/authStore.js";
import { useChatStore } from "../store/chatStore.js";
import { PREVIEW_STORAGE_PREFIX } from "./activityPreview.js";

export const LOGIN_PATH = "/login";
export const REFRESH_LEAD_MS = 5 * 60 * 1000;
export const REFRESH_RETRY_COOLDOWN_MS = 30 * 1000;
export const MIN_REFRESH_INTERVAL_MS = 60 * 1000;

let lastActivityAt = 0;
let nextRefreshAllowedAt = 0;
let refreshPromise = null;

export function recordSessionActivity(now = Date.now()) {
  lastActivityAt = now;
}

export function getLastActivityAt() {
  return lastActivityAt;
}

const AUTH_KEYS = ["auth-storage", "chat-storage", "token", "access_token"];
const STUDENT_DATA_PREFIXES = [
  PREVIEW_STORAGE_PREFIX,
  "empathy_chat_flow_",
  "empathy_deferred_activity_",
];

function getStorage(name) {
  try {
    return globalThis[name] || null;
  } catch {
    return null; // Storage can be blocked by browser privacy settings.
  }
}

function clearStoredData(storage) {
  if (!storage) return;
  try {
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i));
    keys
      .filter((key) => key && (
        AUTH_KEYS.includes(key)
        || STUDENT_DATA_PREFIXES.some((prefix) => key.startsWith(prefix))
      ))
      .forEach((key) => storage.removeItem(key));
  } catch {
    // Ignore storage access errors.
  }
}

/** Remove data that older versions of the app kept in localStorage. */
export function removeLegacyLocalStorage() {
  clearStoredData(getStorage("localStorage"));
}

export function getAccessToken() {
  return useAuthStore.getState().token || null;
}

/** Remove the signed-in user's data from memory and from storage. */
export function clearSessionData() {
  nextRefreshAllowedAt = 0;
  useChatStore.getState().clearMessages();
  useAuthStore.getState().clearAuth();
  // After the stores, because resetting a store writes its empty state back.
  clearStoredData(getStorage("sessionStorage"));
  removeLegacyLocalStorage();
}

export function startSession(user, token) {
  clearSessionData();
  lastActivityAt = Date.now();
  nextRefreshAllowedAt = 0;
  useAuthStore.getState().setAuth(user, token);
  if (user?.student_id) {
    useChatStore.getState().setStudentId(user.student_id);
  }
}

/**
 * Refresh the active session token in-place without clearing chat or form state.
 * Only refreshes when the token is within `leadMs` of expiry, can still be
 * extended (lifetime > leadMs), is outside any retry cooldown, and the user
 * has been active within `leadMs`. Deduplicates concurrent refresh calls.
 */
export async function refreshSessionIfActive(
  refreshFn,
  { now = Date.now(), leadMs = REFRESH_LEAD_MS } = {}
) {
  const { token, expiresAt } = useAuthStore.getState();
  if (!token || !expiresAt || now >= expiresAt) return false;
  const lifetimeMs = getTokenLifetimeMs(token);
  if (lifetimeMs !== null && lifetimeMs <= leadMs) return false;
  if (now < nextRefreshAllowedAt) return false;
  if (expiresAt - now > leadMs) return false;
  if (now - lastActivityAt > leadMs) return false;

  if (refreshPromise) return refreshPromise;

  const tokenAtStart = token;
  refreshPromise = (async () => {
    try {
      const data = await refreshFn();
      const nextToken = data?.access_token;
      if (!nextToken || getAccessToken() !== tokenAtStart) {
        nextRefreshAllowedAt = now + REFRESH_RETRY_COOLDOWN_MS;
        return false;
      }
      nextRefreshAllowedAt = now + MIN_REFRESH_INTERVAL_MS;
      useAuthStore.getState().setToken(nextToken);
      return true;
    } catch {
      nextRefreshAllowedAt = now + REFRESH_RETRY_COOLDOWN_MS;
      return false;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Clear everything and load the login page. A full page load (not a router
 * navigation) also drops component state and replies that are still in flight.
 *
 * @param {"expired" | "on_hold" | null} notice Message for the login page.
 */
export function endSession(notice = null) {
  clearSessionData();
  if (typeof window === "undefined" || !window.location) return;
  const target = notice ? `${LOGIN_PATH}?session=${notice}` : LOGIN_PATH;
  window.location.replace(target);
}

/**
 * End the session when the server says it is no longer valid.
 *
 * `requestToken` is the token the failed request was sent with. A late answer
 * to a request from an earlier login must not sign out the current one, and a
 * request without a token (a wrong password, for example) has no session.
 */
export function handleAuthFailure({ status, code, requestToken }) {
  const isOnHold = status === 403 && code === "account_on_hold";
  if (status !== 401 && !isOnHold) return false;
  if (!requestToken || requestToken !== getAccessToken()) return false;
  endSession(isOnHold ? "on_hold" : "expired");
  return true;
}
