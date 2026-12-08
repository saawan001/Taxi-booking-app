import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorState } from "@/components/common/ErrorState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { paymentService } from "@/services/payment.service";
import { toast } from "@/store/toastStore";
import type { PaymentTransaction } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDate } from "@/utils/formatters";

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<PaymentTransaction | null>(null);
  const [refunding, setRefunding] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await paymentService.getHistory();
      const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
      setPayments(list);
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
      toast.success("Refund initiated");
      setRefundTarget(null);
      void loadPayments();
    } catch (err) {
      toast.error("Refund failed", handleAppError(err, "ManagerPayments.refund").message);
    } finally {
      setRefunding(false);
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
      header: "",
      render: (r) =>
        r.status === "paid" ? (
          <Button variant="outline" size="sm" onClick={() => setRefundTarget(r)}>
            Refund
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments &amp; Refunds</h1>
        <p className="text-sm text-zinc-400">Review platform transactions and process refunds.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void loadPayments()} />
      ) : (
        <DataTable
          columns={columns}
          data={payments}
          keyExtractor={(r) => r.id}
          loading={loading}
          emptyTitle="No transactions"
          emptyDescription="Completed payment orders will appear here."
        />
      )}

      <ConfirmDialog
        open={Boolean(refundTarget)}
        onOpenChange={(o) => !o && setRefundTarget(null)}
        title="Initiate refund?"
        description={`Refund ${formatCurrency(refundTarget?.amount)} for booking #${String(refundTarget?.booking_id ?? "").slice(0, 8)}?`}
        confirmLabel="Initiate Refund"
        destructive
        loading={refunding}
        onConfirm={() => void handleRefund()}
      />
    </div>
  );
}
