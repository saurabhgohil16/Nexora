import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "@/context/AuthContext";
import { getHomeRouteForRole } from "@/utils/roleRouting";

/**
 * Guards the normal Control Room (`/app/**`).
 * - Unauthenticated -> `/`
 * - SUPER_ADMIN -> `/super-admin` (Super Admin must NOT enter Control Room)
 * - USER & ADMIN -> allowed
 */
export function ProtectedRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/" state={{ from: location }} replace />;
  }

  if (user?.system_role === "SUPER_ADMIN") {
    return <Navigate to="/super-admin" replace />;
  }

  return <Outlet />;
}

/**
 * Guards public-only auth pages (`/login`, `/register`).
 * Redirects already-authenticated users to their role-specific dashboard.
 */
export function PublicOnlyRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return null;
  }

  if (isAuthenticated) {
    const target = getHomeRouteForRole(user?.system_role);
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
