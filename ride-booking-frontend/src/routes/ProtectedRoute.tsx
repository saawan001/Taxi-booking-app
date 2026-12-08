import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getPortalRoleFromPath, useAuthStore } from "@/store/authStore";
import type { UserRole } from "@/types";

interface ProtectedRouteProps {
  loginPath?: string;
  portalRole?: UserRole;
}

export function ProtectedRoute({ loginPath = "/customer/login", portalRole }: ProtectedRouteProps) {
  const location = useLocation();
  const targetRole = portalRole ?? getPortalRoleFromPath(location.pathname);
  const session = useAuthStore((s) => s.getSession(targetRole));

  if (!session?.accessToken || !session?.user) {
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  return <Outlet />;
}
