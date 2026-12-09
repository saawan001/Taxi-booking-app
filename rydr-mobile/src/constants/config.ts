export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || "https://taxi-booking-app-g3cb.onrender.com"
).replace(/\/+$/, "");

export function getWsBaseUrl(): string {
  if (API_BASE_URL.startsWith("https://")) {
    return `wss://${API_BASE_URL.slice("https://".length)}`;
  }
  if (API_BASE_URL.startsWith("http://")) {
    return `ws://${API_BASE_URL.slice("http://".length)}`;
  }
  return `ws://${API_BASE_URL}`;
}

export const ENDPOINTS = {
  AUTH: {
    LOGIN: "/api/auth/login/",
    REGISTER: "/api/auth/register/",
    REFRESH: "/api/auth/token/refresh/",
    ME: "/api/auth/me/",
    SEND_OTP: "/api/v1/customer/send-otp",
  },
  DRIVER_AUTH: {
    LOGIN: "/api/drivers/login/",
    REGISTER: "/api/drivers/register/",
    SEND_OTP: "/api/v1/rider/send-otp",
  },
  LOCATIONS: {
    AUTOCOMPLETE: "/api/locations/autocomplete/",
    REVERSE: "/api/locations/reverse-geocode/",
    ROUTE: "/api/routes/calculate/",
  },
  VEHICLES: {
    CATEGORIES: "/api/vehicles/categories/",
    LIST: "/api/vehicles/",
  },
  BOOKINGS: {
    ESTIMATE_ALL: "/api/bookings/estimate-all/",
    LIST: "/api/bookings/",
    DETAIL: (id: number | string) => `/api/bookings/${id}/`,
    CANCEL: (id: number | string) => `/api/bookings/${id}/cancel/`,
    ACCEPT: (id: number | string) => `/api/bookings/${id}/accept/`,
    REJECT: (id: number | string) => `/api/bookings/${id}/reject/`,
    STATUS: (id: number | string) => `/api/bookings/${id}/status/`,
    TRACK: (id: number | string) => `/api/bookings/${id}/track/`,
  },
  AI: {
    PLAN_RIDE: "/api/ai/plan-ride/",
  },
  DRIVERS: {
    PROFILE: "/api/drivers/profile/",
    AVAILABILITY: "/api/drivers/availability/",
    EARNINGS: "/api/drivers/earnings/",
    BOOKINGS: "/api/drivers/bookings/",
    LOCATION: "/api/drivers/location/",
  },
  PAYMENTS: {
    CREATE_ORDER: "/api/payments/create-order/",
    VERIFY: "/api/payments/verify/",
    HISTORY: "/api/payments/history/",
    WALLET_TOPUP: "/api/payments/wallet/topup/",
    RECEIPT: (id: number | string) => `/api/payments/${id}/receipt/`,
  },
  NOTIFICATIONS: {
    LIST: "/api/notifications/",
    READ: (id: number | string) => `/api/notifications/${id}/read/`,
    READ_ALL: "/api/notifications/read-all/",
  },
  USERS: {
    PROFILE: "/api/users/profile/",
    ADDRESSES: "/api/users/addresses/",
  },
  REVIEWS: "/api/reviews/",
} as const;
