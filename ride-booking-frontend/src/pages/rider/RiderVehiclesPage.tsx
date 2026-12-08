import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Car, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { Modal } from "@/components/common/Modal";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useVehicles } from "@/hooks/useVehicles";
import { vehicleSchema, type VehicleFormValues } from "@/schemas/booking.schema";
import { vehicleService } from "@/services/vehicle.service";
import { toast } from "@/store/toastStore";
import type { Vehicle } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function RiderVehiclesPage() {
  const { vehicles, categories, loading, error, refetch } = useVehicles();
  const [submitting, setSubmitting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(vehicleSchema),
    defaultValues: { year: 2024 },
  });

  const {
    register: registerEdit,
    handleSubmit: handleEditSubmit,
    reset: resetEdit,
    formState: { errors: editErrors },
  } = useForm({
    resolver: zodResolver(vehicleSchema),
  });

  const onAddVehicle = async (values: VehicleFormValues) => {
    setSubmitting(true);
    try {
      await vehicleService.create(values);
      toast.success("Vehicle added", "Submitted for verification.");
      reset({ year: 2024 });
      void refetch();
    } catch (err) {
      toast.error("Could not add vehicle", handleAppError(err, "RiderVehicles.create").message);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (v: Vehicle) => {
    setEditingVehicle(v);
    resetEdit({
      make: v.make,
      model: v.model,
      year: v.year,
      color: v.color,
      license_plate: v.license_plate,
      category_id: v.category_id ?? "",
    });
  };

  const onSaveEdit = async (values: VehicleFormValues) => {
    if (!editingVehicle) return;
    setSavingEdit(true);
    try {
      await vehicleService.update(editingVehicle.id, values);
      toast.success("Vehicle updated");
      setEditingVehicle(null);
      void refetch();
    } catch (err) {
      toast.error("Update failed", handleAppError(err, "RiderVehicles.update").message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleAvailability = async (v: Vehicle, checked: boolean) => {
    setTogglingId(v.id);
    try {
      await vehicleService.updateAvailability(v.id, checked);
      toast.success(checked ? "Vehicle marked available" : "Vehicle marked unavailable");
      void refetch();
    } catch (err) {
      toast.error("Availability update failed", handleAppError(err, "RiderVehicles.availability").message);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await vehicleService.remove(deleteId);
      toast.info("Vehicle removed");
      setDeleteId(null);
      void refetch();
    } catch (err) {
      toast.error("Delete failed", handleAppError(err, "RiderVehicles.delete").message);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <Card>
          <CardHeader>
            <CardTitle>Register a Vehicle</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onAddVehicle)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="make">Make</Label>
                  <Input id="make" placeholder="Maruti" {...register("make")} />
                  {errors.make && <p className="text-xs text-red-600">{errors.make.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="model">Model</Label>
                  <Input id="model" placeholder="Dzire" {...register("model")} />
                  {errors.model && <p className="text-xs text-red-600">{errors.model.message}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="year">Year</Label>
                  <Input id="year" type="number" {...register("year")} />
                  {errors.year && <p className="text-xs text-red-600">{errors.year.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="color">Color</Label>
                  <Input id="color" placeholder="White" {...register("color")} />
                  {errors.color && <p className="text-xs text-red-600">{errors.color.message}</p>}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="license_plate">License Plate</Label>
                <Input id="license_plate" placeholder="DL 01 AB 1234" {...register("license_plate")} />
                {errors.license_plate && (
                  <p className="text-xs text-red-600">{errors.license_plate.message}</p>
                )}
              </div>
              {categories.length > 0 && (
                <div className="space-y-1.5">
                  <Label htmlFor="category_id">Category</Label>
                  <select
                    id="category_id"
                    {...register("category_id")}
                    className="h-11 w-full rounded-lg border border-white/15 bg-[#12141a] px-3 text-sm text-white outline-none focus:border-[#FACC15]"
                  >
                    <option value="">Select category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <Button type="submit" className="w-full" disabled={submitting}>
                <Plus className="h-4 w-4" />
                {submitting ? "Adding..." : "Add Vehicle"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-7">
        <Card>
          <CardHeader>
            <CardTitle>Your Registered Vehicles</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <LoadingSpinner label="Loading vehicles..." />
            ) : error ? (
              <ErrorState message={error} onRetry={() => void refetch()} />
            ) : vehicles.length === 0 ? (
              <EmptyState
                title="No vehicles registered"
                description="Add a vehicle on the left to start accepting rides."
              />
            ) : (
              <div className="divide-y divide-white/10">
                {vehicles.map((v) => {
                  const isAvailable = v.is_available ?? v.is_active ?? true;
                  return (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06]">
                          <Car className="h-5 w-5 text-zinc-100" />
                        </div>
                        <div>
                          <p className="font-semibold text-white">
                            {v.make} {v.model} ({v.year})
                          </p>
                          <p className="text-xs text-zinc-400">
                            {v.color} &bull; {v.license_plate}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1">
                          <span className="text-xs text-zinc-300">
                            {isAvailable ? "Available" : "Unavailable"}
                          </span>
                          <Switch
                            checked={isAvailable}
                            disabled={togglingId === v.id}
                            onCheckedChange={(checked) => void handleToggleAvailability(v, checked)}
                            aria-label={`Toggle availability for ${v.make} ${v.model}`}
                          />
                        </div>
                        <StatusBadge status={v.verification_status || "pending"} />
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(v)}
                          aria-label="Edit vehicle"
                        >
                          <Pencil className="h-4 w-4 text-zinc-300" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteId(v.id)}
                          aria-label="Delete vehicle"
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal
        open={Boolean(editingVehicle)}
        onOpenChange={(open) => !open && setEditingVehicle(null)}
        title="Edit Vehicle"
        description="Update your vehicle details."
      >
        <form onSubmit={handleEditSubmit(onSaveEdit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-make">Make</Label>
              <Input id="edit-make" {...registerEdit("make")} />
              {editErrors.make && <p className="text-xs text-red-600">{editErrors.make.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-model">Model</Label>
              <Input id="edit-model" {...registerEdit("model")} />
              {editErrors.model && <p className="text-xs text-red-600">{editErrors.model.message}</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="edit-year">Year</Label>
              <Input id="edit-year" type="number" {...registerEdit("year")} />
              {editErrors.year && <p className="text-xs text-red-600">{editErrors.year.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-color">Color</Label>
              <Input id="edit-color" {...registerEdit("color")} />
              {editErrors.color && <p className="text-xs text-red-600">{editErrors.color.message}</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-license-plate">License Plate</Label>
            <Input id="edit-license-plate" {...registerEdit("license_plate")} />
            {editErrors.license_plate && (
              <p className="text-xs text-red-600">{editErrors.license_plate.message}</p>
            )}
          </div>
          {categories.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="edit-category">Category</Label>
              <select
                id="edit-category"
                {...registerEdit("category_id")}
                className="h-11 w-full rounded-lg border border-white/15 bg-[#12141a] px-3 text-sm text-white outline-none focus:border-[#FACC15]"
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditingVehicle(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingEdit}>
              {savingEdit ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Remove vehicle?"
        description="This vehicle will no longer be available for your rides."
        confirmLabel="Remove"
        destructive
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
