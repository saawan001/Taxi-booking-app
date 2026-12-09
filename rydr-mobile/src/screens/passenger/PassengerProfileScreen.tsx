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
import { LANGUAGE_OPTIONS } from "../../i18n/translations";
import { userApi } from "../../services/endpoints";
import { mobileSocket } from "../../services/websocket";
import { useAuthStore } from "../../store/authStore";
import { useLanguageStore, useT } from "../../store/languageStore";
import type { AppNotification } from "../../types";

interface PassengerProfileScreenProps {
  onSignInPress: () => void;
  onSwitchPortal: () => void;
}

export function PassengerProfileScreen({ onSignInPress, onSwitchPortal }: PassengerProfileScreenProps) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { language, setLanguage } = useLanguageStore();
  const t = useT();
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
            <Text style={styles.logoutText}>{t.signOut}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.name}>Guest Explorer</Text>
          <Text style={styles.meta}>Sign in to book rides, manage wallet, and receive alerts.</Text>
          <TouchableOpacity style={styles.signInBtn} onPress={onSignInPress}>
            <Text style={styles.signInText}>{t.signIn} / {t.signUp}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.switchBtn} onPress={onSwitchPortal}>
            <Text style={styles.switchText}>{t.switchToDriver}</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.langCard}>
        <Text style={styles.langTitle}>{t.languageTitle}</Text>
        <Text style={styles.langSub}>{t.languageSub}</Text>
        <View style={styles.langRow}>
          {LANGUAGE_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.code}
              style={[styles.langBtn, language === opt.code && styles.langBtnActive]}
              onPress={() => void setLanguage(opt.code)}
            >
              <Text style={[styles.langBtnText, language === opt.code && styles.langBtnTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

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
  langCard: {
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  langTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  langSub: { color: COLORS.textMuted, fontSize: 11 },
  langRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  langBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
  },
  langBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  langBtnText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700" },
  langBtnTextActive: { color: COLORS.primaryText },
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
