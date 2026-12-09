import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import type { User, UserRole } from "../types";

const AUTH_STORAGE_KEY = "rydr_mobile_auth_v1";

interface PersistedAuth {
  user: User;
  accessToken: string;
  refreshToken: string | null;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setAuth: (payload: PersistedAuth) => Promise<void>;
  setTokens: (accessToken: string, refreshToken?: string | null) => Promise<void>;
  setUser: (user: User | null) => Promise<void>;
  logout: () => Promise<void>;
}

export function mapApiUser(raw: Record<string, unknown>): User {
  const rawRole = raw.role;
  const role: UserRole =
    rawRole === 0 || rawRole === "admin"
      ? "admin"
      : rawRole === 2 || rawRole === "rider" || rawRole === "driver"
        ? "rider"
        : "customer";
  return {
    id: Number(raw.id),
    first_name: String(raw.first_name ?? ""),
    last_name: String(raw.last_name ?? ""),
    full_name:
      String(raw.full_name ?? "").trim() ||
      `${String(raw.first_name ?? "")} ${String(raw.last_name ?? "")}`.trim(),
    email: String(raw.email ?? ""),
    phone: String(raw.phone ?? ""),
    role,
    is_active: raw.is_active !== false,
    is_verified: Boolean(raw.is_verified),
    verification_status: raw.verification_status ? String(raw.verification_status) : undefined,
    is_online: Boolean(raw.is_online),
    rating: raw.rating != null ? Number(raw.rating) : undefined,
    wallet_balance: raw.wallet_balance != null ? Number(raw.wallet_balance) : 0,
    city: raw.city ? String(raw.city) : null,
    vehicle_model: raw.vehicle_model ? String(raw.vehicle_model) : null,
    vehicle_plate: raw.vehicle_plate ? String(raw.vehicle_plate) : null,
  };
}

async function savePersisted(data: PersistedAuth | null) {
  try {
    if (!data) {
      await SecureStore.deleteItemAsync(AUTH_STORAGE_KEY);
    } else {
      await SecureStore.setItemAsync(AUTH_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // ignore secure store errors in unsupported environments
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await SecureStore.getItemAsync(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedAuth;
        if (parsed?.accessToken && parsed?.user) {
          set({
            user: parsed.user,
            accessToken: parsed.accessToken,
            refreshToken: parsed.refreshToken ?? null,
            hydrated: true,
          });
          return;
        }
      }
    } catch {
      // ignore parse errors
    }
    set({ hydrated: true });
  },

  setAuth: async ({ user, accessToken, refreshToken }) => {
    const next: PersistedAuth = { user, accessToken, refreshToken: refreshToken ?? null };
    set(next);
    await savePersisted(next);
  },

  setTokens: async (accessToken, refreshToken) => {
    const { user, refreshToken: prevRefresh } = get();
    const nextRefresh = refreshToken ?? prevRefresh ?? null;
    set({ accessToken, refreshToken: nextRefresh });
    if (user) {
      await savePersisted({ user, accessToken, refreshToken: nextRefresh });
    }
  },

  setUser: async (user) => {
    const { accessToken, refreshToken } = get();
    set({ user });
    if (user && accessToken) {
      await savePersisted({ user, accessToken, refreshToken });
    }
  },

  logout: async () => {
    set({ user: null, accessToken: null, refreshToken: null });
    await savePersisted(null);
  },
}));
