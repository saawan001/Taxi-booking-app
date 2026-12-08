import { useCallback, useEffect, useState } from "react";
import { bookingService, type BookingQueryParams } from "@/services/booking.service";
import type { Booking } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function useBookings(initialParams?: BookingQueryParams) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBookings = useCallback(
    async (params?: BookingQueryParams) => {
      setLoading(true);
      setError(null);
      try {
        const res = await bookingService.getAll(params ?? initialParams);
        const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
        setBookings(list);
      } catch (err) {
        const normalized = handleAppError(err, "useBookings");
        setError(normalized.message);
      } finally {
        setLoading(false);
      }
    },
    [initialParams]
  );

  useEffect(() => {
    void fetchBookings();
  }, [fetchBookings]);

  return { bookings, loading, error, refetch: fetchBookings };
}
