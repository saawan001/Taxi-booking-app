import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBadge } from "../../components/StatusBadge";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { bookingApi } from "../../services/endpoints";
import { useAuthStore } from "../../store/authStore";
import type { Booking } from "../../types";

export function PassengerRidesScreen({ onSelectRide }: { onSelectRide: (id: number) => void }) {
  const user = useAuthStore((s) => s.user);
  const [rides, setRides] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setRides([]);
      setLoading(false);
      return;
    }
    try {
      const res = await bookingApi.list();
      setRides(res.data?.results ?? []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.emptyTitle}>Sign in to view your rides</Text>
        <Text style={styles.emptySub}>Your active and completed trips will appear here.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.header}>My Rides</Text>
      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={rides}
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
            <Text style={styles.emptySub}>No rides yet. Book your first ride from the Map tab!</Text>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.card} onPress={() => onSelectRide(item.id)}>
              <View style={styles.rowBetween}>
                <Text style={styles.rideId}>Ride #{item.id}</Text>
                <StatusBadge status={item.status} />
              </View>
              <Text style={styles.addr} numberOfLines={1}>
                From: {item.pickup_address}
              </Text>
              <Text style={styles.addr} numberOfLines={1}>
                To: {item.dropoff_address}
              </Text>
              <View style={[styles.rowBetween, { marginTop: 8 }]}>
                <Text style={styles.meta}>
                  {item.distance_km} km · {item.duration_minutes} min
                </Text>
                <Text style={styles.fare}>₹{item.final_fare.toFixed(0)}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center", padding: 24 },
  header: { color: COLORS.text, fontSize: 24, fontWeight: "800", paddingHorizontal: SPACING.lg, paddingTop: 12 },
  list: { padding: SPACING.lg, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 4,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rideId: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  addr: { color: COLORS.textMuted, fontSize: 13 },
  meta: { color: COLORS.textDim, fontSize: 12 },
  fare: { color: COLORS.primary, fontSize: 16, fontWeight: "900" },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  emptySub: { color: COLORS.textMuted, fontSize: 13, marginTop: 6, textAlign: "center" },
});
