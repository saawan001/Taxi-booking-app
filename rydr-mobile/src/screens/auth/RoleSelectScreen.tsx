import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";

interface RoleSelectScreenProps {
  onExploreAsGuest: () => void;
  onSelectCustomerAuth: () => void;
  onSelectDriverAuth: () => void;
}

export function RoleSelectScreen({
  onExploreAsGuest,
  onSelectCustomerAuth,
  onSelectDriverAuth,
}: RoleSelectScreenProps) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <View style={styles.logoBadge}>
            <Ionicons name="car-sport" size={26} color={COLORS.primaryText} />
          </View>
          <Text style={styles.brand}>RYDR</Text>
          <Text style={styles.tagline}>
            Real-time city rides, upfront fares, and live GPS tracking.
          </Text>
        </View>

        <View style={styles.cards}>
          <TouchableOpacity style={styles.primaryBtn} onPress={onExploreAsGuest} activeOpacity={0.85}>
            <View style={styles.btnRow}>
              <View style={styles.btnIconWrap}>
                <Ionicons name="navigate" size={20} color={COLORS.primaryText} />
              </View>
              <View style={styles.btnCopy}>
                <Text style={styles.primaryBtnTitle}>Book a Ride as Guest</Text>
                <Text style={styles.primaryBtnSub}>
                  Check routes &amp; fares first — sign in only to confirm
                </Text>
              </View>
              <Ionicons name="arrow-forward" size={20} color={COLORS.primaryText} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryCard} onPress={onSelectCustomerAuth} activeOpacity={0.85}>
            <View style={styles.btnRow}>
              <View style={[styles.btnIconWrap, styles.darkIconWrap]}>
                <Ionicons name="person" size={20} color={COLORS.primary} />
              </View>
              <View style={styles.btnCopy}>
                <Text style={styles.cardTitle}>Passenger Sign In</Text>
                <Text style={styles.cardSub}>Access saved places, wallet &amp; ride history</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryCard} onPress={onSelectDriverAuth} activeOpacity={0.85}>
            <View style={styles.btnRow}>
              <View style={[styles.btnIconWrap, styles.darkIconWrap]}>
                <Ionicons name="speedometer" size={20} color={COLORS.success} />
              </View>
              <View style={styles.btnCopy}>
                <Text style={styles.cardTitle}>Driver Partner Portal</Text>
                <Text style={styles.cardSub}>Go online, accept rides &amp; track daily earnings</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flex: 1,
    padding: SPACING.xl,
    justifyContent: "space-between",
  },
  hero: {
    marginTop: 40,
  },
  logoBadge: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: {
    marginTop: 18,
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: 6,
    color: COLORS.text,
  },
  tagline: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: COLORS.textMuted,
  },
  cards: {
    gap: 12,
    marginBottom: 16,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  secondaryCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  btnRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  btnIconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: "rgba(0,0,0,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  darkIconWrap: {
    backgroundColor: COLORS.surfaceElevated,
  },
  btnCopy: {
    flex: 1,
  },
  primaryBtnTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.primaryText,
  },
  primaryBtnSub: {
    marginTop: 2,
    fontSize: 12,
    color: "rgba(9,9,11,0.75)",
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  cardSub: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
