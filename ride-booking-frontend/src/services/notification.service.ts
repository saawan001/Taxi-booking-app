import api from "./api";
import { API_ENDPOINTS } from "@/constants";
import type { AppNotification } from "@/types";

const DUMMY_NOTIFICATIONS: AppNotification[] = [
  {
    id: "dummy-notif-1",
    title: "Welcome to Rydr",
    message: "Your account is ready. Book a ride or go online anytime.",
    is_read: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "dummy-notif-2",
    title: "Driver-Choice Dispatch Active",
    message: "Drivers can now review and accept or decline ride requests directly.",
    is_read: false,
    created_at: new Date(Date.now() - 3600_000).toISOString(),
  },
];

function isEndpointUnavailable(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status;
  return status === 404 || status === 405 || status === 501 || !status;
}

export const notificationService = {
  getAll: async () => {
    try {
      return await api.get<AppNotification[] | { results: AppNotification[] }>(
        API_ENDPOINTS.MODULES_H.NOTIFICATIONS
      );
    } catch (err) {
      if (isEndpointUnavailable(err)) {
        return { data: DUMMY_NOTIFICATIONS };
      }
      throw err;
    }
  },

  markAsRead: async (id: string) => {
    try {
      return await api.patch(API_ENDPOINTS.MODULES_H.NOTIFICATION_READ(id));
    } catch (err) {
      if (isEndpointUnavailable(err)) {
        return { data: { id, is_read: true } };
      }
      throw err;
    }
  },

  markAllAsRead: async (unreadIds: string[]) => {
    try {
      return await api.patch(API_ENDPOINTS.MODULES_H.NOTIFICATIONS_READ_ALL);
    } catch (err) {
      if (!isEndpointUnavailable(err)) {
        throw err;
      }
      if (unreadIds.length > 0) {
        await Promise.allSettled(
          unreadIds.map((id) =>
            api.patch(API_ENDPOINTS.MODULES_H.NOTIFICATION_READ(id))
          )
        );
      }
      return { data: { updated: unreadIds.length } };
    }
  },
};
