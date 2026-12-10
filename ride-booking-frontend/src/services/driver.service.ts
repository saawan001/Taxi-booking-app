import api from "./api";
import { API_ENDPOINTS } from "@/constants";
import type {
  ApiResponse,
  Booking,
  DriverDocument,
  DriverEarnings,
  DriverProfile,
  DriverSummary,
} from "@/types";

export interface DriverRegisterPayload {
  full_name?: string;
  first_name?: string;
  last_name?: string;
  email: string;
  phone: string;
  password: string;
  license_number?: string;
  referral_code?: string;
}

function unwrapData<T>(payload: ApiResponse<T> | T): T {
  if (payload && typeof payload === "object" && "data" in payload && "success" in payload) {
    return (payload as ApiResponse<T>).data as T;
  }
  return payload as T;
}

export const driverService = {
  register: (payload: DriverRegisterPayload) => {
    const parts = payload.full_name?.trim().split(/\s+/) ?? [];
    return api.post(API_ENDPOINTS.DRIVERS.REGISTER, {
      first_name: payload.first_name ?? (parts[0] || "Driver"),
      last_name: payload.last_name ?? (parts.slice(1).join(" ") || "Partner"),
      email: payload.email,
      phone: payload.phone,
      password: payload.password,
      referral_code: payload.referral_code || null,
    });
  },

  uploadDocument: async (documentType: string | number, file: File) => {
    const formData = new FormData();
    formData.append("document_type", String(documentType));
    formData.append("file", file);
    const res = await api.post<ApiResponse<DriverDocument> | DriverDocument>(
      API_ENDPOINTS.DRIVERS.DOCUMENTS,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return { ...res, data: unwrapData(res.data) };
  },

  getDocuments: async (params?: { document_type?: number; verification_status?: number }) => {
    const res = await api.get<ApiResponse<DriverDocument[]> | DriverDocument[]>(
      API_ENDPOINTS.DRIVERS.DOCUMENTS,
      { params }
    );
    const data = unwrapData(res.data);
    return { ...res, data: Array.isArray(data) ? data : [] };
  },

  getProfile: () => api.get<DriverProfile>(API_ENDPOINTS.DRIVERS.PROFILE),

  updateAvailability: (isOnline: boolean) =>
    api.put<{ is_online: boolean }>(API_ENDPOINTS.DRIVERS.AVAILABILITY, {
      is_online: isOnline,
    }),

  getEarnings: async () => {
    type BackendEarnings = DriverEarnings & {
      today_earnings?: number;
      weekly_earnings?: number;
      monthly_earnings?: number;
      total_earnings?: number;
      recent_trips?: Array<{
        booking_id: string | number;
        pickup_address?: string;
        dropoff_address?: string;
        distance_km?: number;
        fare?: number;
        completed_at?: string;
      }>;
    };
    const res = await api.get<BackendEarnings>(API_ENDPOINTS.DRIVERS.EARNINGS);
    const raw = res.data;
    const normalized: DriverEarnings = {
      ...raw,
      today: raw.today ?? raw.today_earnings ?? 0,
      weekly: raw.weekly ?? raw.weekly_earnings ?? 0,
      monthly: raw.monthly ?? raw.monthly_earnings ?? 0,
      total: raw.total ?? raw.total_earnings ?? 0,
      history:
        raw.history ??
        (Array.isArray(raw.recent_trips)
          ? raw.recent_trips.map((t) => ({
              id: String(t.booking_id),
              booking_id: String(t.booking_id),
              amount: t.fare ?? 0,
              date: t.completed_at ?? "",
              pickup_address: t.pickup_address,
              dropoff_address: t.dropoff_address,
            }))
          : []),
    };
    return { ...res, data: normalized };
  },

  getBookings: (params?: { status?: string; page?: number }) =>
    api.get<Booking[] | { results: Booking[]; count: number }>(
      API_ENDPOINTS.DRIVERS.BOOKINGS,
      { params }
    ),

  getRideRequests: async () => {
    type RequestsPayload = Booking[] | { results?: Booking[]; requests?: Booking[]; items?: Booking[] };
    const res = await api.get<ApiResponse<RequestsPayload> | RequestsPayload>(
      API_ENDPOINTS.DRIVERS.RIDE_REQUESTS
    );
    const inner = unwrapData<RequestsPayload>(res.data);
    const list = Array.isArray(inner)
      ? inner
      : inner?.results ?? inner?.requests ?? inner?.items ?? [];
    return { ...res, data: list };
  },

  getActiveRide: async () => {
    try {
      const res = await api.get<ApiResponse<Booking | { ride?: Booking | null } | null> | Booking | null>(
        API_ENDPOINTS.DRIVERS.RIDE_ACTIVE
      );
      const inner = unwrapData(res.data);
      const ride =
        inner && typeof inner === "object" && "ride" in inner
          ? (inner as { ride?: Booking | null }).ride ?? null
          : (inner as Booking | null);
      return { ...res, data: ride && ride.id ? ride : null };
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        return { data: null };
      }
      throw err;
    }
  },

  acceptRide: async (rideId: string | number) => {
    const res = await api.post<ApiResponse<Booking> | Booking>(
      API_ENDPOINTS.DRIVERS.RIDE_ACCEPT(rideId)
    );
    return { ...res, data: unwrapData(res.data) };
  },

  rejectRide: async (rideId: string | number, reason?: string) => {
    const res = await api.post<ApiResponse<Booking> | Booking>(
      API_ENDPOINTS.DRIVERS.RIDE_REJECT(rideId),
      reason ? { reason } : {}
    );
    return { ...res, data: unwrapData(res.data) };
  },

  updateLocation: (latitude: number, longitude: number) =>
    api.post<{
      message: string;
      driver_id: number;
      latitude: number;
      longitude: number;
      last_updated: string;
    }>(API_ENDPOINTS.DRIVERS.LOCATION, { latitude, longitude }),

  getNearbyDrivers: (latitude: number, longitude: number, radiusKm = 5) =>
    api.get<{ count: number; drivers: DriverSummary[] } | DriverSummary[]>(
      API_ENDPOINTS.DRIVERS.NEARBY,
      {
        params: { latitude, longitude, radius_km: radiusKm },
      }
    ),

  getAdminDrivers: async (params?: { search?: string; status?: string; page?: number; limit?: number }) => {
    type AdminDriversPayload =
      | { items: DriverProfile[]; total: number }
      | DriverProfile[]
      | { results: DriverProfile[]; count: number };
    const res = await api.get<ApiResponse<AdminDriversPayload> | AdminDriversPayload>(
      API_ENDPOINTS.DRIVERS.ADMIN_LIST,
      { params }
    );
    const inner = unwrapData<AdminDriversPayload>(res.data);
    if (inner && typeof inner === "object" && "items" in inner) {
      return {
        ...res,
        data: { results: inner.items, count: inner.total },
      };
    }
    return { ...res, data: inner as DriverProfile[] | { results: DriverProfile[]; count: number } };
  },

  verifyDriver: async (id: string, payload: { status: "approved" | "rejected"; reason?: string }) => {
    const res = await api.patch<ApiResponse<DriverProfile> | DriverProfile>(
      API_ENDPOINTS.DRIVERS.ADMIN_VERIFY(id),
      {
        status: payload.status,
        reason: payload.reason ?? null,
      }
    );
    return { ...res, data: unwrapData(res.data) };
  },

  getNearby: async (latitude: number, longitude: number, radius_km = 15) => {
    const res = await api.get<{
      count: number;
      drivers: Array<{
        id: number;
        name: string;
        latitude: number;
        longitude: number;
        distance_km: number;
        eta_minutes: number;
        rating: number;
        completed_rides: number;
        vehicle_model?: string | null;
        vehicle_plate?: string | null;
        is_online: boolean;
      }>;
    }>("/api/drivers/nearby/", { params: { latitude, longitude, radius_km, limit: 15 } });
    return res.data?.drivers ?? [];
  },
};
