import api from "./api";
import { mapBackendUser, type BackendUserResponse } from "./auth.service";
import { API_ENDPOINTS } from "@/constants";
import type { ApiResponse, SavedAddress, User } from "@/types";

function unwrapData<T>(payload: ApiResponse<T> | T): T {
  if (payload && typeof payload === "object" && "data" in payload && "success" in payload) {
    return (payload as ApiResponse<T>).data as T;
  }
  return payload as T;
}

export const userService = {
  getProfile: async () => {
    const res = await api.get<ApiResponse<BackendUserResponse> | BackendUserResponse>(
      API_ENDPOINTS.USERS.PROFILE
    );
    const raw = unwrapData(res.data);
    return {
      ...res,
      data: raw && "role" in raw && typeof raw.role === "number" ? mapBackendUser(raw) : (raw as unknown as User),
    };
  },

  updateProfile: async (payload: Partial<User>) => {
    const nameParts = payload.full_name?.trim().split(/\s+/) ?? [];
    const first_name = payload.first_name ?? (nameParts[0] || undefined);
    const last_name =
      payload.last_name ?? (nameParts.length > 1 ? nameParts.slice(1).join(" ") : undefined);

    const res = await api.post<ApiResponse<BackendUserResponse> | BackendUserResponse>(
      API_ENDPOINTS.USERS.UPDATE_PROFILE,
      {
        first_name,
        last_name,
        email: payload.email ?? undefined,
        phone: payload.phone ?? undefined,
        language: payload.language ?? undefined,
        city: payload.city ?? undefined,
        latitude: payload.latitude ?? undefined,
        longitude: payload.longitude ?? undefined,
      }
    );
    const raw = unwrapData(res.data);
    return {
      ...res,
      data: raw && "role" in raw && typeof raw.role === "number" ? mapBackendUser(raw) : (raw as unknown as User),
    };
  },

  uploadProfileImage: async (file: File) => {
    type AvatarPayload = BackendUserResponse | { avatar_url?: string; image?: string };
    const formData = new FormData();
    formData.append("file", file);
    const res = await api.post<ApiResponse<AvatarPayload> | AvatarPayload>(
      API_ENDPOINTS.USERS.PROFILE_IMAGE,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    const raw = unwrapData<AvatarPayload>(res.data);
    return {
      ...res,
      data: {
        avatar_url:
          (raw as BackendUserResponse)?.profile_image_url ??
          (raw as { avatar_url?: string })?.avatar_url,
        image:
          (raw as BackendUserResponse)?.profile_image_url ??
          (raw as { image?: string })?.image,
      },
    };
  },

  getAddresses: () => api.get<SavedAddress[]>(API_ENDPOINTS.USERS.ADDRESSES),

  addAddress: (payload: Omit<SavedAddress, "id">) =>
    api.post<SavedAddress>(API_ENDPOINTS.USERS.ADDRESSES, payload),

  deleteAddress: (id: string | number) =>
    api.delete(API_ENDPOINTS.USERS.ADDRESS_DETAIL(id)),
};
