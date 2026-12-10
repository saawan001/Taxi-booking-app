import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SharedPoolCard } from "../../components/SharedPoolCard";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { getApiErrorMessage } from "../../services/api";
import { bookingApi, driverApi } from "../../services/endpoints";
import { playNotificationTone } from "../../services/notificationSound";
import { mobileSocket } from "../../services/websocket";
import { useT } from "../../store/languageStore";
import type { Booking } from "../../types";

export function DriverRequestsScreen({ onAccepted }: { onAccepted: () => void }) {
  const t = useT();
  const [requests, setRequests] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await driverApi.getBookings({ status: "searching" });
      setRequests(res.data?.results ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const unsubNew = mobileSocket.on<{ booking?: Booking }>("new_ride_request", (data) => {
      void playNotificationTone("new_ride_request");
      if (data?.booking) {
        setRequests((prev) =>
          prev.some((r) => r.id === data.booking!.id) ? prev : [data.booking!, ...prev]
        );
      } else {
        void load();
      }
    });
    const unsubTaken = mobileSocket.on<{ booking_id?: number }>("ride_taken", (data) => {
      if (data?.booking_id) {
        setRequests((prev) => prev.filter((r) => r.id !== data.booking_id));
      }
    });
    const unsubShared = mobileSocket.on("shared_ride_updated", () => {
      void load();
    });
    return () => {
      unsubNew();
      unsubTaken();
      unsubShared();
    };
  }, [load]);

  const handleAccept = async (id: number) => {
    setActingId(id);
    try {
      await bookingApi.accept(id);
      void playNotificationTone("booking_confirmed");
      Alert.alert(t.rideAcceptedTitle, t.rideAcceptedBody);
      onAccepted();
    } catch (err) {
      Alert.alert("Could not accept", getApiErrorMessage(err));
      void load();
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (id: number) => {
    setActingId(id);
    try {
      await bookingApi.reject(id, "Declined by driver on mobile");
      setRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      Alert.alert("Error", getApiErrorMessage(err));
    } finally {
      setActingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.header}>{t.rideRequests}</Text>
      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={COLORS.primary}
            />
          }
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>{t.noRequests}</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.rideId}>Request #{item.id}</Text>
                <Text style={styles.fare}>₹{item.final_fare.toFixed(0)}</Text>
              </View>
              <Text style={styles.addr}>Pickup: {item.pickup_address}</Text>
              <Text style={styles.addr}>Drop: {item.dropoff_address}</Text>
              <Text style={styles.meta}>
                {item.distance_km} km · ~{item.duration_minutes} min
              </Text>
              {(item.passenger_name || item.women_driver_preferred || item.senior_assistance_needed) && (
                <Text style={[styles.meta, { color: COLORS.primary, fontWeight: "700" }]}>
                  {item.passenger_name ? `Rider: ${item.passenger_name}` : ""}
                  {item.women_driver_preferred ? " · Women Safety Pref" : ""}
                  {item.senior_assistance_needed ? " · Senior Assistance" : ""}
                </Text>
              )}
              {item.shared_group && <SharedPoolCard group={item.shared_group} compact />}
              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.declineBtn}
                  onPress={() => void handleReject(item.id)}
                  disabled={actingId === item.id}
                >
                  <Text style={styles.declineText}>{t.decline}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.acceptBtn}
                  onPress={() => void handleAccept(item.id)}
                  disabled={actingId === item.id}
                >
                  <Text style={styles.acceptText}>
                    {actingId === item.id ? "..." : t.acceptRide}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { color: COLORS.text, fontSize: 24, fontWeight: "800", paddingHorizontal: SPACING.lg, paddingTop: 12 },
  list: { padding: SPACING.lg, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 6,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rideId: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  fare: { color: COLORS.primary, fontSize: 18, fontWeight: "900" },
  addr: { color: COLORS.textMuted, fontSize: 13 },
  meta: { color: COLORS.textDim, fontSize: 12 },
  actions: { flexDirection: "row", gap: 10, marginTop: 8 },
  declineBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  declineText: { color: COLORS.danger, fontWeight: "700" },
  acceptBtn: {
    flex: 2,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  acceptText: { color: COLORS.primaryText, fontWeight: "800" },
  empty: { color: COLORS.textMuted, fontSize: 13, textAlign: "center", marginTop: 40 },
});
