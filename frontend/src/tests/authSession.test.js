import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test, { beforeEach } from "node:test";

class MemoryStorage {
  #items = new Map();
  get length() { return this.#items.size; }
  key(index) { return [...this.#items.keys()][index] ?? null; }
  getItem(key) { return this.#items.has(key) ? this.#items.get(key) : null; }
  setItem(key, value) { this.#items.set(key, String(value)); }
  removeItem(key) { this.#items.delete(key); }
  clear() { this.#items.clear(); }
  keys() { return [...this.#items.keys()]; }
  text() { return JSON.stringify([...this.#items]); }
}

// The stores read storage when they are first imported, so set it up before.
const local = new MemoryStorage();
const session = new MemoryStorage();
const redirects = [];
for (const [name, value] of Object.entries({
  localStorage: local,
  sessionStorage: session,
  window: {
    localStorage: local,
    sessionStorage: session,
    location: { replace: (url) => redirects.push(url) },
  },
})) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

const { useAuthStore } = await import("../store/authStore.js");
const { useChatStore } = await import("../store/chatStore.js");
const {
  endSession, getAccessToken, handleAuthFailure, recordSessionActivity,
  refreshSessionIfActive, removeLegacyLocalStorage, startSession,
} = await import("../utils/authSession.js");
const { default: api } = await import("../utils/axiosInstance.js");
const { getOverallProgress } = await import("../api/progressApi.js");

const makeToken = (name, lifetime = 1800, iat = 1_700_000_000) => {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256" })}.${encode({ sub: name, iat, exp: iat + lifetime })}.${name}`;
};
const student = { id: "u1", student_id: "STU-1", username: "ana" };

const failWith = (status, data = {}) => async (config) => {
  const error = new Error(`HTTP ${status}`);
  error.config = config;
  error.response = { status, data };
  throw error;
};

function assertSignedOut() {
  assert.equal(useAuthStore.getState().token, null);
  assert.equal(useAuthStore.getState().user, null);
  assert.equal(useChatStore.getState().studentId, null);
  assert.equal(useChatStore.getState().messages.length, 1);
  assert.equal(session.getItem("auth-storage"), null);
  assert.equal(session.getItem("chat-storage"), null);
  assert.ok(!session.keys().some((key) => key.startsWith("empathy_")));
}

beforeEach(() => {
  endSession();
  local.clear();
  session.clear();
  redirects.length = 0;
});

test("the token is stored only in sessionStorage, under one key", () => {
  const token = makeToken("ana");
  startSession(student, token);

  assert.equal(getAccessToken(), token);
  assert.ok(!local.text().includes(token));
  const keysWithToken = session.keys().filter((key) => session.getItem(key).includes(token));
  assert.deepEqual(keysWithToken, ["auth-storage"]);
});

test("ending a session clears login, chat and activity data but keeps settings", () => {
  startSession(student, makeToken("ana"));
  useChatStore.getState().addMessage({ id: 2, role: "user", content: "private" });
  session.setItem("empathy_activity_preview:activity_01", "{}");
  session.setItem("empathy_activity_preview:activity_02", "{}");
  session.setItem("empathy_chat_flow_conv-1", "{}");
  session.setItem("empathy_deferred_activity_conv-1", "{}");
  local.setItem("app-language", "si");
  local.setItem("app-settings", "{}");

  endSession();

  assertSignedOut();
  assert.deepEqual(local.keys().sort(), ["app-language", "app-settings"]);
  assert.deepEqual(redirects, ["/login"]);
});

test("login data left in localStorage by older versions is removed", () => {
  for (const key of ["auth-storage", "token", "access_token", "chat-storage", "empathy_activity_preview:a"]) {
    local.setItem(key, "old");
  }
  local.setItem("app-language", "ta");
  removeLegacyLocalStorage();
  assert.deepEqual(local.keys(), ["app-language"]);
});

test("a 401 from an axios request signs out once, with the expired notice", async () => {
  startSession(student, makeToken("ana"));
  const results = await Promise.allSettled([
    api.get("/api/conversations", { adapter: failWith(401) }),
    api.get("/api/safety/status", { adapter: failWith(401) }),
  ]);
  assert.ok(results.every((result) => result.status === "rejected"));
  assertSignedOut();
  assert.deepEqual(redirects, ["/login?session=expired"]);
});

test("a 401 from a progress request signs out with the expired notice", async () => {
  const originalFetch = globalThis.fetch;
  const token = makeToken("ana");
  startSession(student, token);
  let sentHeader;
  globalThis.fetch = async (_url, options) => {
    sentHeader = options.headers.Authorization;
    return { ok: false, status: 401, json: async () => ({ error: "expired" }) };
  };
  try {
    await assert.rejects(getOverallProgress());
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(sentHeader, `Bearer ${token}`);
  assertSignedOut();
  assert.deepEqual(redirects, ["/login?session=expired"]);
});

test("a wrong password does not redirect, so there is no redirect loop", async () => {
  await assert.rejects(api.post("/api/auth/login", {}, { adapter: failWith(401) }));
  await assert.rejects(api.get("/api/profile", { adapter: failWith(401) }));
  assert.deepEqual(redirects, []);
});

test("a late 401 from an earlier login does not end the current session", () => {
  const oldToken = makeToken("old");
  const newToken = makeToken("new");
  startSession(student, newToken);
  assert.equal(handleAuthFailure({ status: 401, requestToken: oldToken }), false);
  assert.equal(getAccessToken(), newToken);
});

test("an account put on hold is signed out; other 403, 423 and 503 answers are not", () => {
  const token = makeToken("ana");
  startSession(student, token);
  for (const status of [403, 423, 500, 503]) {
    assert.equal(handleAuthFailure({ status, requestToken: token }), false);
  }
  assert.equal(getAccessToken(), token);
  assert.equal(handleAuthFailure({ status: 403, code: "account_on_hold", requestToken: token }), true);
  assertSignedOut();
  assert.deepEqual(redirects, ["/login?session=on_hold"]);
});

test("signing in as another student never keeps the previous student's chat", () => {
  startSession(student, makeToken("ana"));
  const firstConversation = useChatStore.getState().conversationId;
  useChatStore.getState().addMessage({ id: 2, role: "user", content: "private" });

  startSession({ ...student, id: "u2", student_id: "STU-2" }, makeToken("ben"));

  assert.equal(useChatStore.getState().studentId, "STU-2");
  assert.notEqual(useChatStore.getState().conversationId, firstConversation);
  assert.ok(!session.text().includes("private"));
});

test("local expiry follows the token lifetime even when the computer clock is wrong", () => {
  const before = Date.now();
  startSession(student, makeToken("ana", 1800, 1_000_000_000));
  const { expiresAt } = useAuthStore.getState();
  assert.ok(expiresAt >= before + 1_800_000 && expiresAt <= Date.now() + 1_800_000);
});

test("no source file keeps login or chat data in localStorage", () => {
  const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const files = fs.readdirSync(src, { recursive: true })
    .map(String)
    .filter((file) => /\.jsx?$/.test(file) && !file.startsWith("tests"));
  for (const file of files) {
    const text = fs.readFileSync(path.join(src, file), "utf8");
    assert.doesNotMatch(
      text,
      /localStorage\.\w+\(\s*["'](token|access_token|auth-storage|chat-storage)/,
      file,
    );
  }
});

test("refreshSessionIfActive refreshes active sessions in-place without clearing chat", async () => {
  const initialToken = makeToken("ana", 1800);
  const refreshedToken = makeToken("ana-refreshed", 1800);
  startSession(student, initialToken);
  useChatStore.getState().addMessage({ id: 2, role: "user", content: "draft work" });

  const expiresAt = useAuthStore.getState().expiresAt;
  const insideLeadNow = expiresAt - 2 * 60 * 1000;
  recordSessionActivity(insideLeadNow - 30 * 1000);

  let calls = 0;
  const refreshFn = async () => {
    calls += 1;
    return { access_token: refreshedToken };
  };

  const [first, second] = await Promise.all([
    refreshSessionIfActive(refreshFn, { now: insideLeadNow }),
    refreshSessionIfActive(refreshFn, { now: insideLeadNow }),
  ]);

  assert.equal(first, true);
  assert.equal(second, true);
  assert.equal(calls, 1);
  assert.equal(getAccessToken(), refreshedToken);
  assert.equal(useChatStore.getState().messages.length, 2);
});

test("refreshSessionIfActive skips refresh when user is idle or outside refresh window", async () => {
  startSession(student, makeToken("ana", 1800));
  const expiresAt = useAuthStore.getState().expiresAt;

  let calls = 0;
  const refreshFn = async () => {
    calls += 1;
    return { access_token: makeToken("unused", 1800) };
  };

  // Outside refresh lead window (10 minutes left)
  const outsideLeadNow = expiresAt - 10 * 60 * 1000;
  recordSessionActivity(outsideLeadNow);
  assert.equal(await refreshSessionIfActive(refreshFn, { now: outsideLeadNow }), false);

  // Inside refresh lead window, but idle for 10 minutes (> 5-minute lead)
  const insideLeadNow = expiresAt - 2 * 60 * 1000;
  recordSessionActivity(insideLeadNow - 10 * 60 * 1000);
  assert.equal(await refreshSessionIfActive(refreshFn, { now: insideLeadNow }), false);
  assert.equal(calls, 0);
});

test("refreshSessionIfActive avoids tight retry loops on temporary network errors and caps at absolute expiry", async () => {
  // 1. Temporary network error triggers cooldown without logging out
  const token = makeToken("ana", 1800);
  startSession(student, token);
  const expiresAt = useAuthStore.getState().expiresAt;
  const t0 = expiresAt - 2 * 60 * 1000;
  recordSessionActivity(t0);

  let calls = 0;
  const failingRefresh = async () => {
    calls += 1;
    throw new Error("Network Error");
  };

  assert.equal(await refreshSessionIfActive(failingRefresh, { now: t0 }), false);
  assert.equal(getAccessToken(), token); // Not logged out
  // Immediate retry 1 second later is suppressed by cooldown
  recordSessionActivity(t0 + 1000);
  assert.equal(await refreshSessionIfActive(failingRefresh, { now: t0 + 1000 }), false);
  assert.equal(calls, 1);

  // After 30s cooldown, retry is allowed and succeeds
  const nextToken = makeToken("ana-2", 1800);
  recordSessionActivity(t0 + 31_000);
  assert.equal(
    await refreshSessionIfActive(async () => ({ access_token: nextToken }), { now: t0 + 31_000 }),
    true,
  );
  assert.equal(getAccessToken(), nextToken);

  // 2. Token capped at <= 5 min (near 8h absolute expiry) does not loop
  const cappedToken = makeToken("ana-capped", 240);
  startSession(student, cappedToken);
  const cappedNow = useAuthStore.getState().expiresAt - 120 * 1000;
  recordSessionActivity(cappedNow);
  let cappedCalls = 0;
  assert.equal(
    await refreshSessionIfActive(async () => {
      cappedCalls += 1;
      return { access_token: makeToken("unused", 240) };
    }, { now: cappedNow }),
    false,
  );
  assert.equal(cappedCalls, 0);
});
