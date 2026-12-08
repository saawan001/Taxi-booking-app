import { useCallback, useEffect, useState } from "react";
import { Plus, Receipt, Wallet } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { Modal } from "@/components/common/Modal";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { paymentService } from "@/services/payment.service";
import { toast } from "@/store/toastStore";
import type { PaymentTransaction } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDate, formatDistance, formatDuration } from "@/utils/formatters";

interface ReceiptData {
  transaction_id: number;
  order_id: string;
  payment_id?: string | null;
  booking_id: number;
  customer_name: string;
  driver_name?: string | null;
  pickup_address: string;
  dropoff_address: string;
  distance_km: number;
  duration_minutes: number;
  base_fare: number;
  additional_charges: number;
  discount: number;
  amount_paid: number;
  currency: string;
  method: string;
  gateway: string;
  status: string;
  paid_at: string;
}

export function CustomerPaymentsPage() {
  const { user, refreshCurrentUser } = useAuth();
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [topupOpen, setTopupOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState("500");
  const [toppingUp, setToppingUp] = useState(false);

  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await paymentService.getHistory();
      const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
      setTransactions(list);
    } catch (err) {
      setError(handleAppError(err, "CustomerPayments").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(topupAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.warning("Invalid amount", "Enter a positive amount to add.");
      return;
    }
    setToppingUp(true);
    try {
      const res = await paymentService.topupWallet(amount);
      toast.success("Wallet topped up", `New balance: ${formatCurrency(res.data.wallet_balance)}`);
      setTopupOpen(false);
      await refreshCurrentUser();
    } catch (err) {
      toast.error("Top-up failed", handleAppError(err, "CustomerPayments.topup").message);
    } finally {
      setToppingUp(false);
    }
  };

  const handleViewReceipt = async (row: PaymentTransaction) => {
    try {
      const res = await paymentService.getReceipt(row.id);
      setReceipt(res.data);
      setReceiptOpen(true);
    } catch (err) {
      toast.error("Unable to load receipt", handleAppError(err, "CustomerPayments.receipt").message);
    }
  };

  const columns: Column<PaymentTransaction>[] = [
    {
      key: "id",
      header: "Transaction ID",
      render: (row) => <span className="font-mono text-xs">#{String(row.id)}</span>,
    },
    {
      key: "booking",
      header: "Booking",
      render: (row) => <span className="font-mono text-xs">#{String(row.booking_id)}</span>,
    },
    {
      key: "amount",
      header: "Amount",
      render: (row) => <span className="font-semibold">{formatCurrency(row.amount, row.currency)}</span>,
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
    {
      key: "receipt",
      header: "Receipt",
      render: (row) => (
        <Button size="sm" variant="outline" onClick={() => void handleViewReceipt(row)}>
          <Receipt className="h-3.5 w-3.5" />
          Receipt
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Payments &amp; Receipts</h1>
          <p className="text-sm text-zinc-400">Manage your Rydr wallet, view transactions, and download receipts.</p>
        </div>
        <Button onClick={() => setTopupOpen(true)}>
          <Plus className="h-4 w-4" />
          Top Up Wallet
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-400">Rydr Wallet Balance</p>
              <p className="text-2xl font-bold text-white">
                {formatCurrency(Number(user?.wallet_balance ?? 0))}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setTopupOpen(true)}>
            Add Funds
          </Button>
        </CardContent>
      </Card>

      {error ? (
        <ErrorState message={error} onRetry={() => void loadPayments()} />
      ) : (
        <DataTable
          columns={columns}
          data={transactions}
          keyExtractor={(row) => row.id}
          loading={loading}
          emptyTitle="No payment history"
          emptyDescription="Your completed ride payments and receipts will appear here."
        />
      )}

      <Modal open={topupOpen} onOpenChange={setTopupOpen} title="Top Up Rydr Wallet">
        <form onSubmit={handleTopup} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="topup-amount">Amount (INR)</Label>
            <Input
              id="topup-amount"
              type="number"
              min={10}
              max={50000}
              value={topupAmount}
              onChange={(e) => setTopupAmount(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            {[200, 500, 1000, 2000].map((preset) => (
              <Button
                key={preset}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setTopupAmount(String(preset))}
              >
                +{preset}
              </Button>
            ))}
          </div>
          <Button type="submit" className="w-full" disabled={toppingUp}>
            {toppingUp ? "Processing..." : "Add to Wallet"}
          </Button>
        </form>
      </Modal>

      <Modal open={receiptOpen} onOpenChange={setReceiptOpen} title="Trip Payment Receipt">
        {receipt && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-xs text-zinc-400">Booking #{receipt.booking_id}</p>
                <p className="font-semibold text-white">{receipt.order_id}</p>
              </div>
              <StatusBadge status={receipt.status} />
            </div>
            <div className="space-y-1.5 text-xs">
              <p className="text-zinc-400">
                Pickup: <span className="text-zinc-200">{receipt.pickup_address}</span>
              </p>
              <p className="text-zinc-400">
                Dropoff: <span className="text-zinc-200">{receipt.dropoff_address}</span>
              </p>
              <p className="text-zinc-400">
                Trip: <span className="text-zinc-200">{formatDistance(receipt.distance_km)} · {formatDuration(receipt.duration_minutes)}</span>
              </p>
              {receipt.driver_name && (
                <p className="text-zinc-400">
                  Driver: <span className="text-zinc-200">{receipt.driver_name}</span>
                </p>
              )}
            </div>
            <div className="space-y-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
              <div className="flex justify-between text-zinc-400">
                <span>Base fare</span>
                <span>{formatCurrency(receipt.base_fare, receipt.currency)}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Taxes &amp; charges</span>
                <span>{formatCurrency(receipt.additional_charges, receipt.currency)}</span>
              </div>
              {receipt.discount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount</span>
                  <span>-{formatCurrency(receipt.discount, receipt.currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-white">
                <span>Total Paid ({receipt.method})</span>
                <span>{formatCurrency(receipt.amount_paid, receipt.currency)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
