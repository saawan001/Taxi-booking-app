import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ROLE_HOME_ROUTES } from "@/constants";
import { authService, mapBackendUser } from "@/services/auth.service";
import { getPortalRoleFromPath, useAuthStore } from "@/store/authStore";
import { toast } from "@/store/toastStore";
import type { LoginPayload, RegisterPayload, UserRole } from "@/types";
import { getDemoUser, type DemoUserDetails } from "@/utils/demoAdapter";
import { handleAppError } from "@/utils/errorHandler";

export function useAuth() {
  const navigate = useNavigate();
  const location = useLocation();
  const portalRole = getPortalRoleFromPath(location.pathname);
  const {
    isLoading,
    setAuth,
    setUser,
    setLoading,
    logout: clearAuth,
  } = useAuthStore();
  const session = useAuthStore((s) => s.getSession(portalRole));
  const user = session?.user ?? null;
  const accessToken = session?.accessToken ?? null;
  const isAuthenticated = Boolean(session?.user && session?.accessToken);

  const login = useCallback(
    async (
      payload: LoginPayload,
      expectedRole?: UserRole,
      options?: { skipNavigate?: boolean }
    ) => {
      setLoading(true);
      try {
        const res = await authService.login(payload);
        const body = res.data;

        if (!body.success || !body.data?.access_token) {
          throw new Error(body.message || "Authentication failed.");
        }

        const { access_token, refresh_token, user: rawUser } = body.data;
        const authedUser = mapBackendUser(rawUser);

        if (expectedRole && authedUser.role !== expectedRole) {
          clearAuth();
          toast.error("Access denied", `Please use the ${authedUser.role} portal to sign in.`);
          return false;
        }

        setAuth({ user: authedUser, accessToken: access_token, refreshToken: refresh_token ?? null });
        toast.success(body.message || "Signed in successfully");
        if (!options?.skipNavigate) {
          const target = ROLE_HOME_ROUTES[authedUser.role] || "/customer/dashboard";
          navigate(target, { replace: true });
        }
        return true;
      } catch (err) {
        const normalized = handleAppError(err, "auth.login");
        toast.error("Sign in failed", normalized.message);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [clearAuth, navigate, setAuth, setLoading]
  );

  const loginWithGoogle = useCallback(
    async (
      payload: { credential?: string; access_token?: string },
      role: Extract<UserRole, "customer" | "rider">,
      options?: { skipNavigate?: boolean }
    ) => {
      setLoading(true);
      try {
        const res = await authService.googleLogin({ ...payload, role });
        const rawBody = res.data as unknown as Record<string, unknown>;
        const inner = (
          rawBody?.data && typeof rawBody.data === "object" ? rawBody.data : rawBody
        ) as Record<string, unknown>;
        const access_token = (inner?.access_token ?? inner?.access) as string | undefined;
        const refresh_token = (inner?.refresh_token ?? inner?.refresh) as string | undefined;
        const rawUser = inner?.user as Parameters<typeof mapBackendUser>[0] | undefined;

        if (!access_token || !rawUser) {
          throw new Error(
            (typeof rawBody?.message === "string" && rawBody.message) ||
              "Google authentication failed."
          );
        }
        const authedUser = mapBackendUser(rawUser);
        setAuth({ user: authedUser, accessToken: access_token, refreshToken: refresh_token ?? null });
        toast.success("Signed in with Google", `Welcome, ${authedUser.full_name || authedUser.email}!`);
        if (!options?.skipNavigate) {
          const target = ROLE_HOME_ROUTES[authedUser.role] || "/customer/dashboard";
          navigate(target, { replace: true });
        }
        return true;
      } catch (err) {
        const normalized = handleAppError(err, "auth.googleLogin");
        toast.error("Google sign in failed", normalized.message);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [navigate, setAuth, setLoading]
  );

  const register = useCallback(
    async (payload: RegisterPayload, redirectPath = "/customer/login") => {
      setLoading(true);
      try {
        const res = await authService.register(payload);
        const body = res.data;

        if (!body.success) {
          throw new Error(body.message || "Registration failed.");
        }

        toast.success("Account created", body.message || "You can now sign in.");
        navigate(redirectPath);
        return true;
      } catch (err) {
        const normalized = handleAppError(err, "auth.register");
        toast.error("Registration failed", normalized.message);
        return false;
      } finally {
        setLoading(false);
      }
    },
    [navigate, setLoading]
  );

  const logout = useCallback(
    async (redirectTo = "/") => {
      clearAuth(portalRole);
      toast.info("Signed out");
      navigate(redirectTo, { replace: true });
    },
    [clearAuth, navigate, portalRole]
  );

  const refreshCurrentUser = useCallback(async () => {
    if (!accessToken) return null;
    try {
      const res = await authService.me();
      const rawUser = res.data?.data;
      if (!rawUser) return null;
      const mapped = mapBackendUser(rawUser);
      setUser(mapped);
      return mapped;
    } catch (err) {
      handleAppError(err, "auth.me");
      return null;
    }
  }, [accessToken, setUser]);

  const loginDemo = useCallback(
    (role: UserRole, details?: DemoUserDetails) => {
      const demoUser = getDemoUser(role, details);
      setAuth({
        user: demoUser,
        accessToken: `demo-access-${role}-${Date.now()}`,
        refreshToken: null,
      });
      toast.success("Demo Mode active", `Signed in as ${demoUser.full_name} (${role}).`);
      const target = ROLE_HOME_ROUTES[demoUser.role] || "/customer/dashboard";
      navigate(target, { replace: true });
    },
    [navigate, setAuth]
  );

  return {
    user,
    accessToken,
    isAuthenticated,
    isLoading,
    login,
    loginWithGoogle,
    loginDemo,
    register,
    logout,
    refreshCurrentUser,
  };
}
