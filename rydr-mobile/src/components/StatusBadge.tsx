import { StyleSheet, Text, View } from "react-native";
import { COLORS, RADIUS } from "../constants/theme";

const STATUS_STYLES: Record<string, { bg: string; fg: string; label: string }> = {
  searching: { bg: COLORS.warningBg, fg: COLORS.warning, label: "Searching" },
  pending: { bg: COLORS.warningBg, fg: COLORS.warning, label: "Pending" },
  accepted: { bg: "rgba(96, 165, 250, 0.16)", fg: "#60a5fa", label: "Accepted" },
  driver_assigned: { bg: "rgba(96, 165, 250, 0.16)", fg: "#60a5fa", label: "Assigned" },
  arrived: { bg: "rgba(250, 204, 21, 0.18)", fg: COLORS.primary, label: "Arrived" },
  in_progress: { bg: COLORS.successBg, fg: COLORS.success, label: "In Progress" },
  completed: { bg: COLORS.successBg, fg: COLORS.success, label: "Completed" },
  cancelled: { bg: COLORS.dangerBg, fg: COLORS.danger, label: "Cancelled" },
  paid: { bg: COLORS.successBg, fg: COLORS.success, label: "Paid" },
};

export function StatusBadge({ status }: { status: string }) {
  const key = (status || "").toLowerCase();
  const cfg = STATUS_STYLES[key] ?? {
    bg: "rgba(255,255,255,0.08)",
    fg: COLORS.textMuted,
    label: status || "Unknown",
  };
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.text, { color: cfg.fg }]}>{cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
});
