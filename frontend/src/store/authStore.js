// src/store/authStore.js
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { jwtDecode } from "jwt-decode";

export function getTokenLifetimeMs(token) {
  try {
    const { iat, exp } = jwtDecode(token);
    return Number.isFinite(iat) && Number.isFinite(exp)
      ? Math.max(0, (exp - iat) * 1000)
      : null;
  } catch {
    return null; // The server still decides whether the token is valid.
  }
}

/**
 * When the token stops working, on this computer's clock. Uses the token's
 * lifetime rather than its `exp` time, so a wrong clock cannot sign users out.
 */
function getLocalExpiry(token) {
  const lifetimeMs = getTokenLifetimeMs(token);
  return lifetimeMs !== null ? Date.now() + lifetimeMs : null;
}

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      expiresAt: null,
      setAuth: (user, token) => set({ user, token, expiresAt: getLocalExpiry(token) }),
      setToken: (token) => set({ token, expiresAt: getLocalExpiry(token) }),
      updateUser: (updates) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...updates } : state.user,
        })),
      clearAuth: () => set({
        user: null,
        token: null,
        expiresAt: null,
      }),
    }),
    {
      name: "auth-storage",
      // Per tab, and gone when the tab closes.
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        expiresAt: state.expiresAt,
      }),
    }
  )
);

export default useAuthStore;
