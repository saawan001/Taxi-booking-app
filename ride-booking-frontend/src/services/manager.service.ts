import api from "./api";
import { API_ENDPOINTS } from "@/constants";
import type {
  AdminDashboardStats,
  ApiResponse,
  Booking,
  Coupon,
  PlatformSettings,
  Review,
  SupportTicket,
  User,
} from "@/types";

function unwrapData<T>(payload: ApiResponse<T> | T): T {
  if (payload && typeof payload === "object" && "data" in payload && "success" in payload) {
    return (payload as ApiResponse<T>).data as T;
  }
  return payload as T;
}

export const managerService = {
  getDashboardStats: () =>
    api.get<AdminDashboardStats>(API_ENDPOINTS.MODULES_H.ADMIN_DASHBOARD),

  getCustomers: async (params?: { search?: string; page?: number; limit?: number }) => {
    type CustomersPayload =
      | { items: User[]; total: number }
      | User[]
      | { results: User[]; count: number };
    const res = await api.get<ApiResponse<CustomersPayload> | CustomersPayload>(
      API_ENDPOINTS.MODULES_H.ADMIN_CUSTOMERS,
      { params }
    );
    const inner = unwrapData<CustomersPayload>(res.data);
    if (inner && typeof inner === "object" && "items" in inner) {
      return {
        ...res,
        data: { results: inner.items, count: inner.total },
      };
    }
    return { ...res, data: inner as User[] | { results: User[]; count: number } };
  },

  getAllBookings: (params?: { status?: string; search?: string; page?: number }) =>
    api.get<Booking[] | { results: Booking[]; count: number }>(
      API_ENDPOINTS.MODULES_H.ADMIN_BOOKINGS,
      { params }
    ),

  getCoupons: async () => {
    const res = await api.get<Coupon[] | { results: Coupon[]; count?: number }>(
      API_ENDPOINTS.MODULES_H.COUPONS
    );
    const items = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
    return { ...res, data: items };
  },
  createCoupon: (payload: Omit<Coupon, "id">) =>
    api.post<Coupon>(API_ENDPOINTS.MODULES_H.COUPONS, payload),
  deleteCoupon: (id: string) =>
    api.delete(API_ENDPOINTS.MODULES_H.COUPON_DETAIL(id)),

  getReviews: async () => {
    const res = await api.get<Review[] | { results: Review[]; count?: number }>(
      API_ENDPOINTS.MODULES_H.REVIEWS
    );
    const items = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
    return { ...res, data: items };
  },
  submitReview: (payload: { booking_id: string; rating: number; comment?: string }) =>
    api.post<Review>(API_ENDPOINTS.MODULES_H.REVIEWS, payload),

  getSupportTickets: async () => {
    const res = await api.get<SupportTicket[] | { results: SupportTicket[]; count?: number }>(
      API_ENDPOINTS.MODULES_H.SUPPORT
    );
    const items = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
    return { ...res, data: items };
  },
  createSupportTicket: (payload: { subject: string; description: string; priority?: string }) =>
    api.post<SupportTicket>(API_ENDPOINTS.MODULES_H.SUPPORT, payload),

  getSettings: () =>
    api.get<PlatformSettings>(API_ENDPOINTS.MODULES_H.ADMIN_SETTINGS),
  updateSettings: (payload: Partial<PlatformSettings>) =>
    api.put<PlatformSettings>(API_ENDPOINTS.MODULES_H.ADMIN_SETTINGS, payload),
};
