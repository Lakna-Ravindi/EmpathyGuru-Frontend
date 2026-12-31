// src/components/common/StudentRoute.jsx
import { Navigate, Outlet } from "react-router-dom";
import useAuthStore from "../../store/authStore";

export default function StudentRoute() {
  const user = useAuthStore((state) => state.user);

  if (user?.role === "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
