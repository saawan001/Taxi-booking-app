import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useWebSocketEvent } from "@/hooks/useWebSocket";
import { notificationService } from "@/services/notification.service";
import type { AppNotification, UserRole } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/formatters";

interface NotificationBellProps {
  viewAllTo?: string;
}

function resolveNotificationTarget(n: AppNotification, role?: UserRole): string | null {
  const nType = (n.notification_type || n.type || "").toLowerCase();
  const ref = n.reference_id ? String(n.reference_id) : "";

  if (role === "admin") {
    if (nType === "driver_registered" || nType === "verification") {
      return ref ? `/admin/drivers/${ref}` : "/admin/drivers";
    }
    if (nType === "booking" || nType === "ride_request") return "/admin/bookings";
    if (nType === "payment") return "/admin/payments";
    if (nType === "support") return "/admin/support";
    return "/admin/dashboard";
  }

  if (role === "rider") {
    if (nType === "ride_request") return "/rider/requests";
    if (nType === "booking") return "/rider/active-ride";
    if (nType === "payment") return "/rider/earnings";
    if (nType === "verification") return "/rider/documents";
    return "/rider/notifications";
  }

  // customer default
  if (nType === "booking") {
    return ref ? `/customer/ride/${ref}` : "/customer/my-rides";
  }
  if (nType === "payment") return "/customer/payments";
  if (nType === "support") return "/customer/support";
  return "/customer/notifications";
}

function playBellChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(880, now, 0.25);
    playTone(1174.66, now + 0.12, 0.35);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Browser autoplay policy may block audio before user gesture
  }
}

export function NotificationBell({ viewAllTo }: NotificationBellProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [ringing, setRinging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const triggerBell = useCallback((withSound = true) => {
    setRinging(false);
    requestAnimationFrame(() => setRinging(true));
    if (withSound) {
      playBellChime();
    }
    window.setTimeout(() => setRinging(false), 1000);
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await notificationService.getAll();
      const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
      setItems(list);
    } catch {
      // silent initial load
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  // Pure WebSocket push: prepend incoming notification & ring bell without polling the API
  const handlePushNotification = useCallback(
    (payload: Partial<AppNotification>) => {
      if (!payload?.title) return;
      const incoming: AppNotification = {
        id: String(payload.id ?? `ws-${Date.now()}`),
        title: payload.title,
        message: payload.message ?? "",
        notification_type: payload.notification_type ?? payload.type,
        reference_id: payload.reference_id ?? null,
        is_read: false,
        created_at: payload.created_at ?? new Date().toISOString(),
      };
      setItems((prev) => {
        if (prev.some((n) => String(n.id) === incoming.id)) return prev;
        return [incoming, ...prev];
      });
      triggerBell(true);
    },
    [triggerBell]
  );

  useWebSocketEvent<Partial<AppNotification>>("notification", handlePushNotification);
  useWebSocketEvent<Partial<AppNotification>>("admin_notification", handlePushNotification);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const unreadItems = items.filter((n) => !n.is_read);
  const unreadCount = unreadItems.length;

  const handleMarkRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (String(n.id) === String(id) ? { ...n, is_read: true } : n)));
    try {
      await notificationService.markAsRead(id);
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    const ids = unreadItems.map((n) => String(n.id));
    if (ids.length === 0) return;
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    try {
      await notificationService.markAllAsRead(ids);
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = async (n: AppNotification) => {
    if (!n.is_read) {
      await handleMarkRead(String(n.id));
    }
    const target = resolveNotificationTarget(n, user?.role);
    setOpen(false);
    if (target) {
      navigate(target);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications (${unreadCount} unread)`}
        className={cn(
          "relative flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-zinc-200 transition-colors hover:border-[#FACC15]/40 hover:bg-white/[0.08] hover:text-white",
          unreadCount > 0 && "border-[#FACC15]/30 text-[#FACC15]"
        )}
      >
        <Bell className={cn("h-4 w-4", ringing && "animate-bell-ring")} />
        {unreadCount > 0 && (
          <>
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-sm">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
            <span className="pointer-events-none absolute -right-0.5 -top-0.5 h-4 w-4 animate-ping rounded-full bg-red-500/60" />
          </>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-2xl border border-white/10 bg-[#0f131d] shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-400">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FACC15] hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-white/10 overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-zinc-400">
                No notifications yet.
              </div>
            ) : (
              items.slice(0, 8).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void handleNotificationClick(n)}
                  className={cn(
                    "flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]",
                    !n.is_read && "bg-[#FACC15]/[0.05]"
                  )}
                >
                  <span
                    className={cn(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      n.is_read ? "bg-zinc-600" : "bg-[#FACC15]"
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">{n.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-400">{n.message}</p>
                    <p className="mt-1 text-[10px] text-zinc-500">{formatDate(n.created_at)}</p>
                  </div>
                </button>
              ))
            )}
          </div>

          {viewAllTo && (
            <div className="border-t border-white/10 bg-white/[0.02] px-4 py-2.5 text-center">
              <Link
                to={viewAllTo}
                onClick={() => setOpen(false)}
                className="text-xs font-semibold text-[#FACC15] hover:underline"
              >
                View all notifications
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
