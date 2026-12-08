import type { Booking } from "@/types";

export const AUTO_CANCEL_MINUTES = 30;
export const AUTO_CANCEL_TIMEOUT_MS = AUTO_CANCEL_MINUTES * 60 * 1000;

export const PRE_START_RIDE_STATUSES = [
  "pending",
  "searching",
  "accepted",
  "driver_assigned",
  "arrived",
];

export function isPreStartStatus(status?: string): boolean {
  return Boolean(status && PRE_START_RIDE_STATUSES.includes(status));
}

export function getAutoCancelRemainingMs(booking?: Booking | null): number | null {
  if (!booking || !isPreStartStatus(booking.status)) return null;
  const refTime = booking.updated_at || booking.created_at;
  if (!refTime) return null;
  const parsed = new Date(refTime).getTime();
  if (Number.isNaN(parsed)) return null;
  return Math.max(0, parsed + AUTO_CANCEL_TIMEOUT_MS - Date.now());
}

export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
