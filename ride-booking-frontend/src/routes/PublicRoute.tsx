import { Navigate, Outlet } from "react-router-dom";
import { ROLE_HOME_ROUTES } from "@/constants";
import { getPortalRoleFromPath, useAuthStore } from "@/store/authStore";
import type { UserRole } from "@/types";

interface PublicRouteProps {
  portalRole?: UserRole;
}

export function PublicRoute({ portalRole }: PublicRouteProps) {
  const targetRole = portalRole ?? getPortalRoleFromPath();
  const session = useAuthStore((s) => s.getSession(targetRole));

  if (session?.user?.role && session.accessToken) {
    const redirectPath = ROLE_HOME_ROUTES[session.user.role] || "/customer/dashboard";
    return <Navigate to={redirectPath} replace />;
  }

  return <Outlet />;
}
