import { useCallback, useEffect, useState } from "react";
import { Banknote, CheckCircle2, CreditCard, RefreshCw, Wallet } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { driverService } from "@/services/driver.service";
import { paymentService } from "@/services/payment.service";
import { toast } from "@/store/toastStore";
import type { DriverEarnings } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDate } from "@/utils/formatters";

type DriverFinanceSummary = Awaited<ReturnType<typeof paymentService.getDriverSummary>>["data"];
type EarningHistoryRow = NonNullable<DriverEarnings["history"]>[number];

export function RiderEarningsPage() {
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null);
  const [summary, setSummary] = useState<DriverFinanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [settleAmount, setSettleAmount] = useState("");
  const [settleMethod, setSettleMethod] = useState<"wallet" | "online">("wallet");
  const [settling, setSettling] = useState(false);

  const loadEarnings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [eRes, sRes] = await Promise.all([
        driverService.getEarnings(),
        paymentService.getDriverSummary(),
      ]);
      setEarnings(eRes.data);
      setSummary(sRes.data);
      if (sRes.data.outstanding_commission > 0) {
        setSettleAmount(String(sRes.data.outstanding_commission.toFixed(2)));
      } else {
        setSettleAmount("");
      }
    } catch (err) {
      setError(handleAppError(err, "RiderEarnings").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEarnings();
  }, [loadEarnings]);

  const handleConfirmCash = async (bookingId: number, fare: number) => {
    setConfirmingId(bookingId);
    try {
      const res = await paymentService.confirmCash({
        booking_id: bookingId,
        amount_received: fare,
      });
      toast.success(
        "Cash Payment Confirmed",
        `₹${res.data.amount.toFixed(0)} received · Commission ₹${res.data.platform_commission.toFixed(2)} added to due balance.`
      );
      void loadEarnings();
    } catch (err) {
      toast.error("Confirmation failed", handleAppError(err, "RiderEarnings.confirmCash").message);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleSettle = async () => {
    const amt = Number(settleAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.warning("Invalid amount", "Enter a positive settlement amount.");
      return;
    }
    setSettling(true);
    try {
      await paymentService.settleDriverCommission({
        amount: amt,
        method: settleMethod,
        notes: `Driver self-settlement via ${settleMethod}`,
      });
      toast.success("Commission settled", `₹${amt.toFixed(2)} settled via ${settleMethod}.`);
      void loadEarnings();
    } catch (err) {
      toast.error("Settlement failed", handleAppError(err, "RiderEarnings.settle").message);
    } finally {
      setSettling(false);
    }
  };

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
      header: "Fare",
      render: (row) => <span className="font-semibold">{formatCurrency(row.amount)}</span>,
    },
    {
      key: "date",
      header: "Date",
      render: (row) => <span className="text-xs text-zinc-400">{formatDate(row.date)}</span>,
    },
  ];

  if (loading) return <LoadingSpinner label="Loading earnings & commission ledger..." />;
  if (error) return <ErrorState message={error} onRetry={() => void loadEarnings()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Earnings &amp; Commission Ledger</h1>
          <p className="text-sm text-zinc-400">
            Track cash collected, online earnings, platform commission ({summary?.commission_rate ?? 15}%), and settlements.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadEarnings()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Completed Rides</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{summary?.completed_rides ?? earnings?.completed_rides ?? 0}</p>
            <p className="mt-1 text-xs text-zinc-400">Today: {formatCurrency(earnings?.today)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <Banknote className="h-3.5 w-3.5 text-emerald-400" />
              Total Cash Collected
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-400">
              {formatCurrency(summary?.total_cash_collected ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <CreditCard className="h-3.5 w-3.5 text-[#FACC15]" />
              Online / Wallet Earnings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-[#FACC15]">
              {formatCurrency(summary?.total_online_earnings ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-zinc-400">Total Platform Commission</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(summary?.total_commission_payable ?? 0)}</p>
          </CardContent>
        </Card>

        <Card className="border-amber-500/30 bg-amber-500/[0.05]">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-amber-300">Outstanding Commission Due</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-400">
              {formatCurrency(summary?.outstanding_commission ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">
              <Wallet className="h-3.5 w-3.5 text-zinc-300" />
              Driver Wallet Balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(summary?.wallet_balance ?? 0)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Cash Confirmations */}
      {summary && summary.pending_cash_rides.length > 0 && (
        <Card className="border-amber-500/35 bg-amber-500/[0.06]">
          <CardHeader>
            <CardTitle className="text-base text-amber-200">
              Pending Cash Confirmations ({summary.pending_cash_rides.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {summary.pending_cash_rides.map((r) => (
              <div
                key={r.booking_id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">
                    Ride #{r.booking_id} · {formatCurrency(r.final_fare)}
                  </p>
                  <p className="truncate text-zinc-400">
                    {r.pickup_address} → {r.dropoff_address}
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={confirmingId === r.booking_id}
                  onClick={() => void handleConfirmCash(r.booking_id, r.final_fare)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {confirmingId === r.booking_id ? "Confirming..." : "Confirm Cash Received"}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Settle Outstanding Commission */}
      {summary && summary.outstanding_commission > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Settle Outstanding Platform Commission</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Input
              type="number"
              min="1"
              step="0.01"
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="w-40"
            />
            <div className="inline-flex rounded-lg border border-white/15 bg-[#09090b] p-1">
              {(["wallet", "online"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSettleMethod(m)}
                  className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                    settleMethod === m ? "bg-[#FACC15] text-zinc-950" : "text-zinc-300"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <Button onClick={() => void handleSettle()} disabled={settling}>
              {settling ? "Settling..." : "Settle Commission"}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Payment Confirmation & Commission Transactions */}
      {summary && summary.recent_transactions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payment Confirmation &amp; Commission Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {summary.recent_transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2.5"
              >
                <div>
                  <span className="font-mono font-semibold text-white">Booking #{tx.booking_id}</span>{" "}
                  <span className="uppercase text-zinc-400">({tx.method})</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-zinc-300">Fare: {formatCurrency(tx.amount)}</span>
                  <span className="text-amber-300">Comm: {formatCurrency(tx.platform_commission)}</span>
                  <span className="text-emerald-400">Net: {formatCurrency(tx.driver_earning)}</span>
                  <StatusBadge status={tx.status} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Settlement History */}
      {summary && summary.settlements.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Commission Settlement History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {summary.settlements.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2.5"
              >
                <div>
                  <span className="font-semibold text-white">{formatCurrency(s.amount)}</span>{" "}
                  <span className="uppercase text-zinc-400">via {s.method.replace("_", " ")}</span>
                  {s.reference_id && <span className="ml-2 font-mono text-zinc-500">{s.reference_id}</span>}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={s.status} />
                  <span className="text-zinc-400">{formatDate(s.created_at)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <DataTable<EarningHistoryRow>
        data={earnings?.history ?? []}
        columns={columns}
        keyExtractor={(r) => String(r.booking_id || r.id)}
        emptyTitle="No payout history yet"
        emptyDescription="Completed rides and earnings will show up here."
      />
    </div>
  );
}
