import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBadge } from "../../components/StatusBadge";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { getApiErrorMessage } from "../../services/api";
import { authApi, paymentApi } from "../../services/endpoints";
import { mapApiUser, useAuthStore } from "../../store/authStore";
import type { PaymentTransaction } from "../../types";

export function PassengerWalletScreen() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [txs, setTxs] = useState<PaymentTransaction[]>([]);
  const [toppingUp, setToppingUp] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [meRes, histRes] = await Promise.all([authApi.me(), paymentApi.history()]);
      const meRaw = (meRes.data as { data?: Record<string, unknown> })?.data ?? (meRes.data as Record<string, unknown>);
      if (meRaw && "email" in meRaw) {
        await setUser(mapApiUser(meRaw));
      }
      setTxs(histRes.data?.results ?? []);
    } catch {
      // ignore
    }
  }, [user?.id, setUser]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleTopup = async (amount: number) => {
    setToppingUp(true);
    try {
      const res = await paymentApi.topupWallet(amount);
      Alert.alert("Wallet Topped Up", `New balance: ₹${res.data.wallet_balance.toFixed(0)}`);
      void load();
    } catch (err) {
      Alert.alert("Top-up failed", getApiErrorMessage(err));
    } finally {
      setToppingUp(false);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.emptyTitle}>Sign in to manage your Wallet</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.header}>Wallet &amp; Payments</Text>

      <View style={styles.walletCard}>
        <Text style={styles.walletLabel}>Rydr Wallet Balance</Text>
        <Text style={styles.walletAmount}>₹{(user.wallet_balance ?? 0).toFixed(2)}</Text>
        <View style={styles.presetRow}>
          {[200, 500, 1000].map((amt) => (
            <TouchableOpacity
              key={amt}
              style={styles.presetBtn}
              onPress={() => void handleTopup(amt)}
              disabled={toppingUp}
            >
              <Text style={styles.presetText}>+₹{amt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={txs}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.emptySub}>No payment transactions yet.</Text>}
        renderItem={({ item }) => (
          <View style={styles.txCard}>
            <View>
              <Text style={styles.txTitle}>Booking #{item.booking_id}</Text>
              <Text style={styles.txMeta}>
                {item.method.toUpperCase()} · {item.order_id}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <Text style={styles.txAmount}>₹{item.amount.toFixed(0)}</Text>
              <StatusBadge status={item.status} />
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center" },
  header: { color: COLORS.text, fontSize: 24, fontWeight: "800", paddingHorizontal: SPACING.lg, paddingTop: 12 },
  walletCard: {
    margin: SPACING.lg,
    padding: SPACING.xl,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  walletLabel: { color: COLORS.textMuted, fontSize: 13 },
  walletAmount: { color: COLORS.primary, fontSize: 32, fontWeight: "900", marginTop: 4 },
  presetRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  presetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  presetText: { color: COLORS.text, fontWeight: "700", fontSize: 13 },
  list: { paddingHorizontal: SPACING.lg, gap: 10 },
  txCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
  },
  txTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  txMeta: { color: COLORS.textDim, fontSize: 11, marginTop: 2 },
  txAmount: { color: COLORS.text, fontSize: 15, fontWeight: "800" },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: "700" },
  emptySub: { color: COLORS.textMuted, fontSize: 13, textAlign: "center", marginTop: 20 },
});
