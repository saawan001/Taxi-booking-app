import { useCallback, useEffect, useState } from "react";
import { vehicleService } from "@/services/vehicle.service";
import type { Vehicle, VehicleCategory } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function useVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [categories, setCategories] = useState<VehicleCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchVehicles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vehiclesRes, categoriesRes] = await Promise.all([
        vehicleService.getAll(),
        vehicleService.getCategories(),
      ]);
      setVehicles(Array.isArray(vehiclesRes.data) ? vehiclesRes.data : []);
      setCategories(Array.isArray(categoriesRes.data) ? categoriesRes.data : []);
    } catch (err) {
      const normalized = handleAppError(err, "useVehicles");
      setError(normalized.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchVehicles();
  }, [fetchVehicles]);

  return { vehicles, categories, loading, error, refetch: fetchVehicles };
}
