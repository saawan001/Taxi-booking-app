import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { driverService } from "@/services/driver.service";
import type { Booking } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDate } from "@/utils/formatters";

export function RiderHistoryPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await driverService.getBookings();
      const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
      setBookings(list);
    } catch (err) {
      setError(handleAppError(err, "RiderHistory").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const columns: Column<Booking>[] = [
    {
      key: "id",
      header: "Trip ID",
      render: (row) => <span className="font-mono text-xs">#{String(row.id).slice(0, 8)}</span>,
    },
    {
      key: "route",
      header: "Route",
      render: (row) => (
        <span className="text-sm font-medium">
          {row.pickup_address} &rarr; {row.dropoff_address}
        </span>
      ),
    },
    {
      key: "fare",
      header: "Fare",
      render: (row) => (
        <span className="font-semibold">
          {formatCurrency(row.final_fare ?? row.estimated_fare)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "date",
      header: "Date",
      render: (row) => <span className="text-xs text-zinc-400">{formatDate(row.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Ride History</h1>
        <p className="text-sm text-zinc-400">All past trips you have accepted or completed.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void loadHistory()} />
      ) : (
        <DataTable
          columns={columns}
          data={bookings}
          keyExtractor={(row) => row.id}
          loading={loading}
          emptyTitle="No ride history"
          emptyDescription="Your completed and cancelled trips will appear here."
        />
      )}
    </div>
  );
}
