import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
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

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expCategory, setExpCategory] = useState<"fuel" | "maintenance" | "other">("fuel");
  const [expAmount, setExpAmount] = useState("");
  const [expNotes, setExpNotes] = useState("");
  const [savingExp, setSavingExp] = useState(false);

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

  const handleAddExpense = async () => {
    const amt = Number(expAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      Alert.alert("Invalid amount", "Enter a positive expense amount.");
      return;
    }
    setSavingExp(true);
    try {
      await paymentApi.addExpense({
        category: expCategory,
        amount: amt,
        notes: expNotes.trim() || undefined,
      });
      setExpenseModalOpen(false);
      setExpAmount("");
      setExpNotes("");
      void load();
    } catch (err) {
      Alert.alert("Could not add expense", getApiErrorMessage(err));
    } finally {
      setSavingExp(false);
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
        <View style={styles.rowBetween}>
          <Text style={styles.header}>Earnings &amp; Profit</Text>
          <TouchableOpacity style={styles.addExpBtn} onPress={() => setExpenseModalOpen(true)}>
            <Ionicons name="add" size={16} color={COLORS.primaryText} />
            <Text style={styles.addExpText}>Log Expense</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.totalCard}>
          <Text style={styles.label}>
            Net Profit ({summary?.completed_rides ?? earnings?.completed_rides ?? 0} rides)
          </Text>
          <Text style={styles.total}>₹{(summary?.net_profit ?? 0).toFixed(2)}</Text>
          <Text style={styles.subProfit}>
            Today ₹{(summary?.daily_earnings ?? earnings?.today ?? 0).toFixed(0)} · Week ₹
            {(summary?.weekly_earnings ?? earnings?.weekly ?? 0).toFixed(0)} · Month ₹
            {(summary?.monthly_earnings ?? earnings?.monthly ?? 0).toFixed(0)}
          </Text>

          <View style={styles.splitGrid}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>Cash Received</Text>
              <Text style={[styles.splitValue, { color: COLORS.success }]}>
                ₹{(summary?.total_cash_collected ?? 0).toFixed(0)}
              </Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>Online Payments</Text>
              <Text style={[styles.splitValue, { color: COLORS.primary }]}>
                ₹{(summary?.total_online_earnings ?? 0).toFixed(0)}
              </Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>Fuel Expenses</Text>
              <Text style={[styles.splitValue, { color: "#fb923c" }]}>
                ₹{(summary?.fuel_expenses ?? 0).toFixed(0)}
              </Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>Maintenance</Text>
              <Text style={[styles.splitValue, { color: "#38bdf8" }]}>
                ₹{(summary?.maintenance_expenses ?? 0).toFixed(0)}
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
              <Text style={styles.dueLabel}>Pending Settlements (Commission Due)</Text>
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

        {summary && summary.expenses.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Fuel &amp; Maintenance Expenses</Text>
            {summary.expenses.slice(0, 8).map((exp) => (
              <View key={exp.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rideId}>
                      {exp.category.toUpperCase()} · ₹{exp.amount.toFixed(0)}
                    </Text>
                    {exp.notes ? <Text style={styles.addr}>{exp.notes}</Text> : null}
                  </View>
                  <TouchableOpacity
                    onPress={() => void paymentApi.deleteExpense(exp.id).then(() => load())}
                  >
                    <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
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

      <Modal
        visible={expenseModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setExpenseModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Log Driver Expense</Text>
            <View style={styles.pillGroup}>
              {(["fuel", "maintenance", "other"] as const).map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.pill, expCategory === cat && styles.pillActive]}
                  onPress={() => setExpCategory(cat)}
                >
                  <Text style={[styles.pillText, expCategory === cat && styles.pillTextActive]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Amount (₹)"
              placeholderTextColor={COLORS.textDim}
              keyboardType="numeric"
              value={expAmount}
              onChangeText={setExpAmount}
            />
            <TextInput
              style={styles.input}
              placeholder="Notes (e.g. Petrol / Oil change)"
              placeholderTextColor={COLORS.textDim}
              value={expNotes}
              onChangeText={setExpNotes}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setExpenseModalOpen(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                disabled={savingExp}
                onPress={() => void handleAddExpense()}
              >
                <Text style={styles.saveText}>{savingExp ? "Saving..." : "Save Expense"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: SPACING.lg, gap: 14, paddingBottom: 32 },
  header: { color: COLORS.text, fontSize: 22, fontWeight: "800" },
  addExpBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  addExpText: { color: COLORS.primaryText, fontSize: 12, fontWeight: "800" },
  totalCard: {
    padding: SPACING.lg,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  label: { color: COLORS.textMuted, fontSize: 13 },
  total: { color: COLORS.success, fontSize: 30, fontWeight: "900", marginTop: 4 },
  subProfit: { color: COLORS.textMuted, fontSize: 11, marginTop: 4 },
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
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", padding: 20 },
  modalCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 18, gap: 12, borderWidth: 1, borderColor: COLORS.border },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: "800" },
  pillGroup: { flexDirection: "row", gap: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.border },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
  pillTextActive: { color: COLORS.primaryText },
  input: {
    height: 44,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    color: COLORS.text,
  },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 4 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  cancelText: { color: COLORS.textMuted, fontWeight: "700" },
  saveBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.md },
  saveText: { color: COLORS.primaryText, fontWeight: "800" },
});
