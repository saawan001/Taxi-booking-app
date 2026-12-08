import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  BarChart3,
  CalendarClock,
  Car,
  CreditCard,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Star,
  Tag,
  Users,
  X,
} from "lucide-react";
import { NotificationBell } from "@/components/common/NotificationBell";
import { SignOutModal } from "@/components/common/SignOutModal";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useRealtimeConnection, useWebSocketEvent } from "@/hooks/useWebSocket";
import { toast } from "@/store/toastStore";
import { cn } from "@/utils/cn";

const ADMIN_NAV = [
  { to: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/admin/bookings", label: "Bookings", icon: CalendarClock },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/drivers", label: "Drivers", icon: ShieldCheck },
  { to: "/admin/vehicles", label: "Vehicles", icon: Car },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/reports", label: "Reports", icon: BarChart3 },
  { to: "/admin/coupons", label: "Coupons", icon: Tag },
  { to: "/admin/reviews", label: "Reviews", icon: Star },
  { to: "/admin/support", label: "Support", icon: HelpCircle },
  { to: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminLayout() {
  const { user } = useAuth();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useRealtimeConnection();
  useWebSocketEvent<{ booking?: { id: number; status: string } }>(
    "booking_updated",
    (data) => {
      if (data?.booking?.id) {
        toast.info("Live booking update", `Ride #${data.booking.id} is now ${data.booking.status.replace("_", " ")}.`);
      }
    }
  );
  useWebSocketEvent<{ title?: string; message?: string }>(
    "admin_notification",
    (data) => {
      if (data?.title) {
        toast.info(data.title, data.message);
      }
    }
  );

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-[#0c0e14] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950">
            <Car className="h-4 w-4" />
          </span>
          <div className="leading-none">
            <span className="text-sm font-bold uppercase tracking-[0.22em] text-white">Rydr</span>
            <span className="ml-2 rounded bg-[#FACC15]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-widest text-[#FACC15]">
              Ops
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] transition-all",
                    isActive
                      ? "bg-[#FACC15] text-zinc-950 shadow-sm"
                      : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                  )
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 px-2">
            <p className="truncate text-sm font-semibold text-white">
              {user?.full_name || "Operations Admin"}
            </p>
            <p className="truncate text-xs text-zinc-400">{user?.email}</p>
          </div>
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => setSignOutOpen(true)}
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-x-hidden">
        <header className="flex h-16 items-center justify-between border-b border-white/10 bg-[#0c0e14] px-4 sm:px-6 lg:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.08]"
              aria-label="Toggle admin navigation"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Link to="/admin/dashboard" className="flex items-center gap-2 font-bold text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#FACC15] text-zinc-950">
                <Car className="h-4 w-4" />
              </span>
              Rydr Ops
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setSignOutOpen(true)}>
              Sign out
            </Button>
            <NotificationBell viewAllTo="/admin/notifications" />
          </div>
        </header>

        <div className="hidden h-16 items-center justify-end gap-3 border-b border-white/10 bg-[#0c0e14]/95 px-8 backdrop-blur-md lg:flex">
          <span className="text-xs text-zinc-400">{user?.full_name || "Operations Admin"}</span>
          <NotificationBell viewAllTo="/admin/notifications" />
        </div>

        {mobileOpen && (
          <nav className="grid grid-cols-2 gap-1.5 border-b border-white/10 bg-[#0c0e14] p-3 sm:grid-cols-3 lg:hidden">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all",
                      isActive
                        ? "bg-[#FACC15] text-zinc-950"
                        : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                    )
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
      <SignOutModal
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        redirectTo="/admin/login"
      />
    </div>
  );
}
