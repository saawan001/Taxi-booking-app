import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { getApiErrorMessage } from "../../services/api";
import { driverApi } from "../../services/endpoints";
import { useAuthStore } from "../../store/authStore";
import { useT } from "../../store/languageStore";
import type { DriverEarnings, User } from "../../types";

export function DriverCockpitScreen({ onOpenRequests }: { onOpenRequests: () => void }) {
  const logout = useAuthStore((s) => s.logout);
  const t = useT();
  const [profile, setProfile] = useState<User | null>(null);
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  const load = useCallback(async () => {
    try {
      const [pRes, eRes] = await Promise.all([driverApi.getProfile(), driverApi.getEarnings()]);
      setProfile(pRes.data);
      setEarnings(eRes.data);
    } catch (err) {
      Alert.alert("Error", getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Publish live GPS every 10s while driver is online
  useEffect(() => {
    if (!profile?.is_online) return;
    let timer: ReturnType<typeof setInterval> | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const sendLoc = async () => {
        try {
          const pos = await Location.getCurrentPositionAsync({});
          await driverApi.updateLocation(pos.coords.latitude, pos.coords.longitude);
        } catch {
          // ignore
        }
      };
      void sendLoc();
      timer = setInterval(() => void sendLoc(), 10000);
    })();
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [profile?.is_online]);

  const handleToggle = async (next: boolean) => {
    setToggling(true);
    try {
      await driverApi.setAvailability(next);
      setProfile((prev) => (prev ? { ...prev, is_online: next } : prev));
    } catch (err) {
      Alert.alert("Status update failed", getApiErrorMessage(err));
    } finally {
      setToggling(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.brand}>{t.driverCockpit}</Text>
            <Text style={styles.name}>{profile?.full_name || "Driver Partner"}</Text>
          </View>
          <TouchableOpacity style={styles.logoutChip} onPress={() => void logout()}>
            <Ionicons name="log-out-outline" size={18} color={COLORS.danger} />
          </TouchableOpacity>
        </View>

        <View style={styles.dutyCard}>
          <View style={{ flex: 1 }}>
            <View style={styles.statusRow}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: profile?.is_online ? COLORS.success : COLORS.textDim },
                ]}
              />
              <Text style={styles.dutyTitle}>
                {profile?.is_online ? t.onlineReady : t.offline}
              </Text>
            </View>
            <Text style={styles.dutySub}>
              Verification: {profile?.verification_status || "pending"}
            </Text>
          </View>
          <Switch
            value={Boolean(profile?.is_online)}
            onValueChange={(v) => void handleToggle(v)}
            disabled={toggling}
            trackColor={{ false: "#27272a", true: COLORS.success }}
            thumbColor="#ffffff"
          />
        </View>

        <View style={styles.grid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Today</Text>
            <Text style={styles.statValue}>₹{(earnings?.today ?? 0).toFixed(0)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>This Week</Text>
            <Text style={styles.statValue}>₹{(earnings?.weekly ?? 0).toFixed(0)}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Completed</Text>
            <Text style={styles.statValue}>{earnings?.completed_rides ?? 0}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Rating</Text>
            <Text style={styles.statValue}>★ {(profile?.rating ?? 5).toFixed(1)}</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.ctaBtn} onPress={onOpenRequests}>
          <Ionicons name="radio" size={20} color={COLORS.primaryText} />
          <Text style={styles.ctaText}>{t.viewRequests}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center" },
  container: { padding: SPACING.lg, gap: 16 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brand: { color: COLORS.primary, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  name: { color: COLORS.text, fontSize: 22, fontWeight: "800", marginTop: 2 },
  logoutChip: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.dangerBg,
    alignItems: "center",
    justifyContent: "center",
  },
  dutyCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: SPACING.lg,
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dutyTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  dutySub: { color: COLORS.textMuted, fontSize: 12, marginTop: 4, textTransform: "capitalize" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  statCard: {
    width: "48%",
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statLabel: { color: COLORS.textMuted, fontSize: 12 },
  statValue: { color: COLORS.text, fontSize: 22, fontWeight: "900", marginTop: 6 },
  ctaBtn: {
    height: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ctaText: { color: COLORS.primaryText, fontSize: 15, fontWeight: "800" },
});
