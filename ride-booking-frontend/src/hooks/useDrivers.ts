import { useCallback, useEffect, useState } from "react";
import { driverService } from "@/services/driver.service";
import type { DriverProfile } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function useDrivers(params?: { search?: string; status?: string; page?: number }) {
  const [drivers, setDrivers] = useState<DriverProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDrivers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await driverService.getAdminDrivers(params);
      const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
      setDrivers(list);
    } catch (err) {
      const normalized = handleAppError(err, "useDrivers");
      setError(normalized.message);
    } finally {
      setLoading(false);
    }
  }, [params]);

  useEffect(() => {
    void fetchDrivers();
  }, [fetchDrivers]);

  return { drivers, loading, error, refetch: fetchDrivers };
}
