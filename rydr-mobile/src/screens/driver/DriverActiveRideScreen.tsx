import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  SafeAreaView,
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
import { SharedPoolCard } from "../../components/SharedPoolCard";
import { StatusBadge } from "../../components/StatusBadge";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { useKeyboardInset } from "../../hooks/useKeyboardInset";
import { getApiErrorMessage } from "../../services/api";
import { bookingApi, driverApi, paymentApi } from "../../services/endpoints";
import { playNotificationTone, playToneForBookingStatus } from "../../services/notificationSound";
import { mobileSocket } from "../../services/websocket";
import { useT } from "../../store/languageStore";
import type { Booking, SharedRideGroupSummary } from "../../types";

export function DriverActiveRideScreen() {
  const t = useT();
  const [ride, setRide] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [driverCoords, setDriverCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [otp, setOtp] = useState("");
  const [acting, setActing] = useState(false);
  const [confirmingCash, setConfirmingCash] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { containerRef, keyboardOverlap, isKeyboardVisible } = useKeyboardInset();

  const loadActive = useCallback(async () => {
    try {
      const res = await driverApi.getBookings();
      const active =
        (res.data?.results ?? []).find((b) =>
          ["accepted", "driver_assigned", "arrived", "in_progress"].includes(b.status)
        ) ?? null;
      setRide(active);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadActive();
    const unsubShared = mobileSocket.on<{ shared_group?: SharedRideGroupSummary }>(
      "shared_ride_updated",
      (data) => {
        const group = data?.shared_group;
        if (!group) return;
        setRide((prev) => {
          if (!prev || prev.shared_group_id !== group.id) return prev;
          void playNotificationTone("status_update");
          return { ...prev, shared_group: group };
        });
      }
    );
    return () => {
      unsubShared();
    };
  }, [loadActive]);

  useEffect(() => {
    if (!ride) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const send = async () => {
        try {
          const pos = await Location.getCurrentPositionAsync({});
          const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setDriverCoords(coords);
          await driverApi.updateLocation(coords.latitude, coords.longitude);
        } catch {
          // ignore
        }
      };
      void send();
      timer = setInterval(() => void send(), 8000);
    })();
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [ride?.id]);

  const handleStatus = async (nextStatus: string) => {
    if (!ride) return;
    if (nextStatus === "in_progress" && otp.trim().length !== 4) {
      Alert.alert(t.otpRequiredTitle, t.otpRequiredBody);
      return;
    }
    setActing(true);
    try {
      const res = await bookingApi.updateStatus(
        ride.id,
        nextStatus,
        nextStatus === "in_progress" ? otp.trim() : undefined
      );
      playToneForBookingStatus(nextStatus);
      if (nextStatus === "completed") {
        Alert.alert("Trip Completed", `Fare ₹${res.data.final_fare.toFixed(0)} recorded.`);
        setRide(null);
      } else {
        setRide(res.data);
      }
    } catch (err) {
      Alert.alert("Update failed", getApiErrorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const openMapsNavigation = () => {
    if (!ride) return;
    const toPickup = ["accepted", "driver_assigned", "arrived"].includes(ride.status);
    const lat = toPickup ? ride.pickup_latitude : ride.dropoff_latitude;
    const lng = toPickup ? ride.pickup_longitude : ride.dropoff_longitude;
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
  };

  const callPassenger = async () => {
    const raw = ride?.customer_phone || ride?.passenger_phone;
    if (!raw) return;
    // Keep digits and a leading "+", drop spaces/dashes/brackets so the dialer accepts it.
    const phone = raw.replace(/[^\d+]/g, "");
    if (!phone) return;
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch {
      Alert.alert("Unable to place call", "This device could not open the phone dialer.");
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </SafeAreaView>
    );
  }

  if (!ride) {
    return (
      <SafeAreaView style={styles.center}>
        <Ionicons name="car-outline" size={44} color={COLORS.textDim} />
        <Text style={styles.emptyTitle}>{t.noActiveRide}</Text>
        <Text style={styles.emptySub}>{t.noActiveRideSub}</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => void loadActive()}>
          <Text style={styles.refreshText}>{t.refresh}</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const passengerPhone = ride.customer_phone || ride.passenger_phone || null;

  const sheetMaxHeight = isKeyboardVisible
    ? Math.max(240, windowHeight * 0.6)
    : Math.max(240, windowHeight * 0.48);

  return (
    <View ref={containerRef} style={[styles.root, { paddingBottom: keyboardOverlap }]}>
      <View style={[styles.mapWrap, { minHeight: isKeyboardVisible ? 90 : 180 }]}>
        <NativeRideMap
          pickup={{ latitude: ride.pickup_latitude, longitude: ride.pickup_longitude, title: "Pickup" }}
          dropoff={{ latitude: ride.dropoff_latitude, longitude: ride.dropoff_longitude, title: "Dropoff" }}
          driver={driverCoords}
        />

        <TouchableOpacity
          style={[styles.navBtn, { top: Math.max(insets.top + 8, 42) }]}
          onPress={openMapsNavigation}
        >
          <Ionicons name="navigate" size={18} color={COLORS.primaryText} />
          <Text style={styles.navText}>{t.navigate}</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.sheet, { maxHeight: sheetMaxHeight }]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadActive();
              }}
              tintColor={COLORS.primary}
            />
          }
        >
        <View style={styles.rowBetween}>
          <Text style={styles.title}>Trip #{ride.id}</Text>
          <StatusBadge status={ride.status} />
        </View>
        <Text style={styles.addr} numberOfLines={1}>
          Pickup: {ride.pickup_address}
        </Text>
        <Text style={styles.addr} numberOfLines={1}>
          Drop: {ride.dropoff_address}
        </Text>
        <Text style={styles.fare}>Fare: ₹{ride.final_fare.toFixed(0)}</Text>
        {(ride.passenger_name || ride.women_driver_preferred || ride.senior_assistance_needed) && (
          <Text style={[styles.addr, { color: COLORS.primary, fontWeight: "700" }]}>
            {ride.passenger_name ? `Passenger: ${ride.passenger_name}${ride.passenger_phone ? ` (${ride.passenger_phone})` : ""}` : ""}
            {ride.women_driver_preferred ? " · Women Safety Pref" : ""}
            {ride.senior_assistance_needed ? " · Senior Assistance" : ""}
          </Text>
        )}
        {passengerPhone && (
          <TouchableOpacity style={styles.callRow} onPress={() => void callPassenger()} activeOpacity={0.8}>
            <View style={styles.callIcon}>
              <Ionicons name="call" size={18} color={COLORS.primaryText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.callLabel}>Call passenger</Text>
              <Text style={styles.callSub} numberOfLines={1}>
                {ride.customer_name || ride.passenger_name || "Passenger"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textDim} />
          </TouchableOpacity>
        )}
        {ride.shared_group && <SharedPoolCard group={ride.shared_group} />}

        {(ride.status === "accepted" || ride.status === "driver_assigned") && (
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => void handleStatus("arrived")}
            disabled={acting}
          >
            <Text style={styles.actionText}>{t.markArrived}</Text>
          </TouchableOpacity>
        )}

        {ride.status === "arrived" && (
          <View style={styles.otpRow}>
            <TextInput
              style={styles.otpInput}
              placeholder="4-digit OTP"
              placeholderTextColor={COLORS.textDim}
              keyboardType="number-pad"
              maxLength={4}
              value={otp}
              onChangeText={setOtp}
            />
            <TouchableOpacity
              style={[styles.actionBtn, { flex: 1, marginTop: 0 }]}
              onPress={() => void handleStatus("in_progress")}
              disabled={acting}
            >
              <Text style={styles.actionText}>{t.startRide}</Text>
            </TouchableOpacity>
          </View>
        )}

        {ride.status === "in_progress" && (
          <>
            {ride.payment_status !== "paid" && (
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.success }]}
                onPress={async () => {
                  setConfirmingCash(true);
                  try {
                    const res = await paymentApi.confirmCash({
                      booking_id: ride.id,
                      amount_received: ride.final_fare,
                    });
                    void playNotificationTone("booking_confirmed");
                    Alert.alert(
                      "Cash Confirmed",
                      `₹${res.data.amount.toFixed(0)} received · Commission ₹${res.data.platform_commission.toFixed(2)}`
                    );
                    setRide((prev) => (prev ? { ...prev, payment_status: "paid" } : prev));
                  } catch (err) {
                    Alert.alert("Cash confirmation failed", getApiErrorMessage(err));
                  } finally {
                    setConfirmingCash(false);
                  }
                }}
                disabled={confirmingCash}
              >
                <Text style={[styles.actionText, { color: COLORS.success }]}>
                  {confirmingCash ? "Confirming..." : `Cash Received (₹${ride.final_fare.toFixed(0)})`}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: COLORS.success }]}
              onPress={() => void handleStatus("completed")}
              disabled={acting}
            >
              <Text style={styles.actionText}>{t.completeTrip}</Text>
            </TouchableOpacity>
          </>
        )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  mapWrap: { flex: 1, position: "relative" },
  center: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center", padding: 24, gap: 10 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  emptySub: { color: COLORS.textMuted, fontSize: 13, textAlign: "center" },
  refreshBtn: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
  },
  refreshText: { color: COLORS.primary, fontWeight: "700" },
  navBtn: {
    position: "absolute",
    top: 48,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
  },
  navText: { color: COLORS.primaryText, fontWeight: "800", fontSize: 13 },
  sheet: {
    marginTop: -18,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
    gap: 6,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  addr: { color: COLORS.textMuted, fontSize: 13 },
  fare: { color: COLORS.primary, fontSize: 16, fontWeight: "900", marginTop: 2 },
  callRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 8,
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  callIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  callLabel: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  callSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 1 },
  actionBtn: {
    marginTop: 10,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { color: COLORS.primaryText, fontSize: 15, fontWeight: "800" },
  otpRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  otpInput: {
    width: 120,
    height: 48,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    textAlign: "center",
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 4,
  },
});