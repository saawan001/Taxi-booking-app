import * as Location from "expo-location";
import { ENDPOINTS } from "../constants/config";
import type {
  AiRidePlanResponse,
  AppNotification,
  Booking,
  DriverEarnings,
  EmergencyContact,
  FamilyMember,
  FareEstimate,
  PaymentTransaction,
  PlaceSuggestion,
  RouteInfo,
  SavedAddress,
  SharedFarePreviewResponse,
  TrackingSnapshot,
  User,
  UserRole,
} from "../types";
import { api } from "./api";

export const authApi = {
  login: (payload: {
    email?: string | null;
    phone?: string | null;
    password?: string | null;
    otp?: string | null;
    role: Extract<UserRole, "customer" | "rider">;
  }) => {
    const url = payload.role === "rider" ? ENDPOINTS.DRIVER_AUTH.LOGIN : ENDPOINTS.AUTH.LOGIN;
    return api.post<{
      success: boolean;
      message: string;
      data: { access_token: string; refresh_token?: string; user: Record<string, unknown> };
    }>(url, payload);
  },

  register: (payload: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    password: string;
    role: Extract<UserRole, "customer" | "rider">;
  }) => {
    const url = payload.role === "rider" ? ENDPOINTS.DRIVER_AUTH.REGISTER : ENDPOINTS.AUTH.REGISTER;
    return api.post<{
      success: boolean;
      message: string;
      data: { access_token?: string; refresh_token?: string; user: Record<string, unknown> };
    }>(url, {
      ...payload,
      role: payload.role === "rider" ? 2 : 1,
    });
  },

  sendOtp: (payload: {
    email?: string | null;
    phone?: string | null;
    role: Extract<UserRole, "customer" | "rider">;
  }) => {
    const url = payload.role === "rider" ? ENDPOINTS.DRIVER_AUTH.SEND_OTP : ENDPOINTS.AUTH.SEND_OTP;
    return api.post(url, {
      email: payload.email ?? null,
      phone: payload.phone ?? null,
      role: payload.role === "rider" ? 2 : 1,
    });
  },

  me: () => api.get<{ data: Record<string, unknown> }>(ENDPOINTS.AUTH.ME),

  googleLogin: (payload: {
    credential?: string;
    access_token?: string;
    code?: string;
    redirect_uri?: string;
    role: Extract<UserRole, "customer" | "rider">;
  }) =>
    api.post<Record<string, unknown>>("/api/auth/google/", {
      ...payload,
      role: payload.role === "rider" ? 2 : 1,
    }),
};

export const locationApi = {
  autocomplete: async (q: string): Promise<PlaceSuggestion[]> => {
    try {
      const res = await api.get<
        | Array<{ name?: string; formatted_address?: string; latitude: number; longitude: number }>
        | { results?: Array<{ name?: string; formatted_address?: string; latitude: number; longitude: number }> }
      >(ENDPOINTS.LOCATIONS.AUTOCOMPLETE, { params: { q, limit: 6 } });

      const rawList = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.results)
          ? res.data.results
          : [];

      if (rawList.length > 0) {
        return rawList.map((item) => ({
          label: item.name || item.formatted_address || q,
          address: item.formatted_address || item.name || q,
          latitude: Number(item.latitude),
          longitude: Number(item.longitude),
        }));
      }
    } catch {
      // Fallback to Nominatim if backend autocomplete fails or is waking up
    }

    try {
      const osmResp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=6&q=${encodeURIComponent(q)}`,
        { headers: { "User-Agent": "RydrMobile/1.0" } }
      );
      const osmList = (await osmResp.json()) as Array<{
        display_name?: string;
        name?: string;
        lat: string;
        lon: string;
      }>;
      if (Array.isArray(osmList)) {
        return osmList.map((item) => ({
          label: item.name || item.display_name?.split(",")[0] || q,
          address: item.display_name || item.name || q,
          latitude: Number(item.lat),
          longitude: Number(item.lon),
        }));
      }
    } catch {
      // ignore fallback error
    }
    return [];
  },

  reverse: async (latitude: number, longitude: number): Promise<PlaceSuggestion> => {
    try {
      const res = await api.get<{
        name?: string;
        formatted_address?: string;
        city?: string;
        state?: string;
      }>(ENDPOINTS.LOCATIONS.REVERSE, {
        params: { latitude, longitude },
      });
      const label =
        [res.data?.city, res.data?.state].filter(Boolean).join(", ") ||
        res.data?.name ||
        "Current Location";
      const addr = res.data?.formatted_address || label;
      return {
        label,
        address: addr,
        latitude,
        longitude,
      };
    } catch {
      // Fallback to native device reverse geocoder if backend is unreachable/waking up
      try {
        const nativePlaces = await Location.reverseGeocodeAsync({ latitude, longitude });
        const first = nativePlaces[0];
        if (first) {
          const parts = [first.name, first.street, first.district || first.subregion, first.city, first.region]
            .filter(Boolean);
          const addr = parts.join(", ") || "Current Location";
          const label = [first.city || first.subregion, first.region].filter(Boolean).join(", ") || "Current Location";
          return { label, address: addr, latitude, longitude };
        }
      } catch {
        // ignore native geocode failure
      }
      return {
        label: "Current Location",
        address: `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
        latitude,
        longitude,
      };
    }
  },

  calculateRoute: (payload: {
    pickup_latitude: number;
    pickup_longitude: number;
    dropoff_latitude: number;
    dropoff_longitude: number;
  }) => api.post<RouteInfo>(ENDPOINTS.LOCATIONS.ROUTE, payload),
};

export const bookingApi = {
  estimateAll: (payload: {
    pickup_latitude: number;
    pickup_longitude: number;
    dropoff_latitude: number;
    dropoff_longitude: number;
    coupon_code?: string | null;
  }) => api.post<{ estimates: FareEstimate[] }>(ENDPOINTS.BOOKINGS.ESTIMATE_ALL, payload),

  previewShared: (payload: {
    pickup_latitude: number;
    pickup_longitude: number;
    dropoff_latitude: number;
    dropoff_longitude: number;
    vehicle_category_id: number;
    coupon_code?: string | null;
    split_mode?: "equal" | "distance_proportional";
    seats_booked?: number;
  }) => api.post<SharedFarePreviewResponse>("/api/bookings/shared/preview/", payload),

  create: (payload: {
    pickup_address: string;
    pickup_latitude: number;
    pickup_longitude: number;
    dropoff_address: string;
    dropoff_latitude: number;
    dropoff_longitude: number;
    vehicle_category_id: number;
    coupon_code?: string | null;
    preferred_payment_method?: string;
    is_shared?: boolean;
    fare_split_mode?: "equal" | "distance_proportional";
    seats_booked?: number;
    family_member_id?: number | null;
    passenger_name?: string | null;
    passenger_phone?: string | null;
    women_driver_preferred?: boolean;
    senior_assistance_needed?: boolean;
    guardian_notes?: string | null;
    preferred_driver_id?: number | null;
  }) => api.post<Booking>(ENDPOINTS.BOOKINGS.LIST, payload),

  list: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<{ results: Booking[]; count: number }>(ENDPOINTS.BOOKINGS.LIST, { params }),

  getById: (id: number) => api.get<Booking>(ENDPOINTS.BOOKINGS.DETAIL(id)),

  cancel: (id: number, reason?: string) =>
    api.post<Booking>(ENDPOINTS.BOOKINGS.CANCEL(id), reason ? { reason } : {}),

  track: (id: number) => api.get<TrackingSnapshot>(ENDPOINTS.BOOKINGS.TRACK(id)),

  accept: (id: number) => api.post<Booking>(ENDPOINTS.BOOKINGS.ACCEPT(id)),

  reject: (id: number, reason?: string) =>
    api.post<Booking>(ENDPOINTS.BOOKINGS.REJECT(id), reason ? { reason } : {}),

  updateStatus: (id: number, status: string, otp?: string) =>
    api.patch<Booking>(ENDPOINTS.BOOKINGS.STATUS(id), { status, otp }),

  aiPlanRide: (payload: {
    prompt: string;
    pickup_latitude?: number;
    pickup_longitude?: number;
    pickup_address?: string;
  }) => api.post<AiRidePlanResponse>(ENDPOINTS.AI.PLAN_RIDE, payload),
};

export const driverApi = {
  getProfile: () => api.get<User>(ENDPOINTS.DRIVERS.PROFILE),
  setAvailability: (is_online: boolean) =>
    api.put<{ is_online: boolean }>(ENDPOINTS.DRIVERS.AVAILABILITY, { is_online }),
  getEarnings: () => api.get<DriverEarnings>(ENDPOINTS.DRIVERS.EARNINGS),
  getBookings: (params?: { status?: string }) =>
    api.get<{ results: Booking[]; count: number }>(ENDPOINTS.DRIVERS.BOOKINGS, { params }),
  updateLocation: (latitude: number, longitude: number) =>
    api.post(ENDPOINTS.DRIVERS.LOCATION, { latitude, longitude }),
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
      }>;
    }>("/api/drivers/nearby/", { params: { latitude, longitude, radius_km, limit: 15 } });
    return res.data?.drivers ?? [];
  },
};

export const paymentApi = {
  createOrder: (payload: { booking_id: number; amount?: number; method: string }) =>
    api.post<{ order_id: string; amount: number; currency: string }>(
      ENDPOINTS.PAYMENTS.CREATE_ORDER,
      payload
    ),
  verify: (payload: { booking_id: number; order_id: string }) =>
    api.post<PaymentTransaction>(ENDPOINTS.PAYMENTS.VERIFY, payload),
  history: () => api.get<{ results: PaymentTransaction[]; count: number }>(ENDPOINTS.PAYMENTS.HISTORY),
  topupWallet: (amount: number) =>
    api.post<{ wallet_balance: number; added_amount: number }>(ENDPOINTS.PAYMENTS.WALLET_TOPUP, {
      amount,
    }),
  confirmCash: (payload: { booking_id: number; amount_received?: number; notes?: string }) =>
    api.post<{
      booking_id: number;
      transaction_id: number;
      order_id: string;
      amount: number;
      platform_commission: number;
      driver_earning: number;
      status: string;
    }>("/api/payments/confirm-cash/", payload),
  getDriverSummary: () =>
    api.get<{
      completed_rides: number;
      daily_earnings: number;
      weekly_earnings: number;
      monthly_earnings: number;
      total_cash_collected: number;
      total_online_earnings: number;
      total_commission_payable: number;
      outstanding_commission: number;
      wallet_balance: number;
      commission_rate: number;
      fuel_expenses: number;
      maintenance_expenses: number;
      other_expenses: number;
      total_expenses: number;
      net_profit: number;
      pending_cash_rides: Array<{
        booking_id: number;
        pickup_address: string;
        dropoff_address: string;
        final_fare: number;
        status: string;
        payment_status: string;
      }>;
      expenses: Array<{
        id: number;
        category: "fuel" | "maintenance" | "other";
        amount: number;
        notes?: string;
        expense_date: string;
      }>;
      settlements: Array<{
        id: number;
        driver_id: number;
        amount: number;
        method: string;
        reference_id?: string;
        status: string;
        created_at: string;
      }>;
    }>("/api/payments/driver/summary/"),
  addExpense: (payload: { category: "fuel" | "maintenance" | "other"; amount: number; notes?: string }) =>
    api.post("/api/payments/driver/expenses/", payload),
  deleteExpense: (id: number) => api.delete(`/api/payments/driver/expenses/${id}/`),
  settleCommission: (payload: { amount: number; method: string; notes?: string }) =>
    api.post("/api/payments/driver/settle/", payload),
};

export const userApi = {
  getAddresses: () => api.get<SavedAddress[]>(ENDPOINTS.USERS.ADDRESSES),
  addAddress: (payload: { label: string; address: string; latitude: number; longitude: number }) =>
    api.post<SavedAddress>(ENDPOINTS.USERS.ADDRESSES, payload),
  deleteAddress: (id: number) => api.delete(`${ENDPOINTS.USERS.ADDRESSES}${id}/`),
  getNotifications: () =>
    api.get<{ results: AppNotification[]; count: number }>(ENDPOINTS.NOTIFICATIONS.LIST),
  markNotificationRead: (id: string) => api.patch(ENDPOINTS.NOTIFICATIONS.READ(id)),
  markAllNotificationsRead: () => api.patch(ENDPOINTS.NOTIFICATIONS.READ_ALL),
  submitReview: (payload: { booking_id: number; rating: number; comment?: string }) =>
    api.post(ENDPOINTS.REVIEWS, payload),
};

export const familyApi = {
  getMembers: () => api.get<FamilyMember[]>("/api/family/members/"),
  createMember: (payload: {
    full_name: string;
    phone: string;
    relationship_type: "parent" | "child" | "spouse" | "other";
    profile_type: "senior_citizen" | "child" | "women_safety" | "standard";
    age?: number | null;
    require_otp?: boolean;
    auto_share_trip?: boolean;
    women_driver_preferred?: boolean;
    assistance_needed?: boolean;
    max_fare_limit?: number | null;
    notes?: string | null;
  }) => api.post<FamilyMember>("/api/family/members/", payload),
  deleteMember: (id: number) => api.delete(`/api/family/members/${id}/`),
  getEmergencyContacts: () => api.get<EmergencyContact[]>("/api/family/emergency-contacts/"),
  createEmergencyContact: (payload: {
    name: string;
    phone: string;
    relationship: string;
    is_primary: boolean;
  }) => api.post<EmergencyContact>("/api/family/emergency-contacts/", payload),
  deleteEmergencyContact: (id: number) => api.delete(`/api/family/emergency-contacts/${id}/`),
  getFamilyRides: () => api.get<{ results: Booking[] }>("/api/family/rides/"),
  triggerSos: (payload: {
    booking_id?: number;
    latitude?: number;
    longitude?: number;
    message?: string;
  }) =>
    api.post<{
      alert_id: number;
      status: string;
      contacts_notified: number;
      emergency_contacts: Array<{ id: number; name: string; phone: string; relationship: string }>;
    }>("/api/family/sos/", payload),
};
