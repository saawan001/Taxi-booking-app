import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { Pagination } from "@/components/common/Pagination";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { useDebounce } from "@/hooks/useDebounce";
import { managerService } from "@/services/manager.service";
import type { Booking } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDate } from "@/utils/formatters";

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const debouncedSearch = useDebounce(search, 300);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await managerService.getAllBookings({
        search: debouncedSearch || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        page,
      });
      if (Array.isArray(res.data)) {
        setBookings(res.data);
        setTotalCount(res.data.length);
      } else {
        setBookings(res.data?.results ?? []);
        setTotalCount(res.data?.count ?? 0);
      }
    } catch (err) {
      setError(handleAppError(err, "ManagerBookings").message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const columns: Column<Booking>[] = [
    {
      key: "id",
      header: "Booking ID",
      render: (r) => <span className="font-mono text-xs">#{String(r.id).slice(0, 8)}</span>,
    },
    {
      key: "route",
      header: "Route",
      render: (r) => (
        <span className="text-sm font-medium">
          {r.pickup_address} &rarr; {r.dropoff_address}
        </span>
      ),
    },
    {
      key: "fare",
      header: "Fare",
      render: (r) => (
        <span className="font-semibold">{formatCurrency(r.final_fare ?? r.estimated_fare)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "created",
      header: "Created",
      render: (r) => <span className="text-xs text-zinc-400">{formatDate(r.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bookings</h1>
        <p className="text-sm text-zinc-400">Monitor active, completed, and cancelled rides.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search address or booking ID..."
          className="sm:w-72"
        />
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-11 rounded-lg border border-white/15 bg-[#12141a] px-3 text-sm text-white outline-none focus:border-[#FACC15]"
        >
          <option value="all">All statuses</option>
          <option value="in_progress">On Trip</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void loadBookings()} />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={bookings}
            keyExtractor={(r) => r.id}
            loading={loading}
            emptyTitle="No bookings found"
            emptyDescription="No bookings match your current filter."
          />
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(totalCount / 10))}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
