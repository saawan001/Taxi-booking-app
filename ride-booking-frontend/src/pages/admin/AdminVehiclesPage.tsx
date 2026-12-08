import { useState } from "react";
import { Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorState } from "@/components/common/ErrorState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useVehicles } from "@/hooks/useVehicles";
import { vehicleService } from "@/services/vehicle.service";
import { toast } from "@/store/toastStore";
import type { Vehicle } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency } from "@/utils/formatters";

export function AdminVehiclesPage() {
  const { vehicles, categories, loading, error, refetch } = useVehicles();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await vehicleService.remove(deleteId);
      toast.info("Vehicle deleted");
      setDeleteId(null);
      void refetch();
    } catch (err) {
      toast.error("Delete failed", handleAppError(err, "ManagerVehicles.delete").message);
    }
  };

  const columns: Column<Vehicle>[] = [
    {
      key: "vehicle",
      header: "Vehicle",
      render: (v) => (
        <span className="font-semibold">
          {v.make} {v.model} ({v.year})
        </span>
      ),
    },
    {
      key: "plate",
      header: "Plate",
      render: (v) => <span className="font-mono text-xs">{v.license_plate}</span>,
    },
    {
      key: "category",
      header: "Category",
      render: (v) => v.category_name || "Standard",
    },
    {
      key: "status",
      header: "Status",
      render: (v) => (
        <StatusBadge status={v.verification_status || (v.is_active ? "approved" : "pending")} />
      ),
    },
    {
      key: "actions",
      header: "",
      render: (v) => (
        <Button variant="ghost" size="icon" onClick={() => setDeleteId(String(v.id))}>
          <Trash2 className="h-4 w-4 text-red-500" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Fleet &amp; Vehicle Categories</h1>
        <p className="text-sm text-zinc-400">Manage registered fleet vehicles and pricing tiers.</p>
      </div>

      {categories.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          {categories.map((cat) => (
            <Card key={cat.id}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{cat.name}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-zinc-400">
                Base fare: {formatCurrency(cat.base_fare)} &bull; Per km:{" "}
                {formatCurrency(cat.per_km_rate)}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          columns={columns}
          data={vehicles}
          keyExtractor={(v) => v.id}
          loading={loading}
          emptyTitle="No vehicles registered"
          emptyDescription="Fleet vehicles added by drivers will appear here."
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        title="Delete vehicle?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
