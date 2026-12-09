import api from "./api";
import { API_ENDPOINTS, API_ID_TO_ROLE, ROLE_TO_API_ID } from "@/constants";
import type { ApiResponse, ApiUserRole, LoginPayload, RegisterPayload, User, UserRole } from "@/types";

export interface BackendUserResponse {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  phone: string;
  role: ApiUserRole;
  is_active: boolean;
  profile_image_url?: string | null;
  language?: string | null;
  city?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  referral_code?: string | null;
  referred_by?: number | null;
  wallet_balance?: number;
}

export interface BackendLoginResponse {
  user: BackendUserResponse;
  access_token: string;
  refresh_token?: string | null;
  token_type: string;
}

export function mapBackendUser(raw: BackendUserResponse): User {
  return {
    id: String(raw.id),
    first_name: raw.first_name,
    last_name: raw.last_name,
    full_name: raw.full_name,
    email: raw.email,
    phone: raw.phone,
    role: API_ID_TO_ROLE[raw.role] ?? "customer",
    is_active: raw.is_active,
    avatar_url: raw.profile_image_url ?? undefined,
    profile_image_url: raw.profile_image_url ?? null,
    language: raw.language ?? null,
    city: raw.city ?? null,
    latitude: raw.latitude ?? null,
    longitude: raw.longitude ?? null,
    referral_code: raw.referral_code ?? null,
    referred_by: raw.referred_by ?? null,
    wallet_balance: raw.wallet_balance ?? 0,
  };
}

export const authService = {
  register: (payload: RegisterPayload) => {
    if (payload.role === "rider") {
      return api.post<ApiResponse<BackendLoginResponse>>(API_ENDPOINTS.DRIVERS.REGISTER, {
        first_name: payload.first_name,
        last_name: payload.last_name,
        email: payload.email,
        phone: payload.phone,
        password: payload.password,
        referral_code: payload.referral_code || null,
      });
    }
    return api.post<ApiResponse<BackendUserResponse>>(API_ENDPOINTS.AUTH.REGISTER, {
      first_name: payload.first_name,
      last_name: payload.last_name,
      email: payload.email,
      phone: payload.phone,
      password: payload.password,
      role: ROLE_TO_API_ID[payload.role],
      referral_code: payload.referral_code || null,
    });
  },

  login: (payload: LoginPayload) => {
    if (payload.role === "rider") {
      const body: Record<string, unknown> = {
        email: payload.email ?? null,
        phone: payload.phone ?? null,
      };
      if (payload.otp) {
        body.otp = payload.otp;
      }
      if (payload.password) {
        body.password = payload.password;
      }
      return api.post<ApiResponse<BackendLoginResponse>>(API_ENDPOINTS.DRIVERS.LOGIN, body);
    }
    if (payload.role === "customer") {
      const body: Record<string, unknown> = {
        email: payload.email ?? null,
        phone: payload.phone ?? null,
        role: ROLE_TO_API_ID[payload.role],
      };
      if (payload.otp) {
        body.otp = payload.otp;
      }
      if (payload.password) {
        body.password = payload.password;
      }
      return api.post<ApiResponse<BackendLoginResponse>>(API_ENDPOINTS.AUTH.LOGIN, body);
    }
    if (payload.role === "admin") {
      return api.post<ApiResponse<BackendLoginResponse>>(API_ENDPOINTS.AUTH.ADMIN_LOGIN, {
        email: payload.email ?? "",
        password: payload.password,
      });
    }
    return api.post<ApiResponse<BackendLoginResponse>>(API_ENDPOINTS.AUTH.LOGIN, {
      email: payload.email ?? null,
      phone: payload.phone ?? null,
      password: payload.password,
      role: ROLE_TO_API_ID[payload.role],
    });
  },

  googleLogin: (payload: {
    credential?: string;
    access_token?: string;
    role: Extract<UserRole, "customer" | "rider">;
  }) =>
    api.post<ApiResponse<BackendLoginResponse>>("/api/auth/google/", {
      ...payload,
      role: ROLE_TO_API_ID[payload.role],
    }),

  me: () => api.get<ApiResponse<BackendUserResponse>>(API_ENDPOINTS.AUTH.ME),

  forgotPassword: (email: string, role: 1 | 2 = 1) =>
    api.post<ApiResponse<string>>(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, { email, role }),

  resetPassword: (payload: { token: string; password: string; confirm_password?: string }) =>
    api.post<ApiResponse<null>>(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
      reset_token: payload.token,
      new_password: payload.password,
    }),

  verifyEmail: (payload: { token: string; email?: string }) =>
    api.post<{ message?: string }>(API_ENDPOINTS.AUTH.VERIFY_EMAIL, payload),

  verifyPhone: (payload: { phone: string; otp: string }) =>
    api.post<ApiResponse<unknown>>(API_ENDPOINTS.AUTH.VERIFY_PHONE, {
      identifier: payload.phone,
      otp: payload.otp,
    }),

  sendOtp: (payload: {
    email?: string | null;
    phone?: string | null;
    role: Extract<UserRole, "customer" | "rider">;
  }) => {
    const endpoint =
      payload.role === "rider"
        ? API_ENDPOINTS.DRIVERS.SEND_OTP
        : API_ENDPOINTS.AUTH.SEND_OTP;
    return api.post<ApiResponse<unknown>>(endpoint, {
      email: payload.email ?? null,
      phone: payload.phone ?? null,
      role: ROLE_TO_API_ID[payload.role],
    });
  },
};
