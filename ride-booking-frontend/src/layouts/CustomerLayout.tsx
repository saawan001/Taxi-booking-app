import { Link, NavLink, Outlet } from "react-router-dom";
import {
  Bell,
  Car,
  CreditCard,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ShieldAlert,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { useState } from "react";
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

export function CustomerLayout() {
  const { user } = useAuth();
  const language = useLanguageStore((s) => s.language);
  const tNav = WEB_NAV_COPY[language];
  const navItems = [
    { to: "/customer/book-ride", label: tNav.bookRide, icon: MapPin },
    { to: "/customer/dashboard", label: tNav.dashboard, icon: LayoutDashboard },
    { to: "/customer/my-rides", label: tNav.myRides, icon: Car },
    { to: "/customer/payments", label: tNav.payments, icon: CreditCard },
    { to: "/customer/notifications", label: tNav.alerts, icon: Bell },
    { to: "/customer/family-safety", label: "Family & Safety", icon: ShieldCheck },
    { to: "/customer/support", label: tNav.support, icon: HelpCircle },
    { to: "/customer/profile", label: tNav.profile, icon: User },
  ];
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  useRealtimeConnection();
  useWebSocketEvent<{ booking?: { id: number; otp?: string } }>(
    "booking_accepted",
    (data) => {
      if (data?.booking?.id) {
        toast.success(
          "Driver Accepted!",
          `Booking #${data.booking.id} accepted.${data.booking.otp ? ` Ride OTP: ${data.booking.otp}` : ""}`
        );
      }
    }
  );
  useWebSocketEvent<{ booking?: { id: number; status: string } }>(
    "booking_status_updated",
    (data) => {
      if (data?.booking?.id) {
        toast.info(
          "Ride Status Updated",
          `Booking #${data.booking.id} is now ${data.booking.status.replace("_", " ")}.`
        );
      }
    }
  );

  return (
    <div className="min-h-screen bg-[#09090b]">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09090B]/95 text-white backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5 text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950 shadow-sm shadow-red-950/40">
                <Car className="h-4 w-4" />
              </span>
              <span className="text-lg font-bold tracking-tight">Rydr</span>
            </Link>

            <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 md:flex">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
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
          </div>

          <div className="flex items-center gap-2.5">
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
            <span className="hidden text-sm font-medium text-zinc-300 sm:inline">
              {user?.full_name || user?.email}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="hidden rounded-full border-white/15 bg-white/[0.05] text-zinc-200 hover:border-yellow-400/50 hover:bg-white/10 hover:text-white md:inline-flex"
              onClick={() => setSignOutOpen(true)}
            >
              <LogOut className="h-4 w-4" />
              {tNav.signOut}
            </Button>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-lg p-2 text-zinc-300 hover:bg-white/10 hover:text-white md:hidden"
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <NotificationBell viewAllTo="/customer/notifications" />
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-white/10 bg-[#09090B] px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium",
                        isActive
                          ? "bg-[#FACC15] text-zinc-950"
                          : "text-zinc-300 hover:bg-white/10 hover:text-white"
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
                onClick={() => setSignOutOpen(true)}
                className="mt-2 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-400 hover:bg-yellow-400/10"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        <Outlet />
      </main>

      <SignOutModal
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        redirectTo="/customer/login"
      />
      <SafetyComingSoonModal
        open={safetyOpen}
        onOpenChange={setSafetyOpen}
        defaultPerspective="customer"
      />
    </div>
  );
}
