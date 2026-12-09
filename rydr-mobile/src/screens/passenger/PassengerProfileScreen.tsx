import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { userApi } from "../../services/endpoints";
import { mobileSocket } from "../../services/websocket";
import { useAuthStore } from "../../store/authStore";
import type { AppNotification } from "../../types";

interface PassengerProfileScreenProps {
  onSignInPress: () => void;
  onSwitchPortal: () => void;
}

export function PassengerProfileScreen({ onSignInPress, onSwitchPortal }: PassengerProfileScreenProps) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await userApi.getNotifications();
      setNotifications(res.data?.results ?? []);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    void loadNotifications();
    return mobileSocket.on<AppNotification>("notification", (notif) => {
      setNotifications((prev) => [notif, ...prev]);
    });
  }, [loadNotifications]);

  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.header}>Account &amp; Alerts</Text>

      {user ? (
        <View style={styles.card}>
          <Text style={styles.name}>{user.full_name}</Text>
          <Text style={styles.meta}>{user.email}</Text>
          <Text style={styles.meta}>{user.phone}</Text>
          <TouchableOpacity style={styles.logoutBtn} onPress={() => void logout()}>
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.name}>Guest Explorer</Text>
          <Text style={styles.meta}>Sign in to book rides, manage wallet, and receive alerts.</Text>
          <TouchableOpacity style={styles.signInBtn} onPress={onSignInPress}>
            <Text style={styles.signInText}>Sign In / Sign Up</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.switchBtn} onPress={onSwitchPortal}>
            <Text style={styles.switchText}>Switch to Driver Portal</Text>
          </TouchableOpacity>
        </View>
      )}

      <Text style={styles.sectionTitle}>Notifications</Text>
      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No notifications yet.</Text>}
        renderItem={({ item }) => (
          <View style={[styles.notifCard, !item.is_read && styles.notifUnread]}>
            <Text style={styles.notifTitle}>{item.title}</Text>
            <Text style={styles.notifMsg}>{item.message}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: { color: COLORS.text, fontSize: 24, fontWeight: "800", paddingHorizontal: SPACING.lg, paddingTop: 12 },
  card: {
    margin: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  name: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  meta: { color: COLORS.textMuted, fontSize: 13 },
  logoutBtn: {
    marginTop: 10,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutText: { color: COLORS.danger, fontWeight: "700" },
  signInBtn: {
    marginTop: 10,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  signInText: { color: COLORS.primaryText, fontWeight: "800" },
  switchBtn: {
    marginTop: 6,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  switchText: { color: COLORS.text, fontWeight: "600", fontSize: 13 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800", paddingHorizontal: SPACING.lg, marginBottom: 8 },
  list: { paddingHorizontal: SPACING.lg, gap: 8 },
  notifCard: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  notifUnread: { borderColor: COLORS.primary },
  notifTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  notifMsg: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  empty: { color: COLORS.textDim, fontSize: 13, textAlign: "center", marginTop: 20 },
});
