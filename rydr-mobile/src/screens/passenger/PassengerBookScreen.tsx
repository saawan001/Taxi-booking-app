import { useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeRideMap } from "../../components/NativeRideMap";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { useKeyboardInset } from "../../hooks/useKeyboardInset";
import { getApiErrorMessage } from "../../services/api";
import { bookingApi, driverApi, familyApi, locationApi, userApi } from "../../services/endpoints";
import { playNotificationTone } from "../../services/notificationSound";
import { useAuthStore } from "../../store/authStore";
import { useBookingStore } from "../../store/bookingStore";
import { useT } from "../../store/languageStore";
import type { FamilyMember, PlaceSuggestion, SavedAddress, SharedFarePreviewResponse } from "../../types";
import { AuthScreen } from "../auth/AuthScreen";

interface PassengerBookScreenProps {
  onBookingCreated: (bookingId: number) => void;
}

export function PassengerBookScreen({ onBookingCreated }: PassengerBookScreenProps) {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isGuest = !user || !accessToken;

  const {
    pickup,
    dropoff,
    route,
    estimates,
    selectedCategoryId,
    couponCode,
    paymentMethod,
    selectedFamilyMember,
    setPickup,
    setDropoff,
    setRoute,
    setEstimates,
    setSelectedCategoryId,
    setCouponCode,
    setPaymentMethod,
    setSelectedFamilyMember,
    resetDraft,
  } = useBookingStore();

  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [pickupQuery, setPickupQuery] = useState(pickup?.address ?? "");
  const [dropoffQuery, setDropoffQuery] = useState(dropoff?.address ?? "");
  const [activeField, setActiveField] = useState<"pickup" | "dropoff" | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [calculating, setCalculating] = useState(false);
  const [locating, setLocating] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [splitMode, setSplitMode] = useState<"equal" | "distance_proportional">("equal");
  const [seatsBooked, setSeatsBooked] = useState<number>(1);
  const [sharedPreview, setSharedPreview] = useState<SharedFarePreviewResponse | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [savedPlaces, setSavedPlaces] = useState<SavedAddress[]>([]);
  const [womenDriverPref, setWomenDriverPref] = useState(false);
  const [seniorAssist, setSeniorAssist] = useState(false);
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

  useEffect(() => {
    if (!pickup) {
      setNearbyDrivers([]);
      setSelectedDriverId(null);
      return;
    }
    let cancelled = false;
    driverApi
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
    if (isGuest) return;
    void Promise.all([familyApi.getMembers(), userApi.getAddresses()])
      .then(([mRes, aRes]) => {
        setFamilyMembers(Array.isArray(mRes.data) ? mRes.data : []);
        setSavedPlaces(Array.isArray(aRes.data) ? aRes.data : []);
      })
      .catch(() => {});
  }, [isGuest]);

  useEffect(() => {
    if (selectedFamilyMember) {
      setWomenDriverPref(selectedFamilyMember.women_driver_preferred);
      setSeniorAssist(selectedFamilyMember.assistance_needed);
    }
  }, [selectedFamilyMember]);

  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const t = useT();
  const { containerRef, keyboardOverlap, isKeyboardVisible } = useKeyboardInset();
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchSeqRef = useRef(0);
  const sectionYRef = useRef<{ ai: number; inputs: number; dropoff: number; promo: number }>({
    ai: 0,
    inputs: 0,
    dropoff: 0,
    promo: 0,
  });

  const scrollToY = (y: number) => {
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 10), animated: true });
    }, 120);
  };

  useEffect(() => {
    if (!isShared || !pickup || !dropoff || !selectedCategoryId) {
      setSharedPreview(null);
      return;
    }
    let cancelled = false;
    bookingApi
      .previewShared({
        pickup_latitude: pickup.latitude,
        pickup_longitude: pickup.longitude,
        dropoff_latitude: dropoff.latitude,
        dropoff_longitude: dropoff.longitude,
        vehicle_category_id: selectedCategoryId,
        coupon_code: couponCode || null,
        split_mode: splitMode,
        seats_booked: seatsBooked,
      })
      .then((res) => {
        if (!cancelled) setSharedPreview(res.data);
      })
      .catch(() => {
        if (!cancelled) setSharedPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isShared, pickup, dropoff, selectedCategoryId, couponCode, splitMode, seatsBooked]);

  const detectCurrentPickup = async (manualTrigger = false) => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        if (manualTrigger) {
          Alert.alert(
            "Location permission needed",
            "Please allow location access in your device settings to auto-detect pickup."
          );
        }
        return;
      }

      let pos = await Location.getLastKnownPositionAsync({});
      if (!pos) {
        pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
      }
      const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setUserCoords(coords);

      if (manualTrigger || !pickup) {
        const rev = await locationApi.reverse(coords.latitude, coords.longitude);
        setPickup(rev);
        setPickupQuery(rev.address);
        if (dropoff) {
          await computeRouteAndFares(rev, dropoff);
        }
      }
    } catch {
      if (manualTrigger) {
        Alert.alert("Location unavailable", "Could not detect your GPS location right now.");
      }
    } finally {
      setLocating(false);
    }
  };

  useEffect(() => {
    void detectCurrentPickup(false);
  }, []);

  const searchPlaces = (text: string, field: "pickup" | "dropoff") => {
    if (field === "pickup") setPickupQuery(text);
    else setDropoffQuery(text);
    setActiveField(field);

    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    const trimmed = text.trim();
    if (trimmed.length < 2) {
      searchSeqRef.current += 1;
      setSuggestions([]);
      return;
    }

    const seq = ++searchSeqRef.current;
    searchTimerRef.current = setTimeout(async () => {
      try {
        const list = await locationApi.autocomplete(trimmed);
        if (seq === searchSeqRef.current) {
          setSuggestions(list);
        }
      } catch {
        if (seq === searchSeqRef.current) {
          setSuggestions([]);
        }
      }
    }, 280);
  };

  const handleSelectPlace = async (place: PlaceSuggestion) => {
    const target = activeField;
    setSuggestions([]);
    setActiveField(null);
    const nextPickup = target === "pickup" ? place : pickup;
    const nextDropoff = target === "dropoff" ? place : dropoff;
    if (target === "pickup") {
      setPickup(place);
      setPickupQuery(place.address);
    } else {
      setDropoff(place);
      setDropoffQuery(place.address);
    }
    if (nextPickup && nextDropoff) {
      await computeRouteAndFares(nextPickup, nextDropoff);
    }
  };

  const computeRouteAndFares = async (p: PlaceSuggestion, d: PlaceSuggestion, promo?: string) => {
    setCalculating(true);
    try {
      const [routeRes, estRes] = await Promise.all([
        locationApi.calculateRoute({
          pickup_latitude: p.latitude,
          pickup_longitude: p.longitude,
          dropoff_latitude: d.latitude,
          dropoff_longitude: d.longitude,
        }),
        bookingApi.estimateAll({
          pickup_latitude: p.latitude,
          pickup_longitude: p.longitude,
          dropoff_latitude: d.latitude,
          dropoff_longitude: d.longitude,
          coupon_code: (promo ?? couponCode) || null,
        }),
      ]);
      setRoute(routeRes.data);
      const list = estRes.data?.estimates ?? [];
      setEstimates(list);
      if (list.length > 0 && !selectedCategoryId) {
        setSelectedCategoryId(list[0].vehicle_category.id);
      }
    } catch (err) {
      Alert.alert("Route error", getApiErrorMessage(err));
    } finally {
      setCalculating(false);
    }
  };

  const handleAiPlan = async () => {
    if (!aiPrompt.trim()) return;
    if (isGuest) {
      setAuthModalOpen(true);
      return;
    }
    setAiLoading(true);
    setAiSummary(null);
    try {
      const res = await bookingApi.aiPlanRide({
        prompt: aiPrompt.trim(),
        pickup_latitude: pickup?.latitude,
        pickup_longitude: pickup?.longitude,
        pickup_address: pickup?.address,
      });
      const plan = res.data;
      setAiSummary(plan.summary);
      if (plan.needs_clarification || !plan.pickup || !plan.dropoff) return;
      setPickup(plan.pickup);
      setPickupQuery(plan.pickup.address);
      setDropoff(plan.dropoff);
      setDropoffQuery(plan.dropoff.address);
      setEstimates(plan.options);
      if (plan.recommended_category) {
        setSelectedCategoryId(plan.recommended_category.vehicle_category.id);
      }
      const routeRes = await locationApi.calculateRoute({
        pickup_latitude: plan.pickup.latitude,
        pickup_longitude: plan.pickup.longitude,
        dropoff_latitude: plan.dropoff.latitude,
        dropoff_longitude: plan.dropoff.longitude,
      });
      setRoute(routeRes.data);
    } catch (err) {
      Alert.alert("AI Planner", getApiErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  const handleConfirmBooking = async () => {
    if (!pickup || !dropoff || !selectedCategoryId) {
      Alert.alert("Incomplete ride", "Select pickup, destination, and a vehicle.");
      return;
    }
    if (isGuest) {
      setAuthModalOpen(true);
      return;
    }
    setBookingLoading(true);
    try {
      const res = await bookingApi.create({
        pickup_address: pickup.address,
        pickup_latitude: pickup.latitude,
        pickup_longitude: pickup.longitude,
        dropoff_address: dropoff.address,
        dropoff_latitude: dropoff.latitude,
        dropoff_longitude: dropoff.longitude,
        vehicle_category_id: selectedCategoryId,
        coupon_code: couponCode || null,
        preferred_payment_method: paymentMethod,
        is_shared: isShared,
        fare_split_mode: splitMode,
        seats_booked: isShared ? seatsBooked : 1,
        family_member_id: selectedFamilyMember?.id ?? null,
        passenger_name: selectedFamilyMember?.full_name ?? null,
        passenger_phone: selectedFamilyMember?.phone ?? null,
        women_driver_preferred: womenDriverPref,
        senior_assistance_needed: seniorAssist,
        preferred_driver_id: selectedDriverId,
      });
      resetDraft();
      void playNotificationTone("booking_confirmed");
      onBookingCreated(res.data.id);
    } catch (err) {
      Alert.alert("Booking failed", getApiErrorMessage(err));
    } finally {
      setBookingLoading(false);
    }
  };

  const selectedEstimate = estimates.find((e) => e.vehicle_category.id === selectedCategoryId);

  const sheetMaxHeight = isKeyboardVisible
    ? Math.max(250, windowHeight * 0.72)
    : Math.max(300, windowHeight * 0.56);

  return (
    <View ref={containerRef} style={[styles.root, { paddingBottom: keyboardOverlap }]}>
      <View style={[styles.mapWrap, { minHeight: isKeyboardVisible ? 96 : 180 }]}>
        <NativeRideMap
          pickup={pickup ? { latitude: pickup.latitude, longitude: pickup.longitude, title: pickup.label } : null}
          dropoff={dropoff ? { latitude: dropoff.latitude, longitude: dropoff.longitude, title: dropoff.label } : null}
          polyline={route?.polyline}
          userLocation={userCoords}
        />

        {isGuest && (
          <TouchableOpacity
            style={[styles.guestPill, { top: Math.max(insets.top + 8, 42) }]}
            onPress={() => setAuthModalOpen(true)}
          >
            <Ionicons name="person-circle" size={16} color={COLORS.primary} />
            <Text style={styles.guestPillText}>{t.guestSignInPill}</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={[styles.sheet, { maxHeight: sheetMaxHeight }]}>
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          contentContainerStyle={styles.sheetContent}
        >
          <View
            style={styles.aiBox}
            onLayout={(e) => {
              sectionYRef.current.ai = e.nativeEvent.layout.y;
            }}
          >
            <TextInput
              style={styles.aiInput}
              placeholder={t.aiPlaceholder}
              placeholderTextColor={COLORS.textDim}
              value={aiPrompt}
              onChangeText={setAiPrompt}
              onFocus={() => scrollToY(sectionYRef.current.ai)}
            />
            <TouchableOpacity style={styles.aiBtn} onPress={handleAiPlan} disabled={aiLoading}>
              {aiLoading ? (
                <ActivityIndicator size="small" color={COLORS.primaryText} />
              ) : (
                <Ionicons name="sparkles" size={16} color={COLORS.primaryText} />
              )}
            </TouchableOpacity>
          </View>
          {aiSummary && <Text style={styles.aiSummary}>{aiSummary}</Text>}

          {!isGuest && (familyMembers.length > 0 || savedPlaces.length > 0) && (
            <View style={{ gap: 6, marginBottom: 8 }}>
              {familyMembers.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <TouchableOpacity
                    style={[styles.chipPill, !selectedFamilyMember && styles.chipPillActive]}
                    onPress={() => {
                      setSelectedFamilyMember(null);
                      setWomenDriverPref(false);
                      setSeniorAssist(false);
                    }}
                  >
                    <Text style={[styles.chipText, !selectedFamilyMember && styles.chipTextActive]}>
                      For Myself
                    </Text>
                  </TouchableOpacity>
                  {familyMembers.map((m) => {
                    const active = selectedFamilyMember?.id === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[styles.chipPill, active && styles.chipPillActive]}
                        onPress={() => setSelectedFamilyMember(m)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {m.full_name} ({m.relationship_type})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {savedPlaces.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {savedPlaces.map((sp) => (
                    <TouchableOpacity
                      key={sp.id}
                      style={styles.placeChip}
                      onPress={() => {
                        const place: PlaceSuggestion = {
                          label: sp.label,
                          address: sp.address,
                          latitude: sp.latitude,
                          longitude: sp.longitude,
                        };
                        setDropoff(place);
                        setDropoffQuery(sp.address);
                        if (pickup) void computeRouteAndFares(pickup, place);
                      }}
                    >
                      <Ionicons name="bookmark" size={11} color={COLORS.primary} />
                      <Text style={styles.placeChipText}>{sp.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          )}

          <View
            style={styles.inputsWrap}
            onLayout={(e) => {
              sectionYRef.current.inputs = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.inputRow}>
              <View style={[styles.dot, { backgroundColor: COLORS.primary }]} />
              <TextInput
                style={styles.locInput}
                placeholder={t.pickupPlaceholder}
                placeholderTextColor={COLORS.textDim}
                value={pickupQuery}
                onChangeText={(t) => void searchPlaces(t, "pickup")}
                onFocus={() => {
                  setActiveField("pickup");
                  scrollToY(sectionYRef.current.inputs);
                }}
              />
              <TouchableOpacity
                style={styles.locateBtn}
                onPress={() => void detectCurrentPickup(true)}
                disabled={locating}
              >
                {locating ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <Ionicons name="locate" size={18} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            </View>
            <View
              style={styles.inputRow}
              onLayout={(e) => {
                sectionYRef.current.dropoff = e.nativeEvent.layout.y;
              }}
            >
              <View style={[styles.dot, { backgroundColor: COLORS.success }]} />
              <TextInput
                style={styles.locInput}
                placeholder={t.dropoffPlaceholder}
                placeholderTextColor={COLORS.textDim}
                value={dropoffQuery}
                onChangeText={(t) => void searchPlaces(t, "dropoff")}
                onFocus={() => {
                  setActiveField("dropoff");
                  scrollToY(sectionYRef.current.inputs + sectionYRef.current.dropoff);
                }}
              />
            </View>
          </View>

          {suggestions.length > 0 && (
            <View style={styles.suggestionsBox}>
              {suggestions.map((s, idx) => (
                <TouchableOpacity
                  key={`${s.label}-${idx}`}
                  style={styles.suggestionItem}
                  onPress={() => void handleSelectPlace(s)}
                >
                  <Ionicons name="location-outline" size={16} color={COLORS.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.suggestionTitle} numberOfLines={1}>
                      {s.label}
                    </Text>
                    <Text style={styles.suggestionSub} numberOfLines={1}>
                      {s.address}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {calculating && (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={COLORS.primary} />
              <Text style={styles.loadingText}>{t.calculatingRoute}</Text>
            </View>
          )}

          {estimates.length > 0 && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
                {estimates.map((est) => {
                  const selected = est.vehicle_category.id === selectedCategoryId;
                  return (
                    <TouchableOpacity
                      key={est.vehicle_category.id}
                      style={[styles.catCard, selected && styles.catCardSelected]}
                      onPress={() => setSelectedCategoryId(est.vehicle_category.id)}
                    >
                      <Ionicons
                        name="car-outline"
                        size={20}
                        color={selected ? COLORS.primaryText : COLORS.primary}
                      />
                      <Text style={[styles.catName, selected && { color: COLORS.primaryText }]}>
                        {est.vehicle_category.name}
                      </Text>
                      <Text style={[styles.catFare, selected && { color: COLORS.primaryText }]}>
                        ₹{est.final_fare.toFixed(0)}
                      </Text>
                      <Text style={[styles.catMeta, selected && { color: "rgba(9,9,11,0.75)" }]}>
                        {est.duration_minutes} min · {est.vehicle_category.capacity} seats
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {nearbyDrivers.length > 0 && (
                <View style={styles.driverSection}>
                  <View style={styles.shareHeaderRow}>
                    <Text style={styles.shareTitle}>
                      Choose Driver ({nearbyDrivers.length} nearby)
                    </Text>
                    {selectedDriverId !== null && (
                      <TouchableOpacity onPress={() => setSelectedDriverId(null)}>
                        <Text style={styles.autoMatchText}>Auto-Match</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {nearbyDrivers.map((d) => {
                      const active = selectedDriverId === d.id;
                      return (
                        <TouchableOpacity
                          key={d.id}
                          style={[styles.driverCard, active && styles.driverCardActive]}
                          onPress={() => setSelectedDriverId(active ? null : d.id)}
                        >
                          <Text
                            style={[styles.driverName, active && { color: COLORS.primaryText }]}
                            numberOfLines={1}
                          >
                            {d.name} · ★ {d.rating.toFixed(1)}
                          </Text>
                          <Text
                            style={[
                              styles.driverMeta,
                              active && { color: "rgba(9,9,11,0.8)" },
                            ]}
                            numberOfLines={1}
                          >
                            {d.vehicle_model || "Cab"} · {d.completed_rides} rides
                          </Text>
                          <Text
                            style={[styles.driverEta, active && { color: COLORS.primaryText }]}
                          >
                            {d.eta_minutes} min away · {d.distance_km.toFixed(1)} km
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <View style={styles.shareCard}>
                <View style={styles.shareHeaderRow}>
                  <View style={styles.shareTitleRow}>
                    <Ionicons name="people" size={15} color={COLORS.primary} />
                    <Text style={styles.shareTitle}>{t.rideModeTitle}</Text>
                  </View>
                  <View style={styles.shareToggleRow}>
                    <TouchableOpacity
                      style={[styles.sharePill, !isShared && styles.sharePillActive]}
                      onPress={() => setIsShared(false)}
                    >
                      <Text style={[styles.sharePillText, !isShared && styles.sharePillTextActive]}>
                        {t.soloMode}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.sharePill, isShared && styles.sharePillGreen]}
                      onPress={() => setIsShared(true)}
                    >
                      <Text style={[styles.sharePillText, isShared && styles.sharePillTextActive]}>
                        {t.shareMode}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {isShared && (
                  <View style={styles.shareBody}>
                    <View style={styles.shareSubRow}>
                      <Text style={styles.shareLabel}>Split</Text>
                      <View style={styles.shareToggleRow}>
                        <TouchableOpacity
                          style={[styles.sharePill, splitMode === "equal" && styles.sharePillActive]}
                          onPress={() => setSplitMode("equal")}
                        >
                          <Text
                            style={[
                              styles.sharePillText,
                              splitMode === "equal" && styles.sharePillTextActive,
                            ]}
                          >
                            Equal
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[
                            styles.sharePill,
                            splitMode === "distance_proportional" && styles.sharePillActive,
                          ]}
                          onPress={() => setSplitMode("distance_proportional")}
                        >
                          <Text
                            style={[
                              styles.sharePillText,
                              splitMode === "distance_proportional" && styles.sharePillTextActive,
                            ]}
                          >
                            By Distance
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.shareSubRow}>
                      <Text style={styles.shareLabel}>Seats</Text>
                      <View style={styles.shareToggleRow}>
                        {[1, 2].map((s) => (
                          <TouchableOpacity
                            key={s}
                            style={[styles.sharePill, seatsBooked === s && styles.sharePillActive]}
                            onPress={() => setSeatsBooked(s)}
                          >
                            <Text
                              style={[
                                styles.sharePillText,
                                seatsBooked === s && styles.sharePillTextActive,
                              ]}
                            >
                              {s} {s === 1 ? "Seat" : "Seats"}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>

                    {sharedPreview && (
                      <View style={styles.sharePreviewBox}>
                        <Text style={styles.sharePreviewFare}>
                          Est. Split: ₹{sharedPreview.estimated_shared_fare.toFixed(0)} (Solo ₹
                          {sharedPreview.solo_fare.toFixed(0)} · Save {sharedPreview.savings_percent}%)
                        </Text>
                        {sharedPreview.matching_pool_found && (
                          <Text style={styles.shareMatchText}>
                            Active Pool #{sharedPreview.matching_group_id} nearby (
                            {sharedPreview.current_pool_riders} rider) — instant match!
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                )}
              </View>

              <View style={styles.safetyRow}>
                <TouchableOpacity
                  style={[styles.safetyChip, womenDriverPref && styles.safetyChipActive]}
                  onPress={() => setWomenDriverPref((v) => !v)}
                >
                  <Ionicons
                    name="shield-checkmark"
                    size={13}
                    color={womenDriverPref ? COLORS.primaryText : COLORS.primary}
                  />
                  <Text style={[styles.safetyChipText, womenDriverPref && { color: COLORS.primaryText }]}>
                    Women Driver Pref
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.safetyChip, seniorAssist && styles.safetyChipActive]}
                  onPress={() => setSeniorAssist((v) => !v)}
                >
                  <Ionicons
                    name="heart"
                    size={13}
                    color={seniorAssist ? COLORS.primaryText : COLORS.success}
                  />
                  <Text style={[styles.safetyChipText, seniorAssist && { color: COLORS.primaryText }]}>
                    Senior Assistance
                  </Text>
                </TouchableOpacity>
              </View>

              <View
                style={styles.payRow}
                onLayout={(e) => {
                  sectionYRef.current.promo = e.nativeEvent.layout.y;
                }}
              >
                {(["cash", "wallet"] as const).map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setPaymentMethod(m)}
                    style={[styles.payPill, paymentMethod === m && styles.payPillActive]}
                  >
                    <Text style={[styles.payText, paymentMethod === m && styles.payTextActive]}>
                      {m.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TextInput
                  style={styles.promoInput}
                  placeholder="Promo"
                  placeholderTextColor={COLORS.textDim}
                  autoCapitalize="characters"
                  value={couponCode}
                  onChangeText={setCouponCode}
                  onFocus={() => scrollToY(sectionYRef.current.promo)}
                  onSubmitEditing={() => pickup && dropoff && void computeRouteAndFares(pickup, dropoff, couponCode)}
                />
              </View>

              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={handleConfirmBooking}
                disabled={bookingLoading}
              >
                {bookingLoading ? (
                  <ActivityIndicator color={COLORS.primaryText} />
                ) : (
                  <Text style={styles.confirmText}>
                    {isGuest
                      ? `${t.signInToBook} · ₹${selectedEstimate?.final_fare.toFixed(0) ?? ""}`
                      : `${t.confirmRide} ${selectedEstimate?.vehicle_category.name ?? ""} · ₹${selectedEstimate?.final_fare.toFixed(0) ?? ""}`}
                  </Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </View>

      <Modal visible={authModalOpen} animationType="slide" onRequestClose={() => setAuthModalOpen(false)}>
        <AuthScreen
          role="customer"
          onBack={() => setAuthModalOpen(false)}
          onSuccess={() => setAuthModalOpen(false)}
        />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  mapWrap: { flex: 1, position: "relative" },
  guestPill: {
    position: "absolute",
    top: 48,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(17, 21, 32, 0.92)",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  guestPillText: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
  sheet: {
    marginTop: -18,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  sheetContent: {
    paddingBottom: SPACING.md,
  },
  aiBox: { flexDirection: "row", gap: 8, marginBottom: 10 },
  aiInput: {
    flex: 1,
    height: 40,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "rgba(250, 204, 21, 0.3)",
    paddingHorizontal: 12,
    color: COLORS.text,
    fontSize: 12,
  },
  aiBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  aiSummary: { fontSize: 12, color: COLORS.success, marginBottom: 10 },
  inputsWrap: { gap: 8 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    height: 44,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  locInput: { flex: 1, color: COLORS.text, fontSize: 14 },
  locateBtn: { padding: 4, alignItems: "center", justifyContent: "center" },
  suggestionsBox: {
    marginTop: 8,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  suggestionItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  suggestionTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  suggestionSub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  loadingText: { color: COLORS.textMuted, fontSize: 13 },
  catScroll: { marginTop: 12 },
  catCard: {
    width: 128,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 10,
    gap: 4,
  },
  catCardSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catName: { color: COLORS.text, fontSize: 13, fontWeight: "700", marginTop: 4 },
  catFare: { color: COLORS.primary, fontSize: 16, fontWeight: "900" },
  catMeta: { color: COLORS.textMuted, fontSize: 11 },
  payRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  payPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  payPillActive: { borderColor: COLORS.success, backgroundColor: COLORS.successBg },
  payText: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700" },
  payTextActive: { color: COLORS.success },
  promoInput: {
    flex: 1,
    height: 36,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 10,
    color: COLORS.text,
    fontSize: 12,
  },
  confirmBtn: {
    marginTop: 12,
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: { color: COLORS.primaryText, fontSize: 15, fontWeight: "800" },
  shareCard: {
    marginTop: 12,
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  shareHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  shareTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  shareTitle: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
  shareToggleRow: { flexDirection: "row", gap: 6 },
  sharePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sharePillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  sharePillGreen: { backgroundColor: COLORS.success, borderColor: COLORS.success },
  sharePillText: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700" },
  sharePillTextActive: { color: COLORS.primaryText },
  shareBody: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 8, gap: 8 },
  shareSubRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  shareLabel: { color: COLORS.textMuted, fontSize: 11, fontWeight: "600" },
  sharePreviewBox: {
    padding: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: "rgba(34, 197, 94, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.35)",
    gap: 2,
  },
  sharePreviewFare: { color: COLORS.success, fontSize: 11, fontWeight: "700" },
  shareMatchText: { color: COLORS.text, fontSize: 11, fontWeight: "600" },
  chipPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 6,
  },
  chipPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700" },
  chipTextActive: { color: COLORS.primaryText },
  placeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    marginRight: 6,
  },
  placeChipText: { color: COLORS.text, fontSize: 11, fontWeight: "600" },
  safetyRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  safetyChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 7,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  safetyChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  safetyChipText: { color: COLORS.text, fontSize: 11, fontWeight: "700" },
  driverSection: { marginTop: 12, gap: 6 },
  autoMatchText: { color: COLORS.primary, fontSize: 11, fontWeight: "700" },
  driverCard: {
    width: 168,
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
    gap: 3,
  },
  driverCardActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  driverName: { color: COLORS.text, fontSize: 12, fontWeight: "800" },
  driverMeta: { color: COLORS.textMuted, fontSize: 11 },
  driverEta: { color: COLORS.primary, fontSize: 11, fontWeight: "700", marginTop: 2 },
});
