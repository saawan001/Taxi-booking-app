import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  Navigation,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import vehicleMotoImg from "@/assets/images/vehicle-moto.jpg";
import vehicleSedanImg from "@/assets/images/vehicle-sedan.jpg";
import vehicleSuvImg from "@/assets/images/vehicle-suv.jpg";
import { Modal } from "@/components/common/Modal";
import { LocationAutocompleteInput } from "@/components/forms/LocationAutocompleteInput";
import { LoginForm } from "@/components/forms/LoginForm";
import { RideMap } from "@/components/maps/RideMap";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { aiService } from "@/services/ai.service";
import { bookingService } from "@/services/booking.service";
import { driverService } from "@/services/driver.service";
import { familyService, type FamilyMember } from "@/services/family.service";
import { locationService } from "@/services/location.service";
import { userService } from "@/services/user.service";
import { vehicleService } from "@/services/vehicle.service";
import { useAuthStore } from "@/store/authStore";
import { useBookingStore } from "@/store/bookingStore";
import { toast } from "@/store/toastStore";
import type {
  Booking,
  FareEstimateResponse,
  SavedAddress,
  SharedFarePreviewResponse,
  VehicleCategory,
} from "@/types";
import { cn } from "@/utils/cn";
import {
  getStoredCustomerActiveBooking,
  isCustomerActiveBookingStatus,
  setStoredCustomerActiveBooking,
} from "@/utils/customerActiveBooking";
import { isDemoSession } from "@/utils/demoAdapter";
import { handleAppError } from "@/utils/errorHandler";
import {
  formatCurrency,
  formatDistance,
  formatDuration,
} from "@/utils/formatters";
import { haversineDistanceKm, MAX_RIDE_DISTANCE_KM } from "@/utils/geo";
import {
  AUTO_CANCEL_MINUTES,
  getAutoCancelRemainingMs,
} from "@/utils/rideAutoCancel";

function getCategoryImage(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("suv") || lower.includes("xl")) return vehicleSuvImg;
  if (
    lower.includes("moto") ||
    lower.includes("bike") ||
    lower.includes("scooter")
  ) {
    return vehicleMotoImg;
  }
  return vehicleSedanImg;
}

export function BookRidePage() {
  const navigate = useNavigate();
  const {
    pickup,
    dropoff,
    route,
    selectedCategory,
    couponCode,
    setPickup,
    setDropoff,
    setRoute,
    setSelectedCategory,
    setCouponCode,
    resetDraft,
  } = useBookingStore();

  const [pickupQuery, setPickupQuery] = useState(
    pickup?.address || pickup?.label || "",
  );
  const [dropoffQuery, setDropoffQuery] = useState(
    dropoff?.address || dropoff?.label || "",
  );
  const [categories, setCategories] = useState<VehicleCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [activeBooking, setActiveBooking] = useState<Booking | null>(() =>
    getStoredCustomerActiveBooking()
  );
  const [estimate, setEstimate] = useState<FareEstimateResponse | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "wallet" | "razorpay">("cash");
  const [isShared, setIsShared] = useState(false);
  const [splitMode, setSplitMode] = useState<"equal" | "distance_proportional">("equal");
  const [seatsBooked, setSeatsBooked] = useState<number>(1);
  const [sharedPreview, setSharedPreview] = useState<SharedFarePreviewResponse | null>(null);
  const [searchParams] = useSearchParams();
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [selectedFamilyMemberId, setSelectedFamilyMemberId] = useState<number | null>(() => {
    const raw = searchParams.get("family_member_id");
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  });
  const [womenDriverPreferred, setWomenDriverPreferred] = useState(false);
  const [seniorAssistanceNeeded, setSeniorAssistanceNeeded] = useState(false);
  const [loadingSharedPreview, setLoadingSharedPreview] = useState(false);
  const [nearbyDrivers, setNearbyDrivers] = useState<
    Array<{
      id: number;
      name: string;
      distance_km: number;
      eta_minutes: number;
      rating: number;
      completed_rides: number;
      vehicle_model?: string | null;
      vehicle_plate?: string | null;
    }>
  >([]);
  const [selectedDriverId, setSelectedDriverId] = useState<number | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiPlanning, setAiPlanning] = useState(false);
  const [aiSummary, setAiSummary] = useState<{ text: string; withinBudget: boolean } | null>(null);
  const [guestLoginOpen, setGuestLoginOpen] = useState(false);

  const customerSession = useAuthStore((s) => s.getSession("customer"));
  const isGuest = !customerSession?.accessToken || !customerSession?.user;

  useEffect(() => {
    if (isGuest || isDemoSession()) return;
    userService
      .getAddresses()
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : (res.data as { results?: SavedAddress[] })?.results ?? [];
        setSavedAddresses(list);
      })
      .catch(() => {
        // ignore
      });
  }, [isGuest]);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const isDemo = isDemoSession();

  const handleRequireSignup = () => {
    toast.warning(
      "Account required to book",
      "Please sign up or log in with a real account to confirm your ride."
    );
    useAuthStore.getState().logout();
    navigate("/customer/signup");
  };

  useEffect(() => {
    setCategoriesLoading(true);
    vehicleService
      .getCategories()
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setCategories(res.data);
          if (!useBookingStore.getState().selectedCategory) {
            setSelectedCategory(res.data[0]);
          }
        }
      })
      .catch((err) => handleAppError(err, "BookRide.categories"))
      .finally(() => setCategoriesLoading(false));

    if (isGuest) return;
    bookingService
      .getAll()
      .then(async (res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
        const currentUserId = useAuthStore.getState().user?.id;
        const current =
          list.find(
            (b) =>
              isCustomerActiveBookingStatus(b.status) &&
              (!currentUserId ||
                !b.customer_id ||
                String(b.customer_id) === String(currentUserId))
          ) ?? null;

        if (current) {
          const remaining = getAutoCancelRemainingMs(current);
          if (remaining !== null && remaining <= 0) {
            try {
              await bookingService.cancel(
                current.id,
                `Auto-cancelled: driver did not start the ride within ${AUTO_CANCEL_MINUTES} minutes`
              );
            } catch {
              // ignore if already cancelled on backend
            }
            setActiveBooking(null);
            setStoredCustomerActiveBooking(null);
            toast.warning(
              "Previous ride auto-cancelled",
              `Booking #${current.id} was not started within ${AUTO_CANCEL_MINUTES} minutes.`
            );
            return;
          }
        }

        setActiveBooking(current);
        setStoredCustomerActiveBooking(current);
        if (current) {
          toast.error(
            "Active ride in progress",
            `Booking #${current.id} (${current.status}) is still active. Complete or cancel it first.`
          );
        }
      })
      .catch(() => {
        // Keep stored fallback if list fails
      });
  }, [setSelectedCategory, isGuest]);

  const straightLineKm =
    pickup && dropoff
      ? haversineDistanceKm(
        pickup.latitude,
        pickup.longitude,
        dropoff.latitude,
        dropoff.longitude,
      )
      : null;

  const isDistanceExceeded =
    (straightLineKm !== null && straightLineKm > MAX_RIDE_DISTANCE_KM) ||
    (route?.distance_km !== undefined && route.distance_km > MAX_RIDE_DISTANCE_KM);

  const lastAutoCalcKeyRef = useRef<string | null>(null);

  const handleCalculateRouteAndFare = useCallback(async (
    appliedCoupon?: string,
    categoryOverride?: VehicleCategory,
  ) => {
    if (!pickup || !dropoff) {
      toast.warning(
        "Select locations",
        "Please choose both pickup and destination.",
      );
      return;
    }

    const approxKm = haversineDistanceKm(
      pickup.latitude,
      pickup.longitude,
      dropoff.latitude,
      dropoff.longitude,
    );
    if (approxKm > MAX_RIDE_DISTANCE_KM) {
      toast.error(
        "Destination too far",
        `Rides are currently available within ${MAX_RIDE_DISTANCE_KM} km only (selected ~${Math.round(approxKm)} km).`,
      );
      return;
    }

    const activeCategory = categoryOverride ?? selectedCategory ?? categories[0];
    const couponToUse = (appliedCoupon ?? couponCode) || undefined;

    setCalculating(true);
    try {
      const [routeRes, batchRes] = await Promise.all([
        locationService.calculateRoute({
          pickup_latitude: pickup.latitude,
          pickup_longitude: pickup.longitude,
          dropoff_latitude: dropoff.latitude,
          dropoff_longitude: dropoff.longitude,
        }),
        bookingService.estimateAll({
          pickup_latitude: pickup.latitude,
          pickup_longitude: pickup.longitude,
          dropoff_latitude: dropoff.latitude,
          dropoff_longitude: dropoff.longitude,
          coupon_code: couponToUse,
        }),
      ]);

      setRoute(routeRes.data);

      const fareByCatId = new Map<string, FareEstimateResponse>();
      (batchRes.data?.estimates ?? []).forEach((est) => {
        const catId = est?.vehicle_category?.id;
        if (catId !== undefined && catId !== null) {
          fareByCatId.set(String(catId), est);
        }
      });

      const activeId = activeCategory ? String(activeCategory.id) : undefined;
      const primaryEstimate =
        (activeId ? fareByCatId.get(activeId) : undefined) ??
        (batchRes.data?.estimates ?? [])[0] ??
        null;
      setEstimate(primaryEstimate);

      if (primaryEstimate?.categories && primaryEstimate.categories.length > 0) {
        setCategories(primaryEstimate.categories);
        if (!activeCategory) {
          setSelectedCategory(primaryEstimate.categories[0]);
        }
      } else if (fareByCatId.size > 0) {
        setCategories((prev) => {
          if (prev.length === 0 && primaryEstimate?.vehicle_category) {
            const estCat = primaryEstimate.vehicle_category;
            const fallback: VehicleCategory = {
              ...estCat,
              id: String(estCat.id),
              base_fare: primaryEstimate.base_fare,
              estimated_fare: primaryEstimate.final_fare ?? primaryEstimate.estimated_fare,
            };
            setSelectedCategory(fallback);
            return [fallback];
          }
          const updated = prev.map((c) => {
            const est = fareByCatId.get(String(c.id));
            if (!est) return c;
            return {
              ...c,
              base_fare: est.base_fare ?? c.base_fare,
              estimated_fare: est.final_fare ?? est.estimated_fare ?? c.estimated_fare,
            };
          });
          const match =
            (activeId ? updated.find((c) => String(c.id) === activeId) : undefined) ??
            updated[0];
          if (match) {
            setSelectedCategory(match);
          }
          return updated;
        });
      }
    } catch (err) {
      const normalized = handleAppError(err, "BookRide.estimate");
      toast.error("Unable to calculate fare", normalized.message);
    } finally {
      setCalculating(false);
    }
  }, [categories, couponCode, dropoff, pickup, selectedCategory, setRoute, setSelectedCategory]);

  // Auto-calculate route & fares as soon as pickup, dropoff, and categories are ready
  useEffect(() => {
    if (!pickup || !dropoff || categoriesLoading || categories.length === 0) return;
    const approxKm = haversineDistanceKm(
      pickup.latitude,
      pickup.longitude,
      dropoff.latitude,
      dropoff.longitude,
    );
    if (approxKm > MAX_RIDE_DISTANCE_KM) return;

    const key = `${pickup.latitude},${pickup.longitude}->${dropoff.latitude},${dropoff.longitude}`;
    if (lastAutoCalcKeyRef.current === key) return;
    lastAutoCalcKeyRef.current = key;
    void handleCalculateRouteAndFare();
  }, [pickup, dropoff, categoriesLoading, categories.length, handleCalculateRouteAndFare]);

  const handleAiPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = aiPrompt.trim();
    if (!trimmed) return;
    if (isGuest) {
      toast.info("Sign in required", "Sign in to use the AI Ride Planner.");
      setGuestLoginOpen(true);
      return;
    }
    setAiPlanning(true);
    setAiSummary(null);
    try {
      const res = await aiService.planRide({
        prompt: trimmed,
        pickup_latitude: pickup?.latitude,
        pickup_longitude: pickup?.longitude,
        pickup_address: pickup?.address,
      });
      const plan = res.data;
      setAiSummary({ text: plan.summary, withinBudget: plan.within_budget });
      if (plan.needs_clarification || !plan.pickup || !plan.dropoff) {
        toast.info("More details needed", plan.summary);
        return;
      }

      setPickup(plan.pickup);
      setPickupQuery(plan.pickup.address);
      setDropoff(plan.dropoff);
      setDropoffQuery(plan.dropoff.address);
      if (plan.coupon_code) {
        setCouponCode(plan.coupon_code);
      }
      if (plan.is_scheduled && plan.scheduled_at) {
        setIsScheduled(true);
        setScheduledAt(plan.scheduled_at.slice(0, 16));
      }

      if (plan.recommended_category?.vehicle_category) {
        const recCatId = String(plan.recommended_category.vehicle_category.id);
        setEstimate(plan.recommended_category);
        setCategories((prev) =>
          prev.map((c) => {
            const match = plan.options.find(
              (o) => o.vehicle_category && String(o.vehicle_category.id) === String(c.id)
            );
            return match
              ? { ...c, estimated_fare: match.final_fare, base_fare: match.base_fare }
              : c;
          })
        );
        const matchedCat = categories.find((c) => String(c.id) === recCatId);
        if (matchedCat) {
          setSelectedCategory({
            ...matchedCat,
            estimated_fare: plan.recommended_category.final_fare,
          });
        }
      }
      setActiveStep(2);
    } catch (err) {
      toast.error("AI planner failed", handleAppError(err, "BookRide.aiPlan").message);
    } finally {
      setAiPlanning(false);
    }
  };

  useEffect(() => {
    if (!pickup) {
      setNearbyDrivers([]);
      setSelectedDriverId(null);
      return;
    }
    let cancelled = false;
    driverService
      .getNearby(pickup.latitude, pickup.longitude, 15)
      .then((list) => {
        if (!cancelled) setNearbyDrivers(list);
      })
      .catch(() => {
        if (!cancelled) setNearbyDrivers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [pickup]);

  useEffect(() => {
    if (!isShared || !pickup || !dropoff || !selectedCategory) {
      setSharedPreview(null);
      return;
    }
    let cancelled = false;
    setLoadingSharedPreview(true);
    bookingService
      .previewShared({
        pickup_latitude: pickup.latitude,
        pickup_longitude: pickup.longitude,
        dropoff_latitude: dropoff.latitude,
        dropoff_longitude: dropoff.longitude,
        vehicle_category_id: selectedCategory.id,
        coupon_code: couponCode || undefined,
        split_mode: splitMode,
        seats_booked: seatsBooked,
      })
      .then((res) => {
        if (!cancelled) setSharedPreview(res.data);
      })
      .catch(() => {
        if (!cancelled) setSharedPreview(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingSharedPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isShared, pickup, dropoff, selectedCategory, couponCode, splitMode, seatsBooked]);

  useEffect(() => {
    if (isGuest || isDemoSession()) return;
    let cancelled = false;
    familyService
      .getMembers()
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        setFamilyMembers(list);
        if (selectedFamilyMemberId) {
          const match = list.find((m) => m.id === selectedFamilyMemberId);
          if (match) {
            setWomenDriverPreferred(Boolean(match.women_driver_preferred));
            setSeniorAssistanceNeeded(Boolean(match.assistance_needed || match.relationship_type === "parent"));
          }
        }
      })
      .catch(() => {
        if (!cancelled) setFamilyMembers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isGuest, selectedFamilyMemberId]);

  useEffect(() => {
    if (isGuest || isDemoSession()) return;
    let cancelled = false;
    familyService
      .getMembers()
      .then((res) => {
        if (cancelled) return;
        const list = res.data || [];
        setFamilyMembers(list);
        if (selectedFamilyMemberId) {
          const match = list.find((m) => m.id === selectedFamilyMemberId);
          if (match) {
            setWomenDriverPreferred(Boolean(match.women_driver_preferred));
            setSeniorAssistanceNeeded(Boolean(match.senior_assistance_needed || match.relation === "parent"));
          }
        }
      })
      .catch(() => {
        if (!cancelled) setFamilyMembers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isGuest, selectedFamilyMemberId]);

  const handleConfirmBooking = async () => {
    if (isGuest) {
      setConfirmModalOpen(false);
      setGuestLoginOpen(true);
      return;
    }
    if (isDemoSession()) {
      handleRequireSignup();
      return;
    }

    if (activeBooking) {
      toast.error(
        "Active ride in progress",
        "You already have an active ride. Complete or cancel it before booking another.",
      );
      return;
    }

    if (!pickup || !dropoff || !selectedCategory) {
      toast.warning(
        "Incomplete booking",
        "Select pickup, destination, and vehicle type.",
      );
      return;
    }

    if (isDistanceExceeded) {
      toast.error(
        "Destination too far",
        `Rides are currently limited to ${MAX_RIDE_DISTANCE_KM} km.`,
      );
      return;
    }

    if (isScheduled && !scheduledAt) {
      toast.warning("Schedule time required", "Please select a future date and time for your scheduled ride.");
      return;
    }

    setSubmitting(true);
    try {
      const selectedFamilyMember = selectedFamilyMemberId
        ? familyMembers.find((m) => m.id === selectedFamilyMemberId)
        : undefined;
      const res = await bookingService.create({
        pickup_address: pickup.address || pickup.label,
        pickup_latitude: pickup.latitude,
        pickup_longitude: pickup.longitude,
        dropoff_address: dropoff.address || dropoff.label,
        dropoff_latitude: dropoff.latitude,
        dropoff_longitude: dropoff.longitude,
        vehicle_category_id: selectedCategory.id,
        coupon_code: couponCode || undefined,
        preferred_payment_method: paymentMethod,
        is_scheduled: isScheduled,
        scheduled_at: isScheduled && scheduledAt ? new Date(scheduledAt).toISOString() : null,
        is_shared: isShared,
        fare_split_mode: splitMode,
        seats_booked: isShared ? seatsBooked : 1,
        preferred_driver_id: selectedDriverId ?? undefined,
        family_member_id: selectedFamilyMember?.id,
        passenger_name: selectedFamilyMember?.full_name,
        passenger_phone: selectedFamilyMember?.phone,
        women_driver_preferred: womenDriverPreferred,
        senior_assistance_needed: seniorAssistanceNeeded,
      });

      setStoredCustomerActiveBooking(res.data);
      setActiveBooking(res.data);
      toast.success(
        isShared ? "Shared ride booked!" : "Ride booked!",
        isShared
          ? res.data.driver_id
            ? "Matched with an active shared pool!"
            : "Matching co-riders & nearby drivers."
          : "Searching for nearby drivers."
      );
      setConfirmModalOpen(false);
      resetDraft();
      navigate(`/customer/ride/${res.data.id}`);
    } catch (err) {
      const normalized = handleAppError(err, "BookRide.create");
      toast.error("Booking failed", normalized.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-x-0 top-16 bottom-0 z-10 overflow-hidden bg-zinc-950">
      {/* Full-Screen Background Map with Vignette */}
      <div className="absolute inset-0">
        <RideMap
          pickup={
            pickup
              ? {
                lat: pickup.latitude,
                lng: pickup.longitude,
                label: pickup.label,
              }
              : null
          }
          dropoff={
            dropoff
              ? {
                lat: dropoff.latitude,
                lng: dropoff.longitude,
                label: dropoff.label,
              }
              : null
          }
          routeCoords={route?.polyline ?? route?.geometry}
          distanceKm={route?.distance_km}
          durationMinutes={route?.duration_minutes}
          vignette
          leftPanelOffsetPx={440}
          className="h-full w-full rounded-none border-0"
        />
      </div>

      {/* Floating Booking Modal (Left-Docked so Ride Path Remains Unblocked) */}
      <div className="pointer-events-none relative z-20 flex h-full items-start p-3 sm:p-5">
        <div className="rydr-scroll pointer-events-auto flex max-h-full w-full max-w-[405px] flex-col gap-3 overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0e15]/95 p-4 text-zinc-100 shadow-2xl shadow-black/50 backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div>
              <h1 className="text-base font-semibold uppercase tracking-[0.14em] text-white">
                Book a Ride
              </h1>
              <p className="text-[11px] text-zinc-400">
                Set pickup &amp; destination — route stays visible on map
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPanelCollapsed((prev) => !prev)}
              aria-label={panelCollapsed ? "Expand booking panel" : "Minimize booking panel"}
              className="rounded-lg border border-white/15 bg-white/[0.05] p-1.5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              {panelCollapsed ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronUp className="h-4 w-4" />
              )}
            </button>
          </div>

          {!panelCollapsed && (
            <div className="flex flex-col">
              {/* CARD 1: Route (Pickup & Destination) */}
              {activeStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className="group relative z-10 mx-2 -mb-2 flex items-center justify-between rounded-t-2xl border border-white/15 bg-[#121621]/95 px-4 py-2.5 text-left shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#171c2b] cursor-pointer"
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      1. Route
                      {route && (
                        <span className="font-normal text-zinc-500">
                          &bull; {formatDistance(route.distance_km)} &bull;{" "}
                          {formatDuration(route.duration_minutes)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-white">
                      {pickup?.label || pickupQuery} &rarr; {dropoff?.label || dropoffQuery}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-200 group-hover:border-[#FACC15] group-hover:text-[#FACC15]">
                    Edit
                  </span>
                </button>
              ) : (
                <Card className="relative z-30 border-white/15 bg-[#10141e] shadow-xl">
                  <CardContent className="space-y-3.5 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#FACC15]">
                        Step 1 of 3 &bull; Route
                      </span>
                    </div>
                    <form onSubmit={handleAiPlan} className="space-y-2 rounded-xl border border-[#FACC15]/25 bg-[#FACC15]/[0.05] p-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FACC15]">
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Ride Planner (with Budget)
                      </div>
                      <div className="flex gap-1.5">
                        <Input
                          value={aiPrompt}
                          onChange={(e) => setAiPrompt(e.target.value)}
                          placeholder="e.g. From Railway Station to Model Town under ₹150"
                          className="h-9 text-xs"
                        />
                        <Button type="submit" size="sm" disabled={aiPlanning || !aiPrompt.trim()}>
                          {aiPlanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Plan"}
                        </Button>
                      </div>
                      {aiSummary && (
                        <p
                          className={cn(
                            "text-[11px] leading-relaxed",
                            aiSummary.withinBudget ? "text-emerald-300" : "text-amber-300"
                          )}
                        >
                          {aiSummary.text}
                        </p>
                      )}
                    </form>
                    <div className="space-y-1.5">
                      <Label>Pickup location</Label>
                      <LocationAutocompleteInput
                        value={pickupQuery}
                        onChange={setPickupQuery}
                        onSelect={(loc) => {
                          setPickup(loc);
                          setEstimate(null);
                          setRoute(null);
                          setCategories((prev) =>
                            prev.map((c) => ({ ...c, estimated_fare: undefined }))
                          );
                        }}
                        placeholder="Where should we pick you up?"
                        dotColor="black"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Destination</Label>
                      <LocationAutocompleteInput
                        value={dropoffQuery}
                        onChange={setDropoffQuery}
                        onSelect={(loc) => {
                          setDropoff(loc);
                          setEstimate(null);
                          setRoute(null);
                          setCategories((prev) =>
                            prev.map((c) => ({ ...c, estimated_fare: undefined }))
                          );
                        }}
                        placeholder="Where are you going?"
                        dotColor="emerald"
                      />
                    </div>

                    {savedAddresses.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium text-zinc-400">Saved destinations</p>
                        <div className="flex flex-wrap gap-1.5">
                          {savedAddresses.slice(0, 4).map((addr) => (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => {
                                setDropoff({
                                  label: addr.label,
                                  address: addr.address,
                                  latitude: addr.latitude,
                                  longitude: addr.longitude,
                                });
                                setDropoffQuery(addr.address);
                                setEstimate(null);
                                setRoute(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#FACC15]/50 hover:bg-white/[0.08]"
                            >
                              <MapPin className="h-3 w-3 text-[#FACC15]" />
                              {addr.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {isDistanceExceeded && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-xs text-red-300">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <span>
                          Rides are currently available within{" "}
                          <strong>{MAX_RIDE_DISTANCE_KM} km</strong> only. Please choose a
                          nearby destination.
                        </span>
                      </div>
                    )}

                    {route && (
                      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs">
                        <div>
                          <span className="text-zinc-400">Distance: </span>
                          <span className="font-semibold text-white">
                            {formatDistance(route.distance_km)}
                          </span>
                        </div>
                        <div>
                          <span className="text-zinc-400">ETA: </span>
                          <span className="font-semibold text-white">
                            {formatDuration(route.duration_minutes)}
                          </span>
                        </div>
                      </div>
                    )}

                    <Button
                      type="button"
                      className="w-full"
                      disabled={calculating || !pickup || !dropoff || isDistanceExceeded}
                      onClick={async () => {
                        if (!route) {
                          await handleCalculateRouteAndFare();
                        }
                        setActiveStep(2);
                      }}
                    >
                      {calculating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Calculating route &amp; fares...
                        </>
                      ) : (
                        <>
                          <Navigation className="h-4 w-4" />
                          {route ? "Continue to Vehicles" : "Get Route & Vehicles"}
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* CARD 2: Choose a Vehicle */}
              {activeStep === 3 && selectedCategory && (
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="group relative z-20 mx-1 -mb-2 flex items-center justify-between rounded-t-2xl border border-white/15 bg-[#141926]/95 px-4 py-2.5 text-left shadow-md transition-all hover:-translate-y-0.5 hover:bg-[#192030] cursor-pointer"
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      2. Vehicle
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-white">
                      {selectedCategory.name} &bull;{" "}
                      {selectedCategory.estimated_fare !== undefined
                        ? formatCurrency(selectedCategory.estimated_fare)
                        : "Fare pending"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-200 group-hover:border-[#FACC15] group-hover:text-[#FACC15]">
                    Change
                  </span>
                </button>
              )}

              {activeStep === 2 && (
                <Card className="relative z-30 border-white/15 bg-[#10141e] shadow-xl">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                          Step 2 of 3
                        </p>
                        <CardTitle className="text-base text-white">Choose a Vehicle</CardTitle>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setActiveStep(1)}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="rydr-scroll max-h-[300px] space-y-2.5 overflow-y-auto pr-1.5">
                      {categoriesLoading ? (
                        <div className="space-y-2.5">
                          {[1, 2, 3].map((n) => (
                            <div
                              key={n}
                              className="flex items-center justify-between rounded-xl border border-zinc-200 p-3"
                            >
                              <div className="flex items-center gap-3">
                                <div className="h-11 w-14 animate-pulse rounded-lg bg-zinc-200" />
                                <div className="space-y-2">
                                  <div className="h-4 w-24 animate-pulse rounded bg-zinc-200" />
                                  <div className="h-3 w-32 animate-pulse rounded bg-zinc-100" />
                                </div>
                              </div>
                              <div className="h-5 w-14 animate-pulse rounded bg-zinc-200" />
                            </div>
                          ))}
                        </div>
                      ) : categories.length === 0 ? (
                        <p className="text-sm text-zinc-500">
                          No vehicle options available right now.
                        </p>
                      ) : (
                        categories.map((cat) => {
                          const isSelected = selectedCategory?.id === cat.id;
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setSelectedCategory(cat)}
                              className={cn(
                                "flex w-full items-center justify-between rounded-xl border p-3 text-left transition-all cursor-pointer",
                                isSelected
                                  ? "border-[#FACC15] bg-[#FACC15]/15 ring-1 ring-[#FACC15]"
                                  : "border-white/10 bg-white/[0.03] hover:border-white/25",
                              )}
                            >
                              <div className="flex items-center gap-3">
                                <img
                                  src={cat.image_url || getCategoryImage(cat.name)}
                                  alt={cat.name}
                                  className="h-11 w-14 rounded-lg bg-white/95 object-contain p-1"
                                />
                                <div>
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-semibold text-white">
                                      {cat.name}
                                    </p>
                                    <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                                      <Users className="h-3 w-3" />
                                      {cat.capacity}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-zinc-400">
                                    {cat.eta_minutes ? `${cat.eta_minutes} min away` : "Nearby"}
                                    {cat.description ? ` • ${cat.description}` : ""}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                {calculating ? (
                                  <div className="ml-auto h-5 w-14 animate-pulse rounded-md bg-white/15" />
                                ) : cat.estimated_fare !== undefined ? (
                                  <p className="text-sm font-bold text-white">
                                    {formatCurrency(cat.estimated_fare)}
                                  </p>
                                ) : (
                                  <span className="text-xs font-medium text-zinc-500">
                                    —
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>

                    <Button
                      type="button"
                      className="w-full"
                      disabled={!selectedCategory || calculating}
                      onClick={() => setActiveStep(3)}
                    >
                      Continue to Confirm
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* CARD 3: Promo, Review & Confirm Booking */}
              {activeStep === 3 && (
                <Card className="relative z-30 border-white/15 bg-[#10141e] shadow-xl">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                          Step 3 of 3
                        </p>
                        <CardTitle className="text-base text-white">Review &amp; Book Ride</CardTitle>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setActiveStep(2)}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-sm">
                      <div>
                        <p className="text-xs text-zinc-400">Estimated Fare</p>
                        <p className="text-lg font-bold text-white">
                          {selectedCategory?.estimated_fare !== undefined
                            ? formatCurrency(selectedCategory.estimated_fare)
                            : "—"}
                        </p>
                      </div>
                      {route && (
                        <div className="text-right text-xs text-zinc-400">
                          <p className="font-medium text-white">
                            {formatDistance(route.distance_km)}
                          </p>
                          <p>{formatDuration(route.duration_minutes)}</p>
                        </div>
                      )}
                    </div>

                    {/* Coupon */}
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                        <Input
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          placeholder="Promo code"
                          className="pl-9"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!pickup || !dropoff || calculating || isDistanceExceeded}
                        onClick={() => void handleCalculateRouteAndFare(couponCode)}
                      >
                        Apply
                      </Button>
                    </div>

                    {(estimate?.discount ?? estimate?.discount_amount) ? (
                      <p className="text-xs font-medium text-emerald-400">
                        Coupon applied: -{formatCurrency(estimate?.discount ?? estimate?.discount_amount ?? 0)}
                      </p>
                    ) : null}

                    {/* Choose Nearby Driver (Optional) */}
                    {nearbyDrivers.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-zinc-200">
                            Choose Driver ({nearbyDrivers.length} nearby)
                          </span>
                          {selectedDriverId && (
                            <button
                              type="button"
                              onClick={() => setSelectedDriverId(null)}
                              className="cursor-pointer text-[11px] font-semibold text-[#FACC15]"
                            >
                              Auto-match instead
                            </button>
                          )}
                        </div>
                        <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                          {nearbyDrivers.map((d) => {
                            const active = selectedDriverId === d.id;
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => setSelectedDriverId(active ? null : d.id)}
                                className={cn(
                                  "flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition-colors",
                                  active
                                    ? "border-[#FACC15] bg-[#FACC15]/15"
                                    : "border-white/10 bg-zinc-950/50 hover:border-white/25"
                                )}
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-semibold text-white">
                                    {d.name} · ★ {d.rating.toFixed(1)}
                                  </p>
                                  <p className="truncate text-[11px] text-zinc-400">
                                    {d.vehicle_model || "Cab"} ({d.vehicle_plate || "Verified"}) ·{" "}
                                    {d.completed_rides} rides
                                  </p>
                                </div>
                                <div className="ml-2 shrink-0 text-right">
                                  <p className="font-bold text-[#FACC15]">{d.eta_minutes} min</p>
                                  <p className="text-[10px] text-zinc-400">{d.distance_km.toFixed(1)} km</p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Booking For (Family & Safety Preferences) */}
                    <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                          Booking For &amp; Safety
                        </span>
                        {familyMembers.length === 0 && !isGuest && (
                          <button
                            type="button"
                            onClick={() => navigate("/customer/family-safety")}
                            className="cursor-pointer text-[11px] font-semibold text-[#FACC15] hover:underline"
                          >
                            + Add Family
                          </button>
                        )}
                      </div>
                      {familyMembers.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFamilyMemberId(null);
                              setWomenDriverPreferred(false);
                              setSeniorAssistanceNeeded(false);
                            }}
                            className={cn(
                              "cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                              selectedFamilyMemberId === null
                                ? "bg-[#FACC15] text-zinc-950"
                                : "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
                            )}
                          >
                            Myself
                          </button>
                          {familyMembers.map((m) => {
                            const active = selectedFamilyMemberId === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setSelectedFamilyMemberId(m.id);
                                  setWomenDriverPreferred(Boolean(m.women_driver_preferred));
                                  setSeniorAssistanceNeeded(
                                    Boolean(m.assistance_needed || m.relationship_type === "parent")
                                  );
                                }}
                                className={cn(
                                  "cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                                  active
                                    ? "bg-[#FACC15] text-zinc-950"
                                    : "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
                                )}
                              >
                                {m.full_name} ({m.relationship_type})
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setWomenDriverPreferred((v) => !v)}
                          className={cn(
                            "cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                            womenDriverPreferred
                              ? "border-pink-400/50 bg-pink-500/20 text-pink-200"
                              : "border-white/10 bg-white/[0.04] text-zinc-400"
                          )}
                        >
                          Women Driver Pref
                        </button>
                        <button
                          type="button"
                          onClick={() => setSeniorAssistanceNeeded((v) => !v)}
                          className={cn(
                            "cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                            seniorAssistanceNeeded
                              ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                              : "border-white/10 bg-white/[0.04] text-zinc-400"
                          )}
                        >
                          Senior Assistance
                        </button>
                      </div>
                    </div>

                    {/* Booking For (Family & Safety Preferences) */}
                    <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                          <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                          Booking For &amp; Safety
                        </span>
                        {familyMembers.length === 0 && !isGuest && (
                          <button
                            type="button"
                            onClick={() => navigate("/customer/family-safety")}
                            className="cursor-pointer text-[11px] font-semibold text-[#FACC15] hover:underline"
                          >
                            + Add Family
                          </button>
                        )}
                      </div>
                      {familyMembers.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFamilyMemberId(null);
                              setWomenDriverPreferred(false);
                              setSeniorAssistanceNeeded(false);
                            }}
                            className={cn(
                              "cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                              selectedFamilyMemberId === null
                                ? "bg-[#FACC15] text-zinc-950"
                                : "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
                            )}
                          >
                            Myself
                          </button>
                          {familyMembers.map((m) => {
                            const active = selectedFamilyMemberId === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setSelectedFamilyMemberId(m.id);
                                  setWomenDriverPreferred(Boolean(m.women_driver_preferred));
                                  setSeniorAssistanceNeeded(
                                    Boolean(m.senior_assistance_needed || m.relation === "parent")
                                  );
                                }}
                                className={cn(
                                  "cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                                  active
                                    ? "bg-[#FACC15] text-zinc-950"
                                    : "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
                                )}
                              >
                                {m.full_name} ({m.relation})
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setWomenDriverPreferred((v) => !v)}
                          className={cn(
                            "cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                            womenDriverPreferred
                              ? "border-pink-400/50 bg-pink-500/20 text-pink-200"
                              : "border-white/10 bg-white/[0.04] text-zinc-400"
                          )}
                        >
                          Women Driver Pref
                        </button>
                        <button
                          type="button"
                          onClick={() => setSeniorAssistanceNeeded((v) => !v)}
                          className={cn(
                            "cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                            seniorAssistanceNeeded
                              ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                              : "border-white/10 bg-white/[0.04] text-zinc-400"
                          )}
                        >
                          Senior Assistance
                        </button>
                      </div>
                    </div>

                    {/* Shared Ride / Fare Splitting */}
                    <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                          <Users className="h-3.5 w-3.5 text-[#FACC15]" />
                          Ride Mode &amp; Fare Split
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setIsShared(false)}
                            className={cn(
                              "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                              !isShared ? "bg-[#FACC15] text-zinc-950" : "bg-white/[0.06] text-zinc-300"
                            )}
                          >
                            Solo
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsShared(true)}
                            className={cn(
                              "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                              isShared ? "bg-emerald-400 text-zinc-950" : "bg-white/[0.06] text-zinc-300"
                            )}
                          >
                            Share &amp; Split
                          </button>
                        </div>
                      </div>

                      {isShared && (
                        <div className="space-y-2 border-t border-white/10 pt-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-zinc-400">Split method</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSplitMode("equal")}
                                className={cn(
                                  "rounded-md px-2 py-1 text-[11px] font-semibold",
                                  splitMode === "equal"
                                    ? "bg-[#FACC15] text-zinc-950"
                                    : "bg-white/[0.06] text-zinc-300"
                                )}
                              >
                                Equal Split
                              </button>
                              <button
                                type="button"
                                onClick={() => setSplitMode("distance_proportional")}
                                className={cn(
                                  "rounded-md px-2 py-1 text-[11px] font-semibold",
                                  splitMode === "distance_proportional"
                                    ? "bg-[#FACC15] text-zinc-950"
                                    : "bg-white/[0.06] text-zinc-300"
                                )}
                              >
                                By Distance
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-zinc-400">Seats</span>
                            <div className="flex gap-1.5">
                              {[1, 2].map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => setSeatsBooked(s)}
                                  className={cn(
                                    "rounded-md px-2.5 py-1 text-[11px] font-semibold",
                                    seatsBooked === s
                                      ? "bg-[#FACC15] text-zinc-950"
                                      : "bg-white/[0.06] text-zinc-300"
                                  )}
                                >
                                  {s} {s === 1 ? "Seat" : "Seats"}
                                </button>
                              ))}
                            </div>
                          </div>

                          {loadingSharedPreview ? (
                            <p className="text-[11px] text-zinc-400">Calculating shared split...</p>
                          ) : sharedPreview ? (
                            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="text-zinc-300">Est. Shared Fare</span>
                                <span className="font-bold text-emerald-300">
                                  ₹{sharedPreview.estimated_shared_fare.toFixed(0)}{" "}
                                  <span className="text-[11px] font-normal text-zinc-400 line-through">
                                    ₹{sharedPreview.solo_fare.toFixed(0)}
                                  </span>
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-emerald-200/90">
                                Save ~₹{sharedPreview.estimated_savings.toFixed(0)} ({sharedPreview.savings_percent}%) when matched.
                              </p>
                              {sharedPreview.matching_pool_found && (
                                <p className="mt-1 font-semibold text-emerald-300">
                                  Active pool #{sharedPreview.matching_group_id} nearby ({sharedPreview.current_pool_riders} rider) — instant match!
                                </p>
                              )}
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>

                    {/* Ride Scheduling & Payment Preference */}
                    <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                          <CalendarClock className="h-3.5 w-3.5 text-[#FACC15]" />
                          Schedule
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setIsScheduled(false)}
                            className={cn(
                              "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                              !isScheduled ? "bg-[#FACC15] text-zinc-950" : "bg-white/[0.06] text-zinc-300"
                            )}
                          >
                            Ride Now
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsScheduled(true)}
                            className={cn(
                              "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                              isScheduled ? "bg-[#FACC15] text-zinc-950" : "bg-white/[0.06] text-zinc-300"
                            )}
                          >
                            Schedule
                          </button>
                        </div>
                      </div>
                      {isScheduled && (
                        <Input
                          type="datetime-local"
                          value={scheduledAt}
                          onChange={(e) => setScheduledAt(e.target.value)}
                          className="h-8 text-xs"
                        />
                      )}
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-medium text-zinc-300">Payment</span>
                        <div className="flex gap-1.5">
                          {(["cash", "wallet", "razorpay"] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setPaymentMethod(m)}
                              className={cn(
                                "rounded-md px-2 py-1 text-[11px] font-semibold capitalize transition-colors",
                                paymentMethod === m
                                  ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                                  : "bg-white/[0.06] text-zinc-400"
                              )}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {isDemo && (
                      <div className="flex flex-col gap-2 rounded-xl border border-yellow-400/35 bg-yellow-400/10 p-3 text-xs text-zinc-200 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                          <span>
                            You are in <strong className="text-white">Demo Mode</strong>. Sign up to book a real ride.
                          </span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          className="shrink-0"
                          onClick={handleRequireSignup}
                        >
                          Sign Up
                        </Button>
                      </div>
                    )}

                    {activeBooking && (
                      <div className="flex flex-col gap-2 rounded-xl border border-yellow-400/35 bg-yellow-400/10 p-3 text-xs text-zinc-200">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                          <span>
                            Active booking{" "}
                            <strong className="text-white">#{String(activeBooking.id).slice(0, 8)}</strong> (
                            <span className="capitalize text-white">
                              {activeBooking.status.replace(/_/g, " ")}
                            </span>
                            ) is in progress.
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/customer/ride/${activeBooking.id}`)}
                          >
                            View Ride
                          </Button>
                          {activeBooking.status !== "in_progress" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              onClick={async () => {
                                try {
                                  await bookingService.cancel(activeBooking.id);
                                  setActiveBooking(null);
                                  setStoredCustomerActiveBooking(null);
                                  toast.info("Active booking cancelled");
                                } catch (err) {
                                  toast.error(
                                    "Could not cancel",
                                    handleAppError(err, "BookRide.cancelActive").message
                                  );
                                }
                              }}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </div>
                    )}

                    <Button
                      type="button"
                      size="lg"
                      className="w-full"
                      disabled={
                        submitting ||
                        !pickup ||
                        !dropoff ||
                        !selectedCategory ||
                        isDistanceExceeded ||
                        Boolean(activeBooking)
                      }
                      onClick={() => {
                        if (isDemo) {
                          handleRequireSignup();
                          return;
                        }
                        if (activeBooking) {
                          toast.error(
                            "Active ride in progress",
                            "Complete or cancel your current ride before booking another.",
                          );
                          return;
                        }
                        setConfirmModalOpen(true);
                      }}
                    >
                      {isDemo
                        ? "Sign Up to Book Ride"
                        : activeBooking
                          ? "Active Ride in Progress"
                          : "Confirm & Book Ride"}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={confirmModalOpen}
        onOpenChange={setConfirmModalOpen}
        title="Confirm your ride"
        description="Review your trip summary before requesting a driver."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setConfirmModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmBooking()}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Requesting driver...
                </>
              ) : (
                "Request Ride Now"
              )}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <div className="space-y-2.5 rounded-xl bg-white/[0.04] p-3.5">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-white" />
              <div>
                <p className="text-xs text-zinc-400">Pickup</p>
                <p className="font-medium text-white">
                  {pickup?.address || pickup?.label}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="text-xs text-zinc-400">Destination</p>
                <p className="font-medium text-white">
                  {dropoff?.address || dropoff?.label}
                </p>
              </div>
            </div>
          </div>

          {selectedCategory && (
            <div className="flex items-center justify-between rounded-xl border border-white/10 p-3.5">
              <div>
                <p className="font-semibold text-white">
                  {selectedCategory.name}
                </p>
                <p className="text-xs text-zinc-400">
                  {route
                    ? `${formatDistance(route.distance_km)} • ${formatDuration(route.duration_minutes)}`
                    : selectedCategory.description}
                </p>
              </div>
              <p className="text-base font-bold text-white">
                {formatCurrency(
                  selectedCategory.estimated_fare ?? selectedCategory.base_fare,
                )}
              </p>
            </div>
          )}

          {estimate?.discount_amount ? (
            <p className="text-xs font-medium text-emerald-400">
              Promo discount applied: -
              {formatCurrency(estimate.discount_amount)}
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={guestLoginOpen}
        onOpenChange={setGuestLoginOpen}
        title="Sign in to confirm your ride"
        description="Your pickup, destination, and selected vehicle are saved."
      >
        <LoginForm
          role="customer"
          submitLabel="Sign in & Confirm Ride"
          forgotPasswordPath="/customer/forgot-password"
          hideGuestExplore
          onSuccess={() => {
            setGuestLoginOpen(false);
            setConfirmModalOpen(true);
          }}
        />
      </Modal>
    </div>
  );
}
