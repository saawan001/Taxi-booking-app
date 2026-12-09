import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "../constants/theme";
import type { SharedRideGroupSummary } from "../types";
import { StatusBadge } from "./StatusBadge";

interface SharedPoolCardProps {
  group: SharedRideGroupSummary;
  highlightBookingId?: number;
  compact?: boolean;
}

export function SharedPoolCard({ group, highlightBookingId, compact = false }: SharedPoolCardProps) {
  const splitLabel =
    group.split_mode === "distance_proportional" ? "By Distance" : "Equal Split";

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.badge}>
          <Ionicons name="people" size={13} color={COLORS.success} />
          <Text style={styles.badgeText}>Shared Pool #{group.id}</Text>
        </View>
        <Text style={styles.meta}>
          {splitLabel} · {group.seats_occupied}/{group.max_seats} seats
        </Text>
      </View>

      <Text style={styles.poolFare}>Total Pool Fare: ₹{group.total_pool_fare.toFixed(0)}</Text>

      <View style={styles.list}>
        {group.passengers.map((p) => {
          const isMe = highlightBookingId !== undefined && p.booking_id === highlightBookingId;
          return (
            <View key={p.booking_id} style={[styles.row, isMe && styles.rowHighlight]}>
              <View style={styles.rowTop}>
                <Text style={styles.name}>
                  {p.passenger_name}
                  {isMe ? " (You)" : ""} · {p.seats_booked} {p.seats_booked === 1 ? "seat" : "seats"}
                </Text>
                <View style={styles.rightTop}>
                  <StatusBadge status={p.status} />
                  <Text style={styles.share}>₹{p.final_fare.toFixed(0)}</Text>
                </View>
              </View>
              {!compact && (
                <>
                  <Text style={styles.addr} numberOfLines={1}>
                    Pickup: {p.pickup_address}
                  </Text>
                  <Text style={styles.addr} numberOfLines={1}>
                    Drop: {p.dropoff_address} ({p.distance_km} km)
                  </Text>
                </>
              )}
              {p.savings > 0 && (
                <Text style={styles.savings}>
                  Saved ₹{p.savings.toFixed(0)} vs solo ₹{p.original_solo_fare.toFixed(0)}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: "rgba(34, 197, 94, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.35)",
    gap: 8,
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(34, 197, 94, 0.18)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  badgeText: { color: COLORS.success, fontSize: 11, fontWeight: "800" },
  meta: { color: COLORS.textMuted, fontSize: 11, fontWeight: "600" },
  poolFare: { color: COLORS.text, fontSize: 13, fontWeight: "800" },
  list: { gap: 8 },
  row: {
    padding: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 3,
  },
  rowHighlight: { borderColor: "rgba(250, 204, 21, 0.45)" },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 6 },
  name: { flex: 1, color: COLORS.text, fontSize: 12, fontWeight: "700" },
  rightTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  share: { color: COLORS.primary, fontSize: 13, fontWeight: "900" },
  addr: { color: COLORS.textMuted, fontSize: 11 },
  savings: { color: COLORS.success, fontSize: 11, fontWeight: "600", marginTop: 2 },
});
