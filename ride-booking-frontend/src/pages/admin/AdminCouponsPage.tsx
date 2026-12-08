import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { couponSchema, type CouponFormValues } from "@/schemas/booking.schema";
import { managerService } from "@/services/manager.service";
import { toast } from "@/store/toastStore";
import type { Coupon } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(couponSchema),
    defaultValues: { discount_type: "percentage", is_active: true },
  });

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await managerService.getCoupons();
      setCoupons(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(handleAppError(err, "ManagerCoupons").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  const onCreate = async (values: CouponFormValues) => {
    setSubmitting(true);
    try {
      await managerService.createCoupon(values);
      toast.success("Coupon created");
      reset({ discount_type: "percentage", is_active: true });
      void loadCoupons();
    } catch (err) {
      toast.error("Failed to create coupon", handleAppError(err, "ManagerCoupons.create").message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await managerService.deleteCoupon(id);
      toast.info("Coupon deleted");
      void loadCoupons();
    } catch (err) {
      toast.error("Delete failed", handleAppError(err, "ManagerCoupons.delete").message);
    }
  };

  const columns: Column<Coupon>[] = [
    {
      key: "code",
      header: "Code",
      render: (c) => <span className="font-mono font-bold">{c.code}</span>,
    },
    {
      key: "discount",
      header: "Discount",
      render: (c) =>
        c.discount_type === "percentage" ? `${c.discount_value}%` : `₹${c.discount_value}`,
    },
    {
      key: "status",
      header: "Status",
      render: (c) => <StatusBadge status={c.is_active ? "active" : "closed"} />,
    },
    {
      key: "actions",
      header: "",
      render: (c) => (
        <Button variant="ghost" size="icon" onClick={() => void handleDelete(c.id)}>
          <Trash2 className="h-4 w-4 text-red-500" />
        </Button>
      ),
    },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <Card>
          <CardHeader>
            <CardTitle>Create Promo Coupon</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onCreate)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="code">Coupon Code</Label>
                <Input id="code" placeholder="WELCOME20" {...register("code")} />
                {errors.code && <p className="text-xs text-red-600">{errors.code.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="discount_type">Discount Type</Label>
                <select
                  id="discount_type"
                  {...register("discount_type")}
                  className="h-11 w-full rounded-lg border border-white/15 bg-[#12141a] px-3 text-sm text-white outline-none focus:border-[#FACC15]"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="discount_value">Value</Label>
                <Input id="discount_value" type="number" step="0.01" {...register("discount_value")} />
                {errors.discount_value && (
                  <p className="text-xs text-red-600">{errors.discount_value.message}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="min_fare">Min Fare (INR)</Label>
                  <Input id="min_fare" type="number" step="1" placeholder="0" {...register("min_fare")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="max_discount">Max Discount</Label>
                  <Input id="max_discount" type="number" step="1" placeholder="0" {...register("max_discount")} />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                <Plus className="h-4 w-4" />
                {submitting ? "Creating..." : "Create Coupon"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-8">
        {error ? (
          <ErrorState message={error} onRetry={() => void loadCoupons()} />
        ) : (
          <DataTable
            columns={columns}
            data={coupons}
            keyExtractor={(c) => c.id}
            loading={loading}
            emptyTitle="No active coupons"
            emptyDescription="Create your first promotional coupon on the left."
          />
        )}
      </div>
    </div>
  );
}
