import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { API_BASE_URL, ENDPOINTS } from "../constants/config";
import { useAuthStore } from "../store/authStore";

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const { refreshToken, setTokens, logout } = useAuthStore.getState();
  if (!refreshToken) {
    await logout();
    return null;
  }
  try {
    const res = await axios.post<{
      access?: string;
      access_token?: string;
      refresh?: string;
      refresh_token?: string;
    }>(
      `${API_BASE_URL}${ENDPOINTS.AUTH.REFRESH}`,
      { refresh: refreshToken, refresh_token: refreshToken }
    );
    const nextAccess = res.data.access_token ?? res.data.access ?? null;
    const nextRefresh = res.data.refresh_token ?? res.data.refresh ?? null;
    if (!nextAccess) {
      await logout();
      return null;
    }
    await setTokens(nextAccess, nextRefresh);
    return nextAccess;
  } catch {
    await logout();
    return null;
  }
}

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined;
    if (error.response?.status === 401 && original && !original._retry && !original.url?.includes("/login")) {
      original._retry = true;
      refreshPromise ??= refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
      const nextToken = await refreshPromise;
      if (nextToken && original.headers) {
        original.headers.Authorization = `Bearer ${nextToken}`;
        return api(original);
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  const ax = err as { response?: { data?: { detail?: string; message?: string } }; message?: string };
  return ax?.response?.data?.detail || ax?.response?.data?.message || ax?.message || fallback;
}
