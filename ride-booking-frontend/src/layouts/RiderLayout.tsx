import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  Award,
  Bell,
  Car,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Navigation,
  Radio,
  ShieldAlert,
  User,
  Wallet,
  X,
} from "lucide-react";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { NotificationBell } from "@/components/common/NotificationBell";
import { SafetyComingSoonModal } from "@/components/common/SafetyComingSoonModal";
import { SignOutModal } from "@/components/common/SignOutModal";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useRealtimeConnection, useWebSocketEvent } from "@/hooks/useWebSocket";
import { useLanguageStore, WEB_NAV_COPY } from "@/store/languageStore";
import { toast } from "@/store/toastStore";
import { cn } from "@/utils/cn";

export function RiderLayout() {
  const { user } = useAuth();
  const language = useLanguageStore((s) => s.language);
  const tNav = WEB_NAV_COPY[language];
  const riderNav = [
    { to: "/rider/dashboard", label: tNav.home, icon: LayoutDashboard },
    { to: "/rider/requests", label: tNav.requests, icon: Radio },
    { to: "/rider/active-ride", label: tNav.active, icon: Navigation },
    { to: "/rider/earnings", label: tNav.earnings, icon: Wallet },
    { to: "/rider/rewards", label: tNav.rewards, icon: Award },
    { to: "/rider/history", label: tNav.history, icon: History },
    { to: "/rider/vehicles", label: tNav.vehicles, icon: Car },
    { to: "/rider/documents", label: tNav.docs, icon: FileText },
    { to: "/rider/notifications", label: tNav.alerts, icon: Bell },
    { to: "/rider/profile", label: tNav.profile, icon: User },
  ];
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  useRealtimeConnection();
  useWebSocketEvent<{ booking?: { id: number; pickup_address?: string; final_fare?: number } }>(
    "new_ride_request",
    (data) => {
      if (data?.booking?.id) {
        toast.info(
          "New Ride Request",
          `Ride #${data.booking.id}${data.booking.pickup_address ? ` · ${data.booking.pickup_address}` : ""}`
        );
      }
    }
  );
  useWebSocketEvent<{ booking?: { id: number } }>(
    "booking_cancelled",
    (data) => {
      if (data?.booking?.id) {
        toast.warning("Ride Cancelled", `Booking #${data.booking.id} was cancelled.`);
      }
    }
  );

  return (
    <div className="min-h-screen bg-[#09090b] pb-20 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-red-900/30 bg-gradient-to-r from-[#09090B] via-[#1A0709] to-[#09090B] text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/rider/dashboard" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950 shadow-sm shadow-red-600/30">
              <Car className="h-4 w-4" />
            </span>
            <div>
              <span className="text-base font-bold tracking-tight">Rydr</span>
              <span className="ml-2 rounded border border-yellow-400/30 bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-red-400">
                Driver
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {riderNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all",
                    isActive
                      ? "bg-[#FACC15] text-zinc-950 shadow-sm"
                      : "text-zinc-300 hover:bg-white/10 hover:text-white"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Button
              variant="outline"
              size="sm"
              className="rounded-full border-red-500/35 bg-red-500/10 text-red-300 hover:border-red-400 hover:bg-red-500/20 hover:text-red-200"
              onClick={() => setSafetyOpen(true)}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{tNav.safetySos}</span>
            </Button>
            <span className="hidden text-xs text-neutral-300 sm:inline">
              {user?.full_name || user?.email}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="text-neutral-200 hover:bg-white/10 hover:text-white"
              onClick={() => setSignOutOpen(true)}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
            <NotificationBell viewAllTo="/rider/notifications" />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>

      {moreOpen && (
        <div className="fixed inset-x-0 bottom-14 z-30 border-t border-white/10 bg-[#0f131d] p-3 shadow-2xl lg:hidden">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">More Driver Tools</span>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              className="rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {riderNav.slice(4).map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-xs font-medium",
                      isActive ? "bg-[#FACC15] text-zinc-950" : "bg-white/[0.04] text-zinc-300"
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile-first bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-white/10 bg-[#0f131d]/95 px-1 py-1.5 backdrop-blur-lg lg:hidden">
        {riderNav.slice(0, 4).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMoreOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium",
                  isActive ? "text-[#FACC15]" : "text-zinc-400"
                )
              }
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((prev) => !prev)}
          className={cn(
            "flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium",
            moreOpen ? "text-[#FACC15]" : "text-zinc-400"
          )}
        >
          <MoreHorizontal className="h-4 w-4" />
          More
        </button>
      </nav>
      <SignOutModal
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        redirectTo="/rider/login"
      />
      <SafetyComingSoonModal
        open={safetyOpen}
        onOpenChange={setSafetyOpen}
        defaultPerspective="rider"
      />
    </div>
  );
}
