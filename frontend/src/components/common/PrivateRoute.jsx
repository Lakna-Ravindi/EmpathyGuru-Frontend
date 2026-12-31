// src/components/common/PrivateRoute.jsx
import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import useAuthStore from "../../store/authStore";
import { LOGIN_PATH, endSession } from "../../utils/authSession";

export default function PrivateRoute() {
  const token = useAuthStore((state) => state.token);
  const expiresAt = useAuthStore((state) => state.expiresAt);

  // Sign out when the token expires, even if the page sends no requests.
  useEffect(() => {
    if (!token || !expiresAt) return undefined;

    const endIfExpired = () => {
      if (Date.now() >= expiresAt) endSession("expired");
    };
    endIfExpired();
    const timer = setTimeout(endIfExpired, Math.max(0, expiresAt - Date.now()) + 50);
    // Timers pause while a computer sleeps, so check again on return.
    document.addEventListener("visibilitychange", endIfExpired);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", endIfExpired);
    };
  }, [token, expiresAt]);

  return token ? <Outlet /> : <Navigate to={LOGIN_PATH} replace />;
}
