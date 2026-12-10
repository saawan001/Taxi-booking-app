import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { AlertTriangle, Banknote, CheckCircle2, Clock, Navigation, Phone, Share2, ShieldCheck, Star, Wallet } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { Modal } from "@/components/common/Modal";
import { SharedPoolManifestCard } from "@/components/common/SharedPoolManifestCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { RideMap } from "@/components/maps/RideMap";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useSimulatedRideProgress } from "@/hooks/useSimulatedRideProgress";
import { bookingService } from "@/services/booking.service";
import { familyService } from "@/services/family.service";
import { managerService } from "@/services/manager.service";
import { paymentService } from "@/services/payment.service";
import { createBookingTrackingSocket } from "@/services/websocket";
import { useAuthStore } from "@/store/authStore";
import { toast } from "@/store/toastStore";
import type { Booking, SharedRideGroupSummary } from "@/types";
import { setStoredCustomerActiveBooking } from "@/utils/customerActiveBooking";
import { isDemoSession } from "@/utils/demoAdapter";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency, formatDistance, formatDuration } from "@/utils/formatters";
import {
  AUTO_CANCEL_MINUTES,
  formatCountdown,
  getAutoCancelRemainingMs,
} from "@/utils/rideAutoCancel";

const ACTIVE_STATUSES = ["pending", "searching", "accepted", "driver_assigned", "arrived", "in_progress"];

export function RideDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [driverPos, setDriverPos] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "wallet">("cash");
  const [demoPaymentOpen, setDemoPaymentOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [rated, setRated] = useState(false);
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
    bookingId: booking?.id,
    status: booking?.status,
    pickup: booking
      ? { lat: booking.pickup_latitude, lng: booking.pickup_longitude }
      : null,
    dropoff: booking
      ? { lat: booking.dropoff_latitude, lng: booking.dropoff_longitude }
      : null,
    distanceKm: booking?.distance_km,
    durationMinutes: booking?.duration_minutes,
  });

  const activeDriverPos =
    driverPos ?? (booking?.status === "in_progress" ? simulatedDriverPos : null);

  const loadBooking = useCallback(async () => {
    if (!id) return;
    try {
      const res = await bookingService.getById(id);
      setBooking(res.data);
      setStoredCustomerActiveBooking(res.data);
      if (res.data.driver?.current_latitude && res.data.driver?.current_longitude) {
        setDriverPos({
          lat: res.data.driver.current_latitude,
          lng: res.data.driver.current_longitude,
        });
      }
      setError(null);
    } catch (err) {
      setError(handleAppError(err, "RideDetail.load").message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadBooking();
  }, [loadBooking]);

  const bookingStatus = booking?.status;
  const accessToken = useAuthStore((s) => s.accessToken);
  // Real-time WebSocket tracking + fallback polling while ride is active
  useEffect(() => {
    if (!id || !bookingStatus || !ACTIVE_STATUSES.includes(bookingStatus)) return;

    const cleanupWs = accessToken
      ? createBookingTrackingSocket(id, accessToken, (msg) => {
          if (msg.event === "tracking_snapshot") {
            const payload = msg.data as {
              booking?: Partial<Booking>;
              driver?: {
                id: number;
                name?: string;
                phone?: string;
                latitude?: number | null;
                longitude?: number | null;
                rating?: number;
                vehicle_model?: string;
                vehicle_plate?: string;
              } | null;
            };
            if (payload.booking) {
              setBooking((prev) => ({
                ...(prev ?? ({} as Booking)),
                ...payload.booking,
                driver: payload.driver
                  ? {
                      id: payload.driver.id,
                      full_name: payload.driver.name ?? prev?.driver?.full_name ?? "Driver",
                      phone: payload.driver.phone ?? prev?.driver?.phone,
                      rating: payload.driver.rating ?? prev?.driver?.rating,
                      current_latitude: payload.driver.latitude ?? undefined,
                      current_longitude: payload.driver.longitude ?? undefined,
                      vehicle_model: payload.driver.vehicle_model,
                      vehicle_plate: payload.driver.vehicle_plate,
                    }
                  : prev?.driver,
              }));
            }
            if (payload.driver?.latitude != null && payload.driver?.longitude != null) {
              setDriverPos({ lat: payload.driver.latitude, lng: payload.driver.longitude });
            }
          } else if (msg.event === "driver_location") {
            const loc = msg.data as { latitude?: number; longitude?: number };
            if (loc.latitude != null && loc.longitude != null) {
              setDriverPos({ lat: loc.latitude, lng: loc.longitude });
            }
          } else if (msg.event === "booking_status_updated" || msg.event === "booking_cancelled") {
            const updated = (msg.data as { booking?: Partial<Booking> })?.booking;
            if (updated) {
              setBooking((prev) => (prev ? { ...prev, ...updated } : (updated as Booking)));
            } else {
              void loadBooking();
            }
          } else if (msg.event === "shared_ride_updated") {
            const group = (msg.data as { shared_group?: SharedRideGroupSummary })?.shared_group;
            if (group) {
              const myEntry = group.passengers.find((p) => String(p.booking_id) === String(id));
              setBooking((prev) =>
                prev
                  ? {
                      ...prev,
                      shared_group: group,
                      final_fare: myEntry ? myEntry.final_fare : prev.final_fare,
                      estimated_fare: myEntry ? myEntry.final_fare : prev.estimated_fare,
                    }
                  : prev
              );
              toast.info(
                "Shared pool updated",
                `${group.passenger_count} rider(s) in pool · Your share: ₹${(myEntry?.final_fare ?? booking?.final_fare ?? 0).toFixed(0)}`
              );
            }
          }
        })
      : () => {};

    const interval = setInterval(() => {
      bookingService
        .track(id)
        .then((res) => {
          if (res.data.booking) {
            setBooking((prev) => ({
              ...(prev ?? ({} as Booking)),
              ...res.data.booking,
              driver: res.data.driver
                ? {
                    id: res.data.driver.id,
                    full_name: res.data.driver.name ?? prev?.driver?.full_name ?? "Driver",
                    phone: res.data.driver.phone ?? prev?.driver?.phone,
                    rating: res.data.driver.rating ?? prev?.driver?.rating,
                    current_latitude: res.data.driver.latitude ?? undefined,
                    current_longitude: res.data.driver.longitude ?? undefined,
                    vehicle_model: res.data.driver.vehicle_model,
                    vehicle_plate: res.data.driver.vehicle_plate,
                  }
                : prev?.driver,
            }));
          }
          const driverLat = res.data.driver?.latitude ?? res.data.driver_latitude;
          const driverLng = res.data.driver?.longitude ?? res.data.driver_longitude;
          if (driverLat != null && driverLng != null) {
            setDriverPos({
              lat: driverLat,
              lng: driverLng,
            });
          }
        })
        .catch(() => {
          // Silent retry on next poll tick
        });
    }, 15000);

    return () => {
      cleanupWs();
      clearInterval(interval);
    };
  }, [id, bookingStatus, accessToken, loadBooking]);

  // Auto-cancel if driver does not start the ride within 30 minutes
  useEffect(() => {
    const initial = getAutoCancelRemainingMs(booking);
    setAutoCancelMs(initial);
    if (initial === null || !id || !booking) return;

    const triggerAutoCancel = async () => {
      if (autoCancelledRef.current) return;
      autoCancelledRef.current = true;
      try {
        const res = await bookingService.cancel(
          id,
          `Auto-cancelled: driver did not start the ride within ${AUTO_CANCEL_MINUTES} minutes`,
        );
        setBooking(res.data);
      } catch {
        setBooking((prev) => (prev ? { ...prev, status: "cancelled" } : prev));
      } finally {
        setStoredCustomerActiveBooking(null);
        toast.warning(
          "Ride auto-cancelled",
          `Driver did not start the ride within ${AUTO_CANCEL_MINUTES} minutes.`,
        );
      }
    };

    if (initial <= 0) {
      void triggerAutoCancel();
      return;
    }

    const timer = setInterval(() => {
      const next = getAutoCancelRemainingMs(booking);
      setAutoCancelMs(next);
      if (next !== null && next <= 0) {
        clearInterval(timer);
        void triggerAutoCancel();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [booking, id]);

  const handleCancelRide = async () => {
    if (!id) return;
    setCancelling(true);
    try {
      const res = await bookingService.cancel(id);
      setBooking(res.data);
      setStoredCustomerActiveBooking(null);
      setCancelOpen(false);
      toast.info("Ride cancelled");
    } catch (err) {
      toast.error("Cancellation failed", handleAppError(err, "RideDetail.cancel").message);
    } finally {
      setCancelling(false);
    }
  };

  const handlePayNow = async () => {
    if (!booking) return;
    setPaying(true);
    try {
      const orderRes = await paymentService.createOrder({
        booking_id: booking.id,
        amount: booking.final_fare ?? booking.estimated_fare,
        method: paymentMethod,
      });
      if (paymentMethod === "cash") {
        toast.info(
          "Pay cash to your driver",
          `Please pay ${formatCurrency(booking.final_fare ?? booking.estimated_fare)} directly to your driver. Status updates once the driver confirms receipt.`
        );
        void loadBooking();
        return;
      }
      await paymentService.verify({
        booking_id: booking.id,
        order_id: orderRes.data.order_id,
      });
      toast.success("Payment verified", "Your trip payment is complete.");
      void loadBooking();
    } catch (err) {
      if (isDemoSession()) {
        setDemoPaymentOpen(true);
      } else {
        const normalized = handleAppError(err, "RideDetail.pay");
        toast.error("Payment failed", normalized.message);
      }
    } finally {
      setPaying(false);
    }
  };

  const handleConfirmDemoPayment = () => {
    if (!booking) return;
    setBooking((prev) =>
      prev ? { ...prev, payment_status: "paid" } : prev
    );
    setDemoPaymentOpen(false);
    toast.success(
      "Payment completed (Demo)",
      `${paymentMethod === "cash" ? "Cash" : "Wallet"} payment of ${formatCurrency(
        booking.final_fare ?? booking.estimated_fare
      )} recorded.`
    );
  };

  const handleRateDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking) return;
    try {
      await managerService.submitReview({
        booking_id: booking.id,
        rating,
        comment,
      });
      setRated(true);
      toast.success("Thank you for your feedback!");
    } catch (err) {
      toast.error("Could not submit rating", handleAppError(err, "RideDetail.rate").message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading ride details..." />;
  if (error || !booking) return <ErrorState message={error || "Ride not found"} onRetry={() => void loadBooking()} />;

  const isActive = ACTIVE_STATUSES.includes(booking.status);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Trip #{String(booking.id).slice(0, 8)}</CardTitle>
            <StatusBadge status={booking.status} />
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wider text-zinc-400">Pickup</p>
              <p className="mt-0.5 font-medium text-white">{booking.pickup_address}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-zinc-400">Destination</p>
              <p className="mt-0.5 font-medium text-white">{booking.dropoff_address}</p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
              <div>
                <p className="text-xs text-zinc-400">Fare</p>
                <p className="font-bold text-white">
                  {formatCurrency(booking.final_fare ?? booking.estimated_fare)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">
                  {booking.status === "in_progress" ? "Remaining" : "Distance"}
                </p>
                <p className="font-semibold text-white">
                  {formatDistance(remainingDistanceKm)}
                </p>
              </div>
              <div>
                <p className="text-xs text-zinc-400">
                  {booking.status === "in_progress" ? "ETA" : "Duration"}
                </p>
                <p className="font-semibold text-white">
                  {formatDuration(remainingMinutes)}
                </p>
              </div>
            </div>

            {booking.status === "in_progress" && (
              <div className="space-y-2 rounded-xl border border-yellow-400/25 bg-yellow-400/[0.06] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#FACC15]">
                    <Navigation className="h-3.5 w-3.5" />
                    {arrivedAtDestination
                      ? "Arrived at destination"
                      : "Trip in progress"}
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
              <div className="flex items-start gap-2.5 rounded-xl border border-[#FACC15]/35 bg-[#FACC15]/10 p-3.5 text-xs text-zinc-200">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                <div>
                  <p className="font-semibold text-white">
                    Auto-cancel in {formatCountdown(autoCancelMs)}
                  </p>
                  <p className="mt-0.5 text-zinc-300">
                    If the driver does not start this ride within {AUTO_CANCEL_MINUTES} minutes, it will be cancelled automatically.
                  </p>
                </div>
              </div>
            )}

            {["pending", "searching"].includes(booking.status) && !booking.driver && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-4">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-amber-400" />
                <div>
                  <p className="text-sm font-semibold text-amber-200">
                    Waiting for a driver to accept
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    Your request has been sent to nearby online drivers. Once a driver chooses to accept, their details and your trip OTP will appear here.
                  </p>
                </div>
              </div>
            )}

            {booking.otp && isActive && !["pending", "searching"].includes(booking.status) && (
              <div className="rounded-xl border border-white/15 bg-black/50 p-4 text-white">
                <p className="text-xs text-zinc-400">Share OTP with driver to start ride</p>
                <p className="mt-1 text-2xl font-bold tracking-widest text-[#FACC15]">{booking.otp}</p>
              </div>
            )}

            {(booking.passenger_name || booking.women_driver_preferred || booking.senior_assistance_needed) && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#FACC15]/25 bg-[#FACC15]/10 px-4 py-2.5 text-xs text-zinc-200">
                <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                {booking.passenger_name && (
                  <span>
                    Booked for: <strong className="text-white">{booking.passenger_name}</strong>
                    {booking.passenger_phone ? ` (${booking.passenger_phone})` : ""}
                  </span>
                )}
                {booking.women_driver_preferred && (
                  <span className="rounded-full bg-pink-500/20 px-2 py-0.5 text-[11px] font-semibold text-pink-200">
                    Women Driver Pref
                  </span>
                )}
                {booking.senior_assistance_needed && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                    Senior Assistance
                  </span>
                )}
              </div>
            )}

            {booking.driver && (
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div>
                  <p className="font-semibold text-white">{booking.driver.full_name}</p>
                  <p className="text-xs text-zinc-400">
                    {booking.driver.vehicle
                      ? `${booking.driver.vehicle.make} ${booking.driver.vehicle.model} • ${booking.driver.vehicle.license_plate}`
                      : "Verified Driver"}
                  </p>
                  {booking.driver.rating && (
                    <p className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-400">
                      <Star className="h-3.5 w-3.5 fill-amber-400" />
                      {booking.driver.rating.toFixed(1)}
                    </p>
                  )}
                </div>
                {booking.driver.phone && (
                  <Button variant="outline" size="icon" asChild>
                    <a href={`tel:${booking.driver.phone}`} aria-label="Call driver">
                      <Phone className="h-4 w-4" />
                    </a>
                  </Button>
                )}
              </div>
            )}

            {booking.shared_group && (
              <SharedPoolManifestCard
                group={booking.shared_group}
                highlightBookingId={booking.id}
              />
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              {isActive && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const shareUrl = booking.share_token
                        ? `${window.location.origin}/customer/ride/${booking.id}?token=${booking.share_token}`
                        : `${window.location.origin}/customer/ride/${booking.id}`;
                      void navigator.clipboard?.writeText(shareUrl);
                      toast.success("Trip link copied", "Share this live tracking link with family.");
                    }}
                  >
                    <Share2 className="h-4 w-4" />
                    Share Trip Link
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => {
                      void familyService
                        .triggerSos({
                          booking_id: Number(booking.id),
                          latitude: booking.pickup_latitude,
                          longitude: booking.pickup_longitude,
                          message: "Emergency SOS triggered from live ride",
                        })
                        .then((res) => {
                          toast.error(
                            "SOS Alert Sent!",
                            res.data.contacts_notified
                              ? `${res.data.contacts_notified} emergency contact(s) & safety team alerted.`
                              : "Emergency contacts & safety team alerted."
                          );
                        })
                        .catch((err) => handleAppError(err, "Failed to trigger SOS"));
                    }}
                  >
                    <AlertTriangle className="h-4 w-4" />
                    SOS Alert
                  </Button>
                </>
              )}
              {isActive && booking.status !== "in_progress" && (
                <Button variant="destructive" onClick={() => setCancelOpen(true)}>
                  Cancel Ride
                </Button>
              )}
              {booking.status === "completed" && booking.payment_status !== "paid" && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-lg border border-white/15 bg-[#09090b] p-1">
                    {(["cash", "wallet"] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                          paymentMethod === method
                            ? "bg-[#FACC15] text-zinc-950"
                            : "text-zinc-300 hover:text-white"
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                  <Button onClick={() => void handlePayNow()} disabled={paying}>
                    {paying ? "Processing Payment..." : `Pay via ${paymentMethod === "cash" ? "Cash" : "Wallet"}`}
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {booking.status === "completed" && !rated && (
          <Card>
            <CardHeader>
              <CardTitle>Rate your driver</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRateDriver} className="space-y-3">
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      className="rounded-lg p-1.5 hover:bg-white/[0.08]"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          value <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-neutral-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <Input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Optional feedback about your trip..."
                />
                <Button type="submit">Submit Rating</Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="lg:col-span-7">
        <div className="h-[460px] lg:h-[620px]">
          <RideMap
            pickup={{
              lat: booking.pickup_latitude,
              lng: booking.pickup_longitude,
              label: booking.pickup_address,
            }}
            dropoff={{
              lat: booking.dropoff_latitude,
              lng: booking.dropoff_longitude,
              label: booking.dropoff_address,
            }}
            driver={
              activeDriverPos
                ? {
                    lat: activeDriverPos.lat,
                    lng: activeDriverPos.lng,
                    label: booking.driver?.full_name || "Driver",
                  }
                : null
            }
            routeCoords={routeCoords}
            distanceKm={remainingDistanceKm}
            durationMinutes={remainingMinutes}
          />
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this ride?"
        description="Cancellation fees may apply depending on your trip status."
        confirmLabel="Yes, cancel ride"
        destructive
        loading={cancelling}
        onConfirm={() => void handleCancelRide()}
      />

      <Modal
        open={demoPaymentOpen}
        onOpenChange={setDemoPaymentOpen}
        title="Demo Payment Checkout"
        description="Simulated payment confirmation for Cash & Wallet in preview mode."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDemoPaymentOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleConfirmDemoPayment}>
              <CheckCircle2 className="h-4 w-4" />
              Confirm {paymentMethod === "cash" ? "Cash" : "Wallet"} Payment
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="flex items-center justify-between rounded-xl border border-yellow-400/30 bg-yellow-400/10 p-3.5">
            <div className="flex items-center gap-2.5">
              {paymentMethod === "cash" ? (
                <Banknote className="h-5 w-5 text-[#FACC15]" />
              ) : (
                <Wallet className="h-5 w-5 text-[#FACC15]" />
              )}
              <div>
                <p className="font-semibold text-white">
                  {paymentMethod === "cash" ? "Cash to Driver" : "Rydr Wallet"}
                </p>
                <p className="text-xs text-zinc-300">
                  Trip #{String(booking.id).slice(0, 8)} &bull; Demo Mode
                </p>
              </div>
            </div>
            <p className="text-lg font-bold text-[#FACC15]">
              {formatCurrency(booking.final_fare ?? booking.estimated_fare)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(["cash", "wallet"] as const).map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-semibold capitalize transition-colors ${
                  paymentMethod === method
                    ? "border-[#FACC15] bg-yellow-400/15 text-[#FACC15]"
                    : "border-white/10 bg-white/[0.03] text-zinc-300 hover:text-white"
                }`}
              >
                {method === "cash" ? "Pay via Cash" : "Pay via Wallet"}
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
