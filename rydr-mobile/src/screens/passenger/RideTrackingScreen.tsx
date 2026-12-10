import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NativeRideMap } from "../../components/NativeRideMap";
import { SharedPoolCard } from "../../components/SharedPoolCard";
import { StatusBadge } from "../../components/StatusBadge";
import { API_BASE_URL } from "../../constants/config";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { useKeyboardInset } from "../../hooks/useKeyboardInset";
import { getApiErrorMessage } from "../../services/api";
import { bookingApi, familyApi, paymentApi, userApi } from "../../services/endpoints";
import { playNotificationTone, playToneForBookingStatus } from "../../services/notificationSound";
import { subscribeBookingTracking } from "../../services/websocket";
import { useAuthStore } from "../../store/authStore";
import type { Booking, SharedRideGroupSummary, TrackingSnapshot } from "../../types";

interface RideTrackingScreenProps {
  bookingId: number;
  onBack: () => void;
}

export function RideTrackingScreen({ bookingId, onBack }: RideTrackingScreenProps) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [tracking, setTracking] = useState<TrackingSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [rated, setRated] = useState(false);
  const [paying, setPaying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { containerRef, keyboardOverlap, isKeyboardVisible } = useKeyboardInset();
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const loadInitial = useCallback(async () => {
    try {
      const [bRes, tRes] = await Promise.all([
        bookingApi.getById(bookingId),
        bookingApi.track(bookingId),
      ]);
      setBooking(bRes.data);
      setTracking(tRes.data);
    } catch (err) {
      Alert.alert("Error", getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (!accessToken) return;
    return subscribeBookingTracking(bookingId, accessToken, (msg) => {
      if (msg.event === "tracking_snapshot") {
        const snap = msg.data as TrackingSnapshot;
        setTracking(snap);
        if (snap.booking) {
          setBooking((prev) => (prev ? { ...prev, status: snap.booking.status } : prev));
        }
      } else if (msg.event === "driver_location") {
        const loc = msg.data as { latitude?: number; longitude?: number };
        if (loc.latitude != null && loc.longitude != null) {
          setTracking((prev) =>
            prev
              ? {
                  ...prev,
                  driver: prev.driver
                    ? { ...prev.driver, latitude: loc.latitude, longitude: loc.longitude }
                    : { id: 0, latitude: loc.latitude, longitude: loc.longitude },
                }
              : prev
          );
        }
      } else if (msg.event === "booking_status_updated" || msg.event === "booking_cancelled") {
        const statusData = msg.data as { status?: string; booking?: { status?: string } };
        playToneForBookingStatus(
          msg.event === "booking_cancelled" ? "cancelled" : statusData?.status ?? statusData?.booking?.status
        );
        void loadInitial();
      } else if (msg.event === "shared_ride_updated") {
        const group = (msg.data as { shared_group?: SharedRideGroupSummary })?.shared_group;
        if (group) {
          void playNotificationTone("status_update");
          const myEntry = group.passengers.find((p) => p.booking_id === bookingId);
          setBooking((prev) =>
            prev
              ? {
                  ...prev,
                  shared_group: group,
                  final_fare: myEntry ? myEntry.final_fare : prev.final_fare,
                }
              : prev
          );
        }
      }
    });
  }, [bookingId, accessToken, loadInitial]);

  const handleCancel = () => {
    Alert.alert("Cancel Ride?", "Are you sure you want to cancel this ride?", [
      { text: "Keep Ride", style: "cancel" },
      {
        text: "Cancel Ride",
        style: "destructive",
        onPress: async () => {
          try {
            const res = await bookingApi.cancel(bookingId, "Cancelled by passenger on mobile");
            setBooking(res.data);
          } catch (err) {
            Alert.alert("Cannot cancel", getApiErrorMessage(err));
          }
        },
      },
    ]);
  };

  const handlePayWallet = async () => {
    if (!booking) return;
    setPaying(true);
    try {
      const order = await paymentApi.createOrder({
        booking_id: booking.id,
        amount: booking.final_fare,
        method: "wallet",
      });
      await paymentApi.verify({ booking_id: booking.id, order_id: order.data.order_id });
      Alert.alert("Paid", "Trip payment verified via wallet.");
      void loadInitial();
    } catch (err) {
      Alert.alert("Payment failed", getApiErrorMessage(err));
    } finally {
      setPaying(false);
    }
  };

  const handleRate = async () => {
    if (!booking) return;
    try {
      await userApi.submitReview({ booking_id: booking.id, rating, comment: comment.trim() });
      setRated(true);
      Alert.alert("Thank you!", "Your driver rating has been submitted.");
    } catch (err) {
      Alert.alert("Review failed", getApiErrorMessage(err));
    }
  };

  if (loading || !booking) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const driverLoc =
    tracking?.driver?.latitude != null && tracking?.driver?.longitude != null
      ? { latitude: tracking.driver.latitude, longitude: tracking.driver.longitude }
      : null;

  const sheetMaxHeight = isKeyboardVisible
    ? Math.max(240, windowHeight * 0.65)
    : Math.max(260, windowHeight * 0.52);

  return (
    <View ref={containerRef} style={[styles.root, { paddingBottom: keyboardOverlap }]}>
      <View style={[styles.mapWrap, { minHeight: isKeyboardVisible ? 90 : 180 }]}>
        <NativeRideMap
          pickup={{ latitude: booking.pickup_latitude, longitude: booking.pickup_longitude, title: "Pickup" }}
          dropoff={{ latitude: booking.dropoff_latitude, longitude: booking.dropoff_longitude, title: "Dropoff" }}
          driver={driverLoc}
          polyline={tracking?.booking?.route_polyline}
        />

        <TouchableOpacity
          style={[styles.backBtn, { top: Math.max(insets.top + 8, 42) }]}
          onPress={onBack}
        >
          <Ionicons name="arrow-back" size={20} color={COLORS.text} />
        </TouchableOpacity>

        <View style={[styles.topRightBar, { top: Math.max(insets.top + 8, 42) }]}>
          {booking.share_token && (
            <TouchableOpacity
              style={styles.shareTripBtn}
              onPress={() =>
                void Share.share({
                  message: `Track ${booking.passenger_name || "my"} Rydr ride live: ${API_BASE_URL}/api/family/track-shared/${booking.share_token}`,
                })
              }
            >
              <Ionicons name="share-social" size={16} color={COLORS.text} />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.sosBtn}
            onPress={async () => {
              try {
                const res = await familyApi.triggerSos({
                  booking_id: booking.id,
                  latitude: driverLoc?.latitude ?? booking.pickup_latitude,
                  longitude: driverLoc?.longitude ?? booking.pickup_longitude,
                  message: `SOS triggered during Ride #${booking.id}`,
                });
                const phone = res.data.emergency_contacts[0]?.phone || "112";
                Alert.alert(
                  "SOS Alert Sent",
                  `Admin & ${res.data.contacts_notified} contact(s) alerted.`,
                  [
                    { text: "OK", style: "cancel" },
                    { text: `Call ${phone}`, onPress: () => void Linking.openURL(`tel:${phone}`) },
                  ]
                );
              } catch (err) {
                Alert.alert("SOS failed", getApiErrorMessage(err));
              }
            }}
          >
            <Text style={styles.sosBtnText}>SOS</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.sheet, { maxHeight: sheetMaxHeight, paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadInitial();
              }}
              tintColor={COLORS.primary}
            />
          }
        >
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Ride #{booking.id}</Text>
              <Text style={styles.sub}>
                ₹{booking.final_fare.toFixed(0)} · {booking.distance_km} km
                {tracking?.eta_minutes ? ` · ETA ${tracking.eta_minutes}m` : ""}
              </Text>
            </View>
            <StatusBadge status={booking.status} />
          </View>

          {(booking.passenger_name || booking.women_driver_preferred || booking.senior_assistance_needed) && (
            <View style={styles.familyBanner}>
              <Text style={styles.familyBannerText}>
                {booking.passenger_name ? `Booked for: ${booking.passenger_name}` : "Safety Preferences"}
                {booking.women_driver_preferred ? " · Women Driver Pref" : ""}
                {booking.senior_assistance_needed ? " · Senior Assistance" : ""}
              </Text>
            </View>
          )}

          {booking.otp && ["accepted", "driver_assigned", "arrived"].includes(booking.status) && (
            <View style={styles.otpBanner}>
              <Text style={styles.otpLabel}>Share Ride OTP with Driver</Text>
              <Text style={styles.otpValue}>{booking.otp}</Text>
            </View>
          )}

          {tracking?.driver && (
            <View style={styles.driverCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.driverName}>{tracking.driver.name || "Driver Assigned"}</Text>
                <Text style={styles.driverMeta}>
                  {tracking.driver.vehicle_model || "Taxi"} · {tracking.driver.vehicle_plate || ""} · ★{" "}
                  {tracking.driver.rating?.toFixed(1) ?? "5.0"}
                </Text>
              </View>
              {tracking.driver.phone && (
                <TouchableOpacity
                  style={styles.callBtn}
                  onPress={() => void Linking.openURL(`tel:${tracking.driver!.phone}`)}
                >
                  <Ionicons name="call" size={18} color={COLORS.primaryText} />
                </TouchableOpacity>
              )}
            </View>
          )}

          {booking.shared_group && (
            <SharedPoolCard group={booking.shared_group} highlightBookingId={booking.id} />
          )}

          {["searching", "pending", "accepted", "driver_assigned", "arrived"].includes(booking.status) && (
            <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
              <Text style={styles.cancelText}>Cancel Ride</Text>
            </TouchableOpacity>
          )}

          {booking.status === "completed" && booking.payment_status !== "paid" && (
            <View style={{ gap: 8 }}>
              {booking.preferred_payment_method === "cash" && (
                <View style={styles.otpBanner}>
                  <Text style={styles.otpLabel}>
                    Cash Pending · Pay ₹{booking.final_fare.toFixed(0)} directly to driver
                  </Text>
                </View>
              )}
              <TouchableOpacity style={styles.payBtn} onPress={handlePayWallet} disabled={paying}>
                <Text style={styles.payText}>{paying ? "Processing..." : "Pay with Rydr Wallet"}</Text>
              </TouchableOpacity>
            </View>
          )}

          {booking.status === "completed" && !rated && (
            <View style={styles.rateBox}>
              <Text style={styles.rateTitle}>Rate your trip</Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <TouchableOpacity key={s} onPress={() => setRating(s)}>
                    <Ionicons
                      name={s <= rating ? "star" : "star-outline"}
                      size={26}
                      color={COLORS.primary}
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.commentInput}
                placeholder="Optional feedback..."
                placeholderTextColor={COLORS.textDim}
                value={comment}
                onChangeText={setComment}
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120)}
              />
              <TouchableOpacity style={styles.payBtn} onPress={handleRate}>
                <Text style={styles.payText}>Submit Rating</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  mapWrap: { flex: 1, position: "relative" },
  center: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center" },
  backBtn: {
    position: "absolute",
    top: 48,
    left: 16,
    width: 42,
    height: 42,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(17,21,32,0.92)",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    marginTop: -18,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
  },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  sub: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  otpBanner: {
    marginTop: 14,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: "rgba(250, 204, 21, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(250, 204, 21, 0.35)",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  otpLabel: { color: COLORS.primary, fontSize: 13, fontWeight: "700" },
  otpValue: { color: COLORS.primary, fontSize: 22, fontWeight: "900", letterSpacing: 4 },
  driverCard: {
    marginTop: 12,
    padding: 14,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  driverName: { color: COLORS.text, fontSize: 15, fontWeight: "700" },
  driverMeta: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtn: {
    marginTop: 14,
    height: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "rgba(248, 113, 113, 0.4)",
    backgroundColor: COLORS.dangerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { color: COLORS.danger, fontWeight: "700", fontSize: 14 },
  payBtn: {
    marginTop: 12,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  payText: { color: COLORS.primaryText, fontWeight: "800", fontSize: 14 },
  rateBox: { marginTop: 14, gap: 10 },
  rateTitle: { color: COLORS.text, fontWeight: "700", fontSize: 14 },
  starsRow: { flexDirection: "row", gap: 8 },
  commentInput: {
    height: 44,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    color: COLORS.text,
  },
  topRightBar: {
    position: "absolute",
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  shareTripBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: "rgba(17,21,32,0.92)",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  sosBtn: {
    paddingHorizontal: 14,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
  },
  sosBtnText: { color: "#fff", fontWeight: "900", fontSize: 13 },
  familyBanner: {
    marginTop: 10,
    padding: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: "rgba(250, 204, 21, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(250, 204, 21, 0.35)",
  },
  familyBannerText: { color: COLORS.primary, fontSize: 12, fontWeight: "700" },
});
