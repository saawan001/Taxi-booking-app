import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBadge } from "../../components/StatusBadge";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { getApiErrorMessage } from "../../services/api";
import { driverApi, paymentApi } from "../../services/endpoints";
import { playNotificationTone } from "../../services/notificationSound";
import type { Booking, DriverEarnings } from "../../types";

type DriverSummary = Awaited<ReturnType<typeof paymentApi.getDriverSummary>>["data"];

export function DriverEarningsScreen() {
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null);
  const [summary, setSummary] = useState<DriverSummary | null>(null);
  const [history, setHistory] = useState<Booking[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [settling, setSettling] = useState(false);

  const load = useCallback(async () => {
    try {
      const [eRes, sRes, bRes] = await Promise.all([
        driverApi.getEarnings(),
        paymentApi.getDriverSummary(),
        driverApi.getBookings({ status: "completed" }),
      ]);
      setEarnings(eRes.data);
      setSummary(sRes.data);
      setHistory(bRes.data?.results ?? []);
    } catch {
      // ignore
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleConfirmCash = async (bookingId: number, fare: number) => {
    setConfirmingId(bookingId);
    try {
      const res = await paymentApi.confirmCash({
        booking_id: bookingId,
        amount_received: fare,
      });
      void playNotificationTone("booking_confirmed");
      Alert.alert(
        "Cash Received Confirmed",
        `₹${res.data.amount.toFixed(0)} recorded · Platform commission ₹${res.data.platform_commission.toFixed(2)} added to due balance.`
      );
      void load();
    } catch (err) {
      Alert.alert("Confirmation failed", getApiErrorMessage(err));
    } finally {
      setConfirmingId(null);
    }
  };

  const handleSettle = (method: "wallet" | "online") => {
    const due = summary?.outstanding_commission ?? 0;
    if (due <= 0) return;
    Alert.alert(
      "Settle Commission",
      `Settle ₹${due.toFixed(2)} outstanding commission via ${method.toUpperCase()}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            setSettling(true);
            try {
              await paymentApi.settleCommission({
                amount: due,
                method,
                notes: `Mobile driver settlement via ${method}`,
              });
              void playNotificationTone("booking_confirmed");
              Alert.alert("Settled", `₹${due.toFixed(2)} commission settled.`);
              void load();
            } catch (err) {
              Alert.alert("Settlement failed", getApiErrorMessage(err));
            } finally {
              setSettling(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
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
      >
        <Text style={styles.header}>Earnings &amp; Commission</Text>

        <View style={styles.totalCard}>
          <Text style={styles.label}>Total Earnings ({summary?.completed_rides ?? earnings?.completed_rides ?? 0} rides)</Text>
          <Text style={styles.total}>₹{(earnings?.total ?? 0).toFixed(2)}</Text>
          <View style={styles.splitGrid}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>Cash Collected</Text>
              <Text style={[styles.splitValue, { color: COLORS.success }]}>
                ₹{(summary?.total_cash_collected ?? 0).toFixed(0)}
              </Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>Online Earnings</Text>
              <Text style={[styles.splitValue, { color: COLORS.primary }]}>
                ₹{(summary?.total_online_earnings ?? 0).toFixed(0)}
              </Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>Commission ({summary?.commission_rate ?? 15}%)</Text>
              <Text style={styles.splitValue}>
                ₹{(summary?.total_commission_payable ?? 0).toFixed(0)}
              </Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>Wallet Balance</Text>
              <Text style={styles.splitValue}>₹{(summary?.wallet_balance ?? 0).toFixed(0)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.dueCard}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.dueLabel}>Outstanding Commission Due</Text>
              <Text style={styles.dueValue}>
                ₹{(summary?.outstanding_commission ?? 0).toFixed(2)}
              </Text>
            </View>
            {(summary?.outstanding_commission ?? 0) > 0 && (
              <View style={styles.settleBtns}>
                <TouchableOpacity
                  style={styles.settleBtn}
                  onPress={() => handleSettle("wallet")}
                  disabled={settling}
                >
                  <Text style={styles.settleBtnText}>Pay Wallet</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.settleBtn, styles.settleBtnOutline]}
                  onPress={() => handleSettle("online")}
                  disabled={settling}
                >
                  <Text style={[styles.settleBtnText, { color: COLORS.primary }]}>Pay Online</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {summary && summary.pending_cash_rides.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Pending Cash Confirmations ({summary.pending_cash_rides.length})
            </Text>
            {summary.pending_cash_rides.map((r) => (
              <View key={r.booking_id} style={styles.pendingCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rideId}>Trip #{r.booking_id}</Text>
                  <Text style={styles.fare}>₹{r.final_fare.toFixed(0)}</Text>
                </View>
                <Text style={styles.addr} numberOfLines={1}>
                  {r.pickup_address} → {r.dropoff_address}
                </Text>
                <TouchableOpacity
                  style={styles.confirmCashBtn}
                  disabled={confirmingId === r.booking_id}
                  onPress={() => void handleConfirmCash(r.booking_id, r.final_fare)}
                >
                  <Text style={styles.confirmCashText}>
                    {confirmingId === r.booking_id
                      ? "Confirming..."
                      : `Confirm Cash Received (₹${r.final_fare.toFixed(0)})`}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {summary && summary.settlements.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Settlement History</Text>
            {summary.settlements.map((s) => (
              <View key={s.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rideId}>
                    ₹{s.amount.toFixed(2)} · {s.method.toUpperCase()}
                  </Text>
                  <StatusBadge status={s.status} />
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Completed Rides</Text>
          {history.length === 0 ? (
            <Text style={styles.empty}>No completed trips yet.</Text>
          ) : (
            history.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rideId}>Trip #{item.id}</Text>
                  <StatusBadge status={item.payment_status || item.status} />
                </View>
                <Text style={styles.addr} numberOfLines={1}>
                  {item.pickup_address} → {item.dropoff_address}
                </Text>
                <Text style={styles.fare}>₹{item.final_fare.toFixed(0)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: SPACING.lg, gap: 14, paddingBottom: 32 },
  header: { color: COLORS.text, fontSize: 24, fontWeight: "800", paddingTop: 4 },
  totalCard: {
    padding: SPACING.lg,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: { color: COLORS.textMuted, fontSize: 13 },
  total: { color: COLORS.primary, fontSize: 30, fontWeight: "900", marginTop: 4 },
  splitGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  splitBox: {
    width: "48%",
    padding: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  splitLabel: { color: COLORS.textMuted, fontSize: 11 },
  splitValue: { color: COLORS.text, fontSize: 16, fontWeight: "800", marginTop: 2 },
  dueCard: {
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    backgroundColor: "rgba(250, 204, 21, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(250, 204, 21, 0.3)",
  },
  dueLabel: { color: COLORS.primary, fontSize: 12, fontWeight: "700" },
  dueValue: { color: COLORS.text, fontSize: 22, fontWeight: "900", marginTop: 2 },
  settleBtns: { flexDirection: "row", gap: 6 },
  settleBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  settleBtnOutline: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  settleBtnText: { color: COLORS.primaryText, fontSize: 11, fontWeight: "800" },
  section: { gap: 8 },
  sectionTitle: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  pendingCard: {
    backgroundColor: "rgba(250, 204, 21, 0.07)",
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "rgba(250, 204, 21, 0.35)",
    padding: SPACING.md,
    gap: 6,
  },
  confirmCashBtn: {
    marginTop: 4,
    height: 40,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.success,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmCashText: { color: COLORS.primaryText, fontSize: 13, fontWeight: "800" },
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
  empty: { color: COLORS.textDim, fontSize: 13, textAlign: "center", marginTop: 12 },
});
