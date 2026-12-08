import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { managerService } from "@/services/manager.service";
import type { Review } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatDate } from "@/utils/formatters";

export function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await managerService.getReviews();
      setReviews(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(handleAppError(err, "ManagerReviews").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const columns: Column<Review>[] = [
    {
      key: "booking",
      header: "Booking",
      render: (r) => <span className="font-mono text-xs">#{String(r.booking_id).slice(0, 8)}</span>,
    },
    {
      key: "rating",
      header: "Rating",
      render: (r) => (
        <span className="inline-flex items-center gap-1 font-semibold">
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          {r.rating}
        </span>
      ),
    },
    {
      key: "comment",
      header: "Feedback",
      render: (r) => r.comment || "—",
    },
    {
      key: "date",
      header: "Date",
      render: (r) => <span className="text-xs text-zinc-400">{formatDate(r.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reviews &amp; Ratings</h1>
        <p className="text-sm text-zinc-400">Monitor passenger trip feedback and driver ratings.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void loadReviews()} />
      ) : (
        <DataTable
          columns={columns}
          data={reviews}
          keyExtractor={(r) => r.id}
          loading={loading}
          emptyTitle="No reviews yet"
          emptyDescription="Trip ratings submitted by passengers will appear here."
        />
      )}
    </div>
  );
}
