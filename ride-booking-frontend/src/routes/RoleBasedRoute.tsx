import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ROLE_HOME_ROUTES } from "@/constants";
import { getPortalRoleFromPath, useAuthStore } from "@/store/authStore";
import type { UserRole } from "@/types";

interface RoleBasedRouteProps {
  allowedRoles: UserRole[];
  fallbackPath?: string;
}

export function RoleBasedRoute({ allowedRoles, fallbackPath }: RoleBasedRouteProps) {
  const location = useLocation();
  const targetRole = allowedRoles[0] ?? getPortalRoleFromPath(location.pathname);
  const session = useAuthStore((s) => s.getSession(targetRole));

  if (!session?.user) {
    return <Navigate to={fallbackPath || "/customer/login"} replace />;
  }

  if (!allowedRoles.includes(session.user.role)) {
    const userHome = ROLE_HOME_ROUTES[session.user.role] || "/";
    return <Navigate to={userHome} replace />;
  }

  return <Outlet />;
}
