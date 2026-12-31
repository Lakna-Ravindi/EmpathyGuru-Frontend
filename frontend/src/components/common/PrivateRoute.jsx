// src/components/common/PrivateRoute.jsx
import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import useAuthStore from "../../store/authStore";
import { refreshSession } from "../../api/authApi";
import {
  LOGIN_PATH,
  REFRESH_LEAD_MS,
  endSession,
  recordSessionActivity,
  refreshSessionIfActive,
} from "../../utils/authSession";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "input", "scroll", "touchstart"];

export default function PrivateRoute() {
  const token = useAuthStore((state) => state.token);
  const expiresAt = useAuthStore((state) => state.expiresAt);

  // Track user activity and refresh the token before expiry when active,
  // while still signing out when idle or past the 8-hour session maximum.
  useEffect(() => {
    if (!token || !expiresAt) return undefined;

    const tryRefresh = () => {
      void refreshSessionIfActive(refreshSession);
    };

    const onActivity = () => {
      recordSessionActivity();
      if (expiresAt - Date.now() <= REFRESH_LEAD_MS) {
        tryRefresh();
      }
    };

    const endIfExpired = () => {
      if (Date.now() >= expiresAt) {
        endSession("expired");
        return;
      }
      if (expiresAt - Date.now() <= REFRESH_LEAD_MS) {
        tryRefresh();
      }
    };

    endIfExpired();
    const expiryTimer = setTimeout(endIfExpired, Math.max(0, expiresAt - Date.now()) + 50);
    const refreshDelay = Math.max(0, expiresAt - Date.now() - REFRESH_LEAD_MS) + 50;
    const refreshTimer = setTimeout(tryRefresh, refreshDelay);

    // Timers pause while a computer sleeps, so check again on return.
    document.addEventListener("visibilitychange", endIfExpired);
    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, onActivity, { passive: true });
    });

    return () => {
      clearTimeout(expiryTimer);
      clearTimeout(refreshTimer);
      document.removeEventListener("visibilitychange", endIfExpired);
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, onActivity);
      });
    };
  }, [token, expiresAt]);

  return token ? <Outlet /> : <Navigate to={LOGIN_PATH} replace />;
}
