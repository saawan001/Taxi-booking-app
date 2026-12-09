import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorState } from "@/components/common/ErrorState";
import { Modal } from "@/components/common/Modal";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { paymentService } from "@/services/payment.service";
import { toast } from "@/store/toastStore";
import type { PaymentTransaction } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDate } from "@/utils/formatters";

type AdminOverview = Awaited<ReturnType<typeof paymentService.getAdminOverview>>["data"];

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"transactions" | "drivers" | "daily" | "settlements" | "audit">("transactions");
  const [refundTarget, setRefundTarget] = useState<PaymentTransaction | null>(null);
  const [refunding, setRefunding] = useState(false);

  const [settleDriver, setSettleDriver] = useState<AdminOverview["driver_reports"][number] | null>(null);
  const [settleAmount, setSettleAmount] = useState("");
  const [settleMethod, setSettleMethod] = useState<"cash_to_admin" | "bank_transfer" | "wallet">("cash_to_admin");
  const [settling, setSettling] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hRes, oRes] = await Promise.all([
        paymentService.getHistory(),
        paymentService.getAdminOverview(),
      ]);
      const list = Array.isArray(hRes.data) ? hRes.data : hRes.data?.results ?? [];
      setPayments(list);
      setOverview(oRes.data);
    } catch (err) {
      setError(handleAppError(err, "ManagerPayments").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleRefund = async () => {
    if (!refundTarget) return;
    setRefunding(true);
    try {
      await paymentService.initiateRefund({ payment_id: refundTarget.id });
      toast.success("Refund processed");
      setRefundTarget(null);
      void loadPayments();
    } catch (err) {
      toast.error("Refund failed", handleAppError(err, "ManagerPayments.refund").message);
    } finally {
      setRefunding(false);
    }
  };

  const handleAdminSettle = async () => {
    if (!settleDriver) return;
    const amt = Number(settleAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.warning("Invalid amount", "Enter a positive settlement amount.");
      return;
    }
    setSettling(true);
    try {
      await paymentService.adminSettleDriver({
        driver_id: settleDriver.driver_id,
        amount: amt,
        method: settleMethod,
        notes: `Admin-approved ${settleMethod} settlement`,
      });
      toast.success("Settlement recorded", `₹${amt.toFixed(2)} settled for ${settleDriver.driver_name}.`);
      setSettleDriver(null);
      void loadPayments();
    } catch (err) {
      toast.error("Settlement failed", handleAppError(err, "ManagerPayments.settle").message);
    } finally {
      setSettling(false);
    }
  };

  const columns: Column<PaymentTransaction>[] = [
    {
      key: "id",
      header: "Transaction",
      render: (r) => <span className="font-mono text-xs">{String(r.id).slice(0, 10)}</span>,
    },
    {
      key: "booking",
      header: "Booking",
      render: (r) => <span className="font-mono text-xs">#{String(r.booking_id).slice(0, 8)}</span>,
    },
    {
      key: "method",
      header: "Method",
      render: (r) => <span className="text-xs uppercase text-zinc-300">{r.method || "—"}</span>,
    },
    {
      key: "amount",
      header: "Amount",
      render: (r) => <span className="font-semibold">{formatCurrency(r.amount, r.currency)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "date",
      header: "Date",
      render: (r) => <span className="text-xs text-zinc-400">{formatDate(r.created_at)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      render: (r) =>
        r.status === "paid" ? (
          <Button variant="outline" size="sm" onClick={() => setRefundTarget(r)}>
            Refund
          </Button>
        ) : (
          <span className="text-xs text-zinc-500">—</span>
        ),
    },
  ];

  if (error) return <ErrorState message={error} onRetry={() => void loadPayments()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payments, Commissions &amp; Profit</h1>
          <p className="text-sm text-zinc-400">
            Platform revenue, cash vs online split, driver earnings, commission settlements, and audit logs.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadPayments()} disabled={loading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {overview && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-zinc-400">Total Ride Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-white">{formatCurrency(overview.total_ride_revenue)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-zinc-400">Total Online Payments</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-[#FACC15]">{formatCurrency(overview.total_online_payments)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-zinc-400">Total Cash Payments</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-emerald-400">{formatCurrency(overview.total_cash_payments)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-zinc-400">
                  Platform Commission ({overview.commission_rate}%)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-emerald-300">
                  {formatCurrency(overview.total_platform_commission)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-zinc-400">Driver Earnings</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{formatCurrency(overview.total_driver_earnings)}</p>
              </CardContent>
            </Card>
            <Card className="border-amber-500/30 bg-amber-500/[0.05]">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs text-amber-300">Outstanding Driver Commissions</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-amber-400">
                  {formatCurrency(overview.total_outstanding_commissions)}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-emerald-300">
              Paid: {overview.status_counts.paid}
            </span>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-amber-300">
              Pending: {overview.status_counts.pending}
            </span>
            <span className="rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-red-300">
              Failed: {overview.status_counts.failed}
            </span>
            <span className="rounded-full border border-zinc-500/30 bg-zinc-500/10 px-3 py-1 text-zinc-300">
              Refunded: {overview.status_counts.refunded}
            </span>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-2">
        {(
          [
            { id: "transactions", label: "Transactions & Refunds" },
            { id: "drivers", label: "Driver-wise Reports" },
            { id: "daily", label: "Date-wise Reports" },
            { id: "settlements", label: "Settlement History" },
            { id: "audit", label: "Audit Log" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === tab.id ? "bg-[#FACC15] text-zinc-950" : "bg-white/[0.04] text-zinc-300 hover:bg-white/10"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "transactions" && (
        <DataTable<PaymentTransaction>
          data={payments}
          columns={columns}
          keyExtractor={(r) => String(r.id)}
          loading={loading}
          emptyTitle="No payment transactions yet"
          emptyDescription="Completed trip payments will appear here."
        />
      )}

      {activeTab === "drivers" && overview && (
        <div className="space-y-2.5">
          {overview.driver_reports.map((d) => (
            <Card key={d.driver_id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                <div>
                  <p className="text-sm font-bold text-white">{d.driver_name}</p>
                  <p className="text-zinc-400">
                    {d.email} · {d.completed_rides} completed rides
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                  <span>Cash: {formatCurrency(d.cash_collected)}</span>
                  <span>Online: {formatCurrency(d.online_earnings)}</span>
                  <span>Comm: {formatCurrency(d.commission_payable)}</span>
                  <span className="font-bold text-amber-400">
                    Due: {formatCurrency(d.outstanding_commission)}
                  </span>
                  {d.outstanding_commission > 0 && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setSettleDriver(d);
                        setSettleAmount(d.outstanding_commission.toFixed(2));
                      }}
                    >
                      Settle
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {activeTab === "daily" && overview && (
        <div className="space-y-2">
          {overview.daily_reports.map((day) => (
            <div
              key={day.date}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs"
            >
              <span className="font-mono font-semibold text-white">{day.date}</span>
              <div className="flex flex-wrap gap-4">
                <span>Revenue: {formatCurrency(day.revenue)}</span>
                <span className="text-emerald-400">Cash: {formatCurrency(day.cash)}</span>
                <span className="text-[#FACC15]">Online: {formatCurrency(day.online)}</span>
                <span className="text-emerald-300">Commission: {formatCurrency(day.commission)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "settlements" && overview && (
        <div className="space-y-2">
          {overview.settlements.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs"
            >
              <div>
                <span className="font-semibold text-white">{s.driver_name}</span> ·{" "}
                <span className="text-emerald-300">{formatCurrency(s.amount)}</span>{" "}
                <span className="uppercase text-zinc-400">({s.method.replace("_", " ")})</span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={s.status} />
                <span className="text-zinc-400">{formatDate(s.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "audit" && overview && (
        <div className="space-y-2">
          {overview.audit_logs.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs"
            >
              <div>
                <span className="font-mono font-semibold text-[#FACC15]">{a.action}</span>
                {a.details && <p className="mt-0.5 text-zinc-400">{a.details}</p>}
              </div>
              <div className="text-right">
                <span className="font-semibold text-white">{formatCurrency(a.amount)}</span>
                <p className="text-zinc-500">{formatDate(a.created_at)}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(refundTarget)}
        onOpenChange={(open) => !open && setRefundTarget(null)}
        title="Confirm Refund"
        description={
          refundTarget
            ? `Refund ${formatCurrency(refundTarget.amount, refundTarget.currency)} for booking #${refundTarget.booking_id}?`
            : ""
        }
        confirmLabel="Issue Refund"
        loading={refunding}
        onConfirm={() => void handleRefund()}
      />

      <Modal
        open={Boolean(settleDriver)}
        onOpenChange={(open) => !open && setSettleDriver(null)}
        title={settleDriver ? `Settle Commission · ${settleDriver.driver_name}` : "Settle Commission"}
      >
        <div className="space-y-4">
          <p className="text-xs text-zinc-400">
            Outstanding balance: {formatCurrency(settleDriver?.outstanding_commission ?? 0)}
          </p>
          <Input
            type="number"
            step="0.01"
            value={settleAmount}
            onChange={(e) => setSettleAmount(e.target.value)}
            placeholder="Settlement amount"
          />
          <div className="flex gap-2">
            {(["cash_to_admin", "bank_transfer", "wallet"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSettleMethod(m)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold ${
                  settleMethod === m ? "bg-[#FACC15] text-zinc-950" : "bg-white/[0.06] text-zinc-300"
                }`}
              >
                {m.replace("_", " ")}
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSettleDriver(null)}>
              Cancel
            </Button>
            <Button onClick={() => void handleAdminSettle()} disabled={settling}>
              {settling ? "Saving..." : "Record Settlement"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
