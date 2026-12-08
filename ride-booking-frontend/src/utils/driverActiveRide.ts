import type { Booking } from "@/types";

const ACTIVE_RIDE_KEY = "rydr_driver_active_ride";

export const DRIVER_ACTIVE_STATUSES = [
  "accepted",
  "driver_assigned",
  "arrived",
  "in_progress",
];

export function isDriverActiveStatus(status?: string): boolean {
  return Boolean(status && DRIVER_ACTIVE_STATUSES.includes(status));
}

export function getStoredActiveRide(): Booking | null {
  try {
    const raw = localStorage.getItem(ACTIVE_RIDE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Booking;
    if (!parsed || !isDriverActiveStatus(parsed.status)) {
      localStorage.removeItem(ACTIVE_RIDE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setStoredActiveRide(ride: Booking | null): void {
  try {
    if (!ride || !isDriverActiveStatus(ride.status)) {
      localStorage.removeItem(ACTIVE_RIDE_KEY);
    } else {
      localStorage.setItem(ACTIVE_RIDE_KEY, JSON.stringify(ride));
    }
  } catch {
    // ignore storage errors
  }
}
