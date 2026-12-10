import api from "./api";
import { API_ENDPOINTS } from "@/constants";
import type {
  Booking,
  BookingStatus,
  BookingTrackResponse,
  FareEstimateResponse,
} from "@/types";

export interface EstimatePayload {
  pickup_latitude: number;
  pickup_longitude: number;
  dropoff_latitude: number;
  dropoff_longitude: number;
  vehicle_category_id?: number | string;
  coupon_code?: string | null;
}

export interface CreateBookingPayload {
  pickup_address: string;
  pickup_latitude: number;
  pickup_longitude: number;
  dropoff_address: string;
  dropoff_latitude: number;
  dropoff_longitude: number;
  vehicle_category_id?: number | string;
  coupon_code?: string | null;
  preferred_payment_method?: string;
  is_scheduled?: boolean;
  scheduled_at?: string | null;
  is_shared?: boolean;
  fare_split_mode?: "equal" | "distance_proportional";
  seats_booked?: number;
  preferred_driver_id?: number;
  family_member_id?: number;
  passenger_name?: string;
  passenger_phone?: string;
  women_driver_preferred?: boolean;
  senior_assistance_needed?: boolean;
}

function normalizeCategoryId(id?: number | string): number | string | undefined {
  if (id === undefined || id === null || id === "") return undefined;
  const num = Number(id);
  return Number.isInteger(num) && num >= 1 ? num : id;
}

export interface BookingQueryParams {
  status?: BookingStatus | string;
  search?: string;
  page?: number;
  limit?: number;
}

export const bookingService = {
  estimate: (payload: EstimatePayload) =>
    api.post<FareEstimateResponse>(API_ENDPOINTS.BOOKINGS.ESTIMATE, {
      ...payload,
      vehicle_category_id: normalizeCategoryId(payload.vehicle_category_id) ?? 1,
    }),

  estimateAll: (payload: Omit<EstimatePayload, "vehicle_category_id">) =>
    api.post<{ estimates: FareEstimateResponse[] }>("/api/bookings/estimate-all/", payload),

  previewShared: (payload: {
    pickup_latitude: number;
    pickup_longitude: number;
    dropoff_latitude: number;
    dropoff_longitude: number;
    vehicle_category_id?: number | string;
    coupon_code?: string | null;
    split_mode?: "equal" | "distance_proportional";
    seats_booked?: number;
  }) =>
    api.post<import("@/types").SharedFarePreviewResponse>("/api/bookings/shared/preview/", {
      ...payload,
      vehicle_category_id: normalizeCategoryId(payload.vehicle_category_id) ?? 1,
    }),

  create: (payload: CreateBookingPayload) =>
    api.post<Booking>(API_ENDPOINTS.BOOKINGS.LIST, {
      ...payload,
      vehicle_category_id: normalizeCategoryId(payload.vehicle_category_id) ?? 1,
    }),

  getAll: (params?: BookingQueryParams) =>
    api.get<Booking[] | { results: Booking[]; count: number }>(
      API_ENDPOINTS.BOOKINGS.LIST,
      { params }
    ),

  getById: (id: string | number) => api.get<Booking>(API_ENDPOINTS.BOOKINGS.DETAIL(id)),

  cancel: (id: string | number, reason?: string) =>
    api.post<Booking>(API_ENDPOINTS.BOOKINGS.CANCEL(id), reason ? { reason } : {}),

  accept: (id: string | number) => api.post<Booking>(API_ENDPOINTS.BOOKINGS.ACCEPT(id)),

  reject: (id: string | number, reason?: string) =>
    api.post<Booking>(API_ENDPOINTS.BOOKINGS.REJECT(id), reason ? { reason } : {}),

  updateStatus: (id: string | number, status: BookingStatus, otp?: string) =>
    api.patch<Booking>(API_ENDPOINTS.BOOKINGS.STATUS(id), { status, otp }),

  track: (id: string | number) =>
    api.get<BookingTrackResponse>(API_ENDPOINTS.BOOKINGS.TRACK(id)),
};
