import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { NativeRideMap } from "../../components/NativeRideMap";
import { StatusBadge } from "../../components/StatusBadge";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { getApiErrorMessage } from "../../services/api";
import { bookingApi, driverApi } from "../../services/endpoints";
import type { Booking } from "../../types";

export function DriverActiveRideScreen() {
  const [ride, setRide] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [driverCoords, setDriverCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [otp, setOtp] = useState("");
  const [acting, setActing] = useState(false);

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
    }
  }, []);

  useEffect(() => {
    void loadActive();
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
      Alert.alert("OTP Required", "Enter the passenger's 4-digit ride OTP to start.");
      return;
    }
    setActing(true);
    try {
      const res = await bookingApi.updateStatus(
        ride.id,
        nextStatus,
        nextStatus === "in_progress" ? otp.trim() : undefined
      );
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
        <Text style={styles.emptyTitle}>No Active Ride</Text>
        <Text style={styles.emptySub}>Accept a ride from the Requests tab to start driving.</Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => void loadActive()}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <NativeRideMap
        pickup={{ latitude: ride.pickup_latitude, longitude: ride.pickup_longitude, title: "Pickup" }}
        dropoff={{ latitude: ride.dropoff_latitude, longitude: ride.dropoff_longitude, title: "Dropoff" }}
        driver={driverCoords}
      />

      <TouchableOpacity style={styles.navBtn} onPress={openMapsNavigation}>
        <Ionicons name="navigate" size={18} color={COLORS.primaryText} />
        <Text style={styles.navText}>Navigate</Text>
      </TouchableOpacity>

      <View style={styles.sheet}>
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

        {(ride.status === "accepted" || ride.status === "driver_assigned") && (
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => void handleStatus("arrived")}
            disabled={acting}
          >
            <Text style={styles.actionText}>Mark Arrived at Pickup</Text>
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
              <Text style={styles.actionText}>Start Ride</Text>
            </TouchableOpacity>
          </View>
        )}

        {ride.status === "in_progress" && (
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: COLORS.success }]}
            onPress={() => void handleStatus("completed")}
            disabled={acting}
          >
            <Text style={styles.actionText}>Complete Trip</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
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
    top: 52,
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
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    borderTopWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 6,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  addr: { color: COLORS.textMuted, fontSize: 13 },
  fare: { color: COLORS.primary, fontSize: 16, fontWeight: "900", marginTop: 2 },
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
