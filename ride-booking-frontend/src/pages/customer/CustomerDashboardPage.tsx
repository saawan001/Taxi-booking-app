import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Bell, Car, CreditCard, MapPin, Plus } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useBookings } from "@/hooks/useBookings";
import { useNotifications } from "@/hooks/useNotifications";
import { useProfile } from "@/hooks/useProfile";
import { useAuthStore } from "@/store/authStore";
import { formatCurrency, formatDate } from "@/utils/formatters";

export function CustomerDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { bookings, loading, error, refetch } = useBookings();
  const { addresses } = useProfile();
  const { unreadCount } = useNotifications();

  const activeRide = bookings.find((b) =>
    ["pending", "searching", "accepted", "driver_assigned", "arrived", "in_progress"].includes(
      b.status
    )
  );
  const recentRides = bookings.slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Welcome back, {user?.full_name || "Rider"}
          </h1>
          <p className="text-sm text-zinc-400">
            Manage your upcoming trips, saved places, and ride history.
          </p>
        </div>
        <Button size="lg" onClick={() => navigate("/customer/book-ride")}>
          <Plus className="h-4 w-4" />
          Book a new ride
        </Button>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-zinc-400">Total Trips</p>
              <p className="mt-1 text-2xl font-bold">{bookings.length}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06]">
              <Car className="h-5 w-5 text-zinc-100" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-zinc-400">Saved Places</p>
              <p className="mt-1 text-2xl font-bold">{addresses.length}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06]">
              <MapPin className="h-5 w-5 text-zinc-100" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-medium text-zinc-400">Unread Alerts</p>
              <p className="mt-1 text-2xl font-bold">{unreadCount}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06]">
              <Bell className="h-5 w-5 text-zinc-100" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Ride */}
      {activeRide && (
        <Card className="border-neutral-950 bg-[#161922] text-white">
          <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
                  Active Ride
                </span>
                <StatusBadge status={activeRide.status} />
              </div>
              <p className="text-base font-semibold">
                {activeRide.pickup_address} &rarr; {activeRide.dropoff_address}
              </p>
              <p className="text-xs text-neutral-400">
                Estimated fare: {formatCurrency(activeRide.estimated_fare)}
              </p>
            </div>
            <Button variant="secondary" asChild>
              <Link to={`/customer/ride/${activeRide.id}`}>
                Track live
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Recent Rides */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Rides</CardTitle>
          <Link
            to="/customer/my-rides"
            className="text-sm font-medium text-zinc-400 hover:text-[#FACC15]"
          >
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {loading ? (
            <LoadingSpinner label="Loading your rides..." />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void refetch()} />
          ) : recentRides.length === 0 ? (
            <EmptyState
              showIllustration
              title="No rides yet"
              description="Book your first ride in seconds and track your trip in real time."
              actionLabel="Book a ride"
              onAction={() => navigate("/customer/book-ride")}
            />
          ) : (
            <div className="divide-y divide-white/10">
              {recentRides.map((ride) => (
                <Link
                  key={ride.id}
                  to={`/customer/ride/${ride.id}`}
                  className="flex flex-col justify-between gap-3 py-4 transition-colors hover:bg-white/[0.05] sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">
                      {ride.pickup_address} &rarr; {ride.dropoff_address}
                    </p>
                    <p className="text-xs text-zinc-400">{formatDate(ride.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={ride.status} />
                    <span className="text-sm font-semibold text-white">
                      {formatCurrency(ride.final_fare ?? ride.estimated_fare)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Links */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div className="flex items-center gap-3">
              <CreditCard className="h-5 w-5 text-zinc-300" />
              <div>
                <p className="text-sm font-semibold">Payment History</p>
                <p className="text-xs text-zinc-400">View receipts &amp; refunds</p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/customer/payments">Open</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-zinc-300" />
              <div>
                <p className="text-sm font-semibold">Saved Addresses</p>
                <p className="text-xs text-zinc-400">Manage Home &amp; Work shortcuts</p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/customer/profile">Manage</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
