import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { realtimeSocket } from "@/services/websocket";
import { getPortalRoleFromPath, useAuthStore } from "@/store/authStore";

/**
 * Maintains the authenticated global WebSocket connection for the active portal session.
 * Call once in top-level role layouts (CustomerLayout, RiderLayout, AdminLayout).
 */
export function useRealtimeConnection() {
  const location = useLocation();
  const portalRole = getPortalRoleFromPath(location.pathname);
  const session = useAuthStore((s) => s.getSession(portalRole));
  const accessToken = session?.accessToken ?? null;
  const isAuthenticated = Boolean(session?.user && session?.accessToken);

  useEffect(() => {
    if (isAuthenticated && accessToken && !accessToken.startsWith("demo-access-")) {
      realtimeSocket.connect(accessToken);
      return () => {
        realtimeSocket.disconnect();
      };
    }
    realtimeSocket.disconnect();
    return undefined;
  }, [accessToken, isAuthenticated]);
}

/**
 * Subscribe to a specific real-time WebSocket event emitted by the backend.
 */
export function useWebSocketEvent<T = unknown>(
  event: string,
  handler: (data: T) => void,
  enabled = true
) {
  useEffect(() => {
    if (!enabled) return undefined;
    return realtimeSocket.on<T>(event, handler);
  }, [event, handler, enabled]);
}
