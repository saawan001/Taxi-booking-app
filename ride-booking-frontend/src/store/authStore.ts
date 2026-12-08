import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User, UserRole } from "@/types";

export interface PortalSession {
  user: User;
  accessToken: string;
  refreshToken: string | null;
}

export function getPortalRoleFromPath(pathname?: string): UserRole {
  const path = pathname ?? (typeof window !== "undefined" ? window.location.pathname : "/");
  if (path.startsWith("/admin")) return "admin";
  if (path.startsWith("/rider") || path.startsWith("/driver")) return "rider";
  return "customer";
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessions: Partial<Record<UserRole, PortalSession>>;
  setAuth: (payload: {
    user: User;
    accessToken: string;
    refreshToken?: string | null;
  }) => void;
  setTokens: (accessToken: string, refreshToken?: string | null, role?: UserRole) => void;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  logout: (role?: UserRole) => void;
  hasRole: (roles: UserRole[]) => boolean;
  getSession: (role?: UserRole) => PortalSession | null;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      sessions: {},
      setAuth: ({ user, accessToken, refreshToken }) => {
        const nextRefresh = refreshToken ?? get().sessions[user.role]?.refreshToken ?? null;
        set((state) => ({
          user,
          accessToken,
          refreshToken: nextRefresh,
          isAuthenticated: true,
          sessions: {
            ...state.sessions,
            [user.role]: {
              user,
              accessToken,
              refreshToken: nextRefresh,
            },
          },
        }));
      },
      setTokens: (accessToken, refreshToken, role) => {
        const targetRole = role ?? getPortalRoleFromPath();
        set((state) => {
          const existing = state.sessions[targetRole];
          const nextRefresh = refreshToken ?? existing?.refreshToken ?? state.refreshToken;
          const nextSessions = existing
            ? {
                ...state.sessions,
                [targetRole]: {
                  ...existing,
                  accessToken,
                  refreshToken: nextRefresh,
                },
              }
            : state.sessions;
          const isCurrent = getPortalRoleFromPath() === targetRole;
          return {
            sessions: nextSessions,
            ...(isCurrent
              ? {
                  accessToken,
                  refreshToken: nextRefresh,
                }
              : {}),
          };
        });
      },
      setUser: (user) =>
        set((state) => {
          if (!user) {
            return { user: null, isAuthenticated: false };
          }
          const existing = state.sessions[user.role];
          return {
            user,
            isAuthenticated: true,
            sessions: existing
              ? {
                  ...state.sessions,
                  [user.role]: { ...existing, user },
                }
              : state.sessions,
          };
        }),
      setLoading: (isLoading) => set({ isLoading }),
      logout: (role) => {
        const targetRole = role ?? getPortalRoleFromPath();
        set((state) => {
          const nextSessions = { ...state.sessions };
          delete nextSessions[targetRole];
          const activePortal = getPortalRoleFromPath();
          const fallback = nextSessions[activePortal] ?? null;
          return {
            sessions: nextSessions,
            user: fallback?.user ?? null,
            accessToken: fallback?.accessToken ?? null,
            refreshToken: fallback?.refreshToken ?? null,
            isAuthenticated: Boolean(fallback),
          };
        });
      },
      hasRole: (roles) => {
        const session = get().getSession();
        const currentRole = session?.user?.role ?? get().user?.role;
        if (!currentRole) return false;
        return roles.includes(currentRole);
      },
      getSession: (role) => {
        const targetRole = role ?? getPortalRoleFromPath();
        const state = get();
        if (state.sessions[targetRole]) {
          return state.sessions[targetRole] ?? null;
        }
        if (state.user?.role === targetRole && state.accessToken) {
          return {
            user: state.user,
            accessToken: state.accessToken,
            refreshToken: state.refreshToken,
          };
        }
        return null;
      },
    }),
    {
      name: "rydr-auth",
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
        sessions: state.sessions,
      }),
    }
  )
);
