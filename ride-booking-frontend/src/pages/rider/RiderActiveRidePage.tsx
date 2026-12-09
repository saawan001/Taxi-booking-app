import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, Navigation, Phone } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { SharedPoolManifestCard } from "@/components/common/SharedPoolManifestCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { RideMap } from "@/components/maps/RideMap";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSimulatedRideProgress } from "@/hooks/useSimulatedRideProgress";
import { useWebSocketEvent } from "@/hooks/useWebSocket";
import { bookingService } from "@/services/booking.service";
import { driverService } from "@/services/driver.service";
import { paymentService } from "@/services/payment.service";
import { toast } from "@/store/toastStore";
import type { Booking, BookingStatus, SharedRideGroupSummary } from "@/types";
import {
  setStoredActiveRide,
} from "@/utils/driverActiveRide";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDistance, formatDuration } from "@/utils/formatters";
import {
  AUTO_CANCEL_MINUTES,
  formatCountdown,
  getAutoCancelRemainingMs,
} from "@/utils/rideAutoCancel";

export function RiderActiveRidePage() {
  const [ride, setRide] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [updating, setUpdating] = useState(false);
  const [confirmingCash, setConfirmingCash] = useState(false);

  useWebSocketEvent<{ shared_group?: SharedRideGroupSummary }>("shared_ride_updated", (data) => {
    const group = data?.shared_group;
    if (!group) return;
    setRide((prev) => {
      if (!prev || String(prev.shared_group_id) !== String(group.id)) return prev;
      toast.info("Shared ride pool updated", `${group.passenger_count} passenger(s) · Pool ₹${group.total_pool_fare.toFixed(0)}`);
      return { ...prev, shared_group: group };
    });
  });
  const [autoCancelMs, setAutoCancelMs] = useState<number | null>(null);
  const autoCancelledRef = useRef(false);

  const {
    routeCoords,
    simulatedDriverPos,
    remainingDistanceKm,
    remainingMinutes,
    progressPercent,
    arrivedAtDestination,
  } = useSimulatedRideProgress({
    bookingId: ride?.id,
    status: ride?.status,
    pickup: ride
      ? { lat: ride.pickup_latitude, lng: ride.pickup_longitude }
      : null,
    dropoff: ride
      ? { lat: ride.dropoff_latitude, lng: ride.dropoff_longitude }
      : null,
    distanceKm: ride?.distance_km,
    durationMinutes: ride?.duration_minutes,
  });

  const loadActiveRide = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await driverService.getActiveRide();
      const active = res.data ?? null;
      setRide(active);
      setStoredActiveRide(active);
    } catch (err) {
      setError(handleAppError(err, "RiderActiveRide").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActiveRide();
  }, [loadActiveRide]);

  // Periodically send browser GPS coordinates when on an active ride
  useEffect(() => {
    if (!ride || !navigator.geolocation) return;
    const interval = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void driverService
            .updateLocation(pos.coords.latitude, pos.coords.longitude)
            .catch(() => {});
        },
        () => {}
      );
    }, 10000);
    return () => clearInterval(interval);
  }, [ride]);

  // Auto-cancel if driver does not start the ride within 30 minutes
  useEffect(() => {
    const initial = getAutoCancelRemainingMs(ride);
    setAutoCancelMs(initial);
    if (initial === null || !ride) return;

    const triggerAutoCancel = async () => {
      if (autoCancelledRef.current) return;
      autoCancelledRef.current = true;
      try {
        await bookingService.cancel(
          ride.id,
          `Auto-cancelled: ride not started within ${AUTO_CANCEL_MINUTES} minutes`,
        );
      } catch {
        // ignore if already cancelled
      } finally {
        setStoredActiveRide(null);
        setRide(null);
        toast.warning(
          "Ride auto-cancelled",
          `Trip #${ride.id} was cancelled because it was not started within ${AUTO_CANCEL_MINUTES} minutes.`,
        );
      }
    };

    if (initial <= 0) {
      void triggerAutoCancel();
      return;
    }

    const timer = setInterval(() => {
      const next = getAutoCancelRemainingMs(ride);
      setAutoCancelMs(next);
      if (next !== null && next <= 0) {
        clearInterval(timer);
        void triggerAutoCancel();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [ride]);

  const handleStatusUpdate = async (nextStatus: BookingStatus) => {
    if (!ride) return;
    setUpdating(true);
    try {
      const res = await bookingService.updateStatus(
        ride.id,
        nextStatus,
        nextStatus === "in_progress" && otp ? otp : undefined
      );
      setRide(res.data);
      toast.success(`Trip updated to ${nextStatus.replace("_", " ")}`);
      if (nextStatus === "completed" || nextStatus === "cancelled") {
        setStoredActiveRide(null);
        setRide(null);
      } else {
        setStoredActiveRide(res.data);
      }
    } catch (err) {
      toast.error("Update failed", handleAppError(err, "RiderActiveRide.status").message);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading active trip..." />;
  if (error) return <ErrorState message={error} onRetry={() => void loadActiveRide()} />;
  if (!ride) {
    return (
      <EmptyState
        showIllustration
        title="No active ride"
        description="Accept a ride request from the Requests tab to start a trip."
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Active Trip</CardTitle>
            <StatusBadge status={ride.status} />
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {ride.customer_name && (
              <div className="flex items-center justify-between rounded-xl bg-white/[0.04] p-3.5">
                <div>
                  <p className="text-xs text-zinc-400">Passenger</p>
                  <p className="font-semibold text-white">{ride.customer_name}</p>
                </div>
                {ride.customer_phone && (
                  <Button variant="outline" size="icon" asChild>
                    <a href={`tel:${ride.customer_phone}`} aria-label="Call passenger">
                      <Phone className="h-4 w-4" />
                    </a>
                  </Button>
                )}
              </div>
            )}

            <div>
              <p className="text-xs text-zinc-400">Pickup</p>
              <p className="font-medium">{ride.pickup_address}</p>
            </div>
            <div>
              <p className="text-xs text-zinc-400">Destination</p>
              <p className="font-medium">{ride.dropoff_address}</p>
            </div>

            {ride.shared_group && (
              <SharedPoolManifestCard group={ride.shared_group} />
            )}

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-white/[0.04] p-3">
              <div>
                <p className="text-xs text-zinc-400">Est. Fare</p>
                <p className="font-bold">{formatCurrency(ride.estimated_fare)}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">
                  {ride.status === "in_progress" ? "Remaining" : "Distance"}
                </p>
                <p className="font-semibold">{formatDistance(remainingDistanceKm)}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">ETA</p>
                <p className="font-semibold">{formatDuration(remainingMinutes)}</p>
              </div>
            </div>

            {ride.status === "in_progress" && (
              <div className="space-y-2 rounded-xl border border-yellow-400/25 bg-yellow-400/[0.06] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#FACC15]">
                    <Navigation className="h-3.5 w-3.5" />
                    {arrivedAtDestination
                      ? "Arrived at destination"
                      : "En route to destination"}
                  </span>
                  <span className="font-mono font-semibold text-white">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#FACC15] transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {autoCancelMs !== null && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p className="font-semibold text-white">
                    Start ride within {formatCountdown(autoCancelMs)}
                  </p>
                  <p className="mt-0.5 text-amber-200/80">
                    If you do not start this ride within {AUTO_CANCEL_MINUTES} minutes, it will be automatically cancelled.
                  </p>
                </div>
              </div>
            )}

            {(ride.status === "accepted" || ride.status === "driver_assigned") && (
              <Button
                className="w-full"
                size="lg"
                disabled={updating}
                onClick={() => void handleStatusUpdate("arrived")}
              >
                Mark Arrived at Pickup
              </Button>
            )}

            {ride.status === "arrived" && (
              <div className="space-y-2.5">
                <Input
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter passenger OTP (if required)"
                />
                <Button
                  className="w-full"
                  size="lg"
                  disabled={updating}
                  onClick={() => void handleStatusUpdate("in_progress")}
                >
                  Start Trip
                </Button>
              </div>
            )}

            {ride.status === "in_progress" && (
              <div className="space-y-2.5">
                {ride.payment_status !== "paid" && (
                  <Button
                    variant="outline"
                    className="w-full border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                    size="lg"
                    disabled={confirmingCash}
                    onClick={async () => {
                      setConfirmingCash(true);
                      try {
                        const res = await paymentService.confirmCash({
                          booking_id: ride.id,
                          amount_received: ride.final_fare ?? ride.estimated_fare,
                        });
                        toast.success(
                          "Cash Received Confirmed",
                          `₹${res.data.amount.toFixed(0)} recorded · Platform commission ₹${res.data.platform_commission.toFixed(2)}`
                        );
                        setRide((prev) => (prev ? { ...prev, payment_status: "paid" } : prev));
                      } catch (err) {
                        toast.error("Cash confirmation failed", handleAppError(err, "RiderActive.cash").message);
                      } finally {
                        setConfirmingCash(false);
                      }
                    }}
                  >
                    {confirmingCash
                      ? "Confirming Cash..."
                      : `Cash Received (${formatCurrency(ride.final_fare ?? ride.estimated_fare)})`}
                  </Button>
                )}
                <Button
                  className="w-full"
                  size="lg"
                  disabled={updating}
                  onClick={() => void handleStatusUpdate("completed")}
                >
                  Complete Trip
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-7">
        <div className="h-[420px] lg:h-[580px]">
          <RideMap
            pickup={{
              lat: ride.pickup_latitude,
              lng: ride.pickup_longitude,
              label: ride.pickup_address,
            }}
            dropoff={{
              lat: ride.dropoff_latitude,
              lng: ride.dropoff_longitude,
              label: ride.dropoff_address,
            }}
            driver={
              simulatedDriverPos
                ? {
                    lat: simulatedDriverPos.lat,
                    lng: simulatedDriverPos.lng,
                    label: "Your Vehicle",
                  }
                : null
            }
            routeCoords={routeCoords}
            distanceKm={remainingDistanceKm}
            durationMinutes={remainingMinutes}
          />
        </div>
      </div>
    </div>
  );
}
