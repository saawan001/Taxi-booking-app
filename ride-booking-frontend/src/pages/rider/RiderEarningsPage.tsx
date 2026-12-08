import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { driverService } from "@/services/driver.service";
import type { DriverEarnings } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDate } from "@/utils/formatters";

type EarningHistoryRow = NonNullable<DriverEarnings["history"]>[number];

export function RiderEarningsPage() {
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEarnings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await driverService.getEarnings();
      setEarnings(res.data);
    } catch (err) {
      setError(handleAppError(err, "RiderEarnings").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEarnings();
  }, [loadEarnings]);

  const columns: Column<EarningHistoryRow>[] = [
    {
      key: "booking",
      header: "Trip ID",
      render: (row) => <span className="font-mono text-xs">#{String(row.booking_id).slice(0, 8)}</span>,
    },
    {
      key: "route",
      header: "Route",
      render: (row) =>
        row.pickup_address && row.dropoff_address
          ? `${row.pickup_address} → ${row.dropoff_address}`
          : "Completed trip",
    },
    {
      key: "amount",
      header: "Payout",
      render: (row) => <span className="font-semibold">{formatCurrency(row.amount)}</span>,
    },
    {
      key: "date",
      header: "Date",
      render: (row) => <span className="text-xs text-zinc-400">{formatDate(row.date)}</span>,
    },
  ];

  if (loading) return <LoadingSpinner label="Loading earnings..." />;
  if (error) return <ErrorState message={error} onRetry={() => void loadEarnings()} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Earnings</h1>
        <p className="text-sm text-zinc-400">Track your daily, weekly, and total payouts.</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Today</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(earnings?.today)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Weekly</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(earnings?.weekly)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Monthly</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(earnings?.monthly)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Total Earned</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(earnings?.total)}</p>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={columns}
        data={earnings?.history ?? []}
        keyExtractor={(row) => String(row.id ?? row.booking_id)}
        emptyTitle="No earnings history yet"
        emptyDescription="Completed rides will show up in your payout ledger."
      />
    </div>
  );
}
