import { useCallback, useEffect, useState } from "react";
import { FlatList, SafeAreaView, StyleSheet, Text, View } from "react-native";
import { StatusBadge } from "../../components/StatusBadge";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { driverApi } from "../../services/endpoints";
import type { Booking, DriverEarnings } from "../../types";

export function DriverEarningsScreen() {
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null);
  const [history, setHistory] = useState<Booking[]>([]);

  const load = useCallback(async () => {
    try {
      const [eRes, bRes] = await Promise.all([
        driverApi.getEarnings(),
        driverApi.getBookings({ status: "completed" }),
      ]);
      setEarnings(eRes.data);
      setHistory(bRes.data?.results ?? []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.header}>Earnings &amp; History</Text>

      <View style={styles.totalCard}>
        <Text style={styles.label}>Total Earnings</Text>
        <Text style={styles.total}>₹{(earnings?.total ?? 0).toFixed(2)}</Text>
        <Text style={styles.meta}>
          Monthly: ₹{(earnings?.monthly ?? 0).toFixed(0)} · Rides: {earnings?.completed_rides ?? 0}
        </Text>
      </View>

      <FlatList
        data={history}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No completed trips yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.rideId}>Trip #{item.id}</Text>
              <StatusBadge status={item.status} />
            </View>
            <Text style={styles.addr} numberOfLines={1}>
              {item.pickup_address} → {item.dropoff_address}
            </Text>
            <Text style={styles.fare}>₹{item.final_fare.toFixed(0)}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { color: COLORS.text, fontSize: 24, fontWeight: "800", paddingHorizontal: SPACING.lg, paddingTop: 12 },
  totalCard: {
    margin: SPACING.lg,
    padding: SPACING.xl,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: { color: COLORS.textMuted, fontSize: 13 },
  total: { color: COLORS.primary, fontSize: 32, fontWeight: "900", marginTop: 4 },
  meta: { color: COLORS.textMuted, fontSize: 12, marginTop: 6 },
  list: { paddingHorizontal: SPACING.lg, gap: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 4,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rideId: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  addr: { color: COLORS.textMuted, fontSize: 12 },
  fare: { color: COLORS.success, fontSize: 15, fontWeight: "800", marginTop: 2 },
  empty: { color: COLORS.textDim, fontSize: 13, textAlign: "center", marginTop: 24 },
});
