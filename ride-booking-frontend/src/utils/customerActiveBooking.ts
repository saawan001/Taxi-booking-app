import type { Booking } from "@/types";

const CUSTOMER_ACTIVE_BOOKING_KEY = "rydr_customer_active_booking";

export const CUSTOMER_ACTIVE_STATUSES = [
  "pending",
  "searching",
  "accepted",
  "driver_assigned",
  "arrived",
  "in_progress",
];

export function isCustomerActiveBookingStatus(status?: string): boolean {
  return Boolean(status && CUSTOMER_ACTIVE_STATUSES.includes(status));
}

export function getStoredCustomerActiveBooking(): Booking | null {
  try {
    const raw = localStorage.getItem(CUSTOMER_ACTIVE_BOOKING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Booking;
    if (!parsed || !isCustomerActiveBookingStatus(parsed.status)) {
      localStorage.removeItem(CUSTOMER_ACTIVE_BOOKING_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredCustomerActiveBooking(booking: Booking | null): void {
  try {
    if (!booking || !isCustomerActiveBookingStatus(booking.status)) {
      localStorage.removeItem(CUSTOMER_ACTIVE_BOOKING_KEY);
    } else {
      localStorage.setItem(CUSTOMER_ACTIVE_BOOKING_KEY, JSON.stringify(booking));
    }
  } catch {
    // ignore storage errors
  }
}
