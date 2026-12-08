import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Card, CardContent } from "@/components/ui/card";
import { useBookings } from "@/hooks/useBookings";
import { formatCurrency, formatDate } from "@/utils/formatters";

export function MyRidesPage() {
  const navigate = useNavigate();
  const { bookings, loading, error, refetch } = useBookings();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    return bookings.filter((b) => {
      const matchesStatus = statusFilter === "all" || b.status === statusFilter;
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        b.pickup_address.toLowerCase().includes(q) ||
        b.dropoff_address.toLowerCase().includes(q) ||
        String(b.id).toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [bookings, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">My Rides</h1>
        <p className="text-sm text-zinc-400">View your active, upcoming, and past trips.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search pickup, destination, or booking ID..."
          className="sm:w-80"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-11 rounded-lg border border-white/15 bg-[#12141a] px-3 text-sm text-white outline-none focus:border-[#FACC15]"
        >
          <option value="all">All statuses</option>
          <option value="in_progress">On Trip</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Fetching your ride history..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          showIllustration
          title="No matching rides"
          description="You don't have any rides matching your current filter."
          actionLabel="Book a ride"
          onAction={() => navigate("/customer/book-ride")}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((ride) => (
            <Card
              key={ride.id}
              className="cursor-pointer transition-shadow hover:shadow-md"
              onClick={() => navigate(`/customer/ride/${ride.id}`)}
            >
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ride.status} />
                    <span className="text-xs text-neutral-400">{formatDate(ride.created_at)}</span>
                  </div>
                  <p className="text-base font-semibold text-white">
                    {ride.pickup_address} &rarr; {ride.dropoff_address}
                  </p>
                  {ride.driver && (
                    <p className="text-xs text-zinc-400">Driver: {ride.driver.full_name}</p>
                  )}
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-lg font-bold text-white">
                    {formatCurrency(ride.final_fare ?? ride.estimated_fare)}
                  </p>
                  <p className="text-xs text-zinc-400">
                    {ride.vehicle_category_name || "Standard Ride"}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
