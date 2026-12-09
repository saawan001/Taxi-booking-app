import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { LANGUAGE_OPTIONS } from "../../i18n/translations";
import { useLanguageStore, useT } from "../../store/languageStore";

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
  const { language, setLanguage } = useLanguageStore();
  const t = useT();

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.hero}>
          <View style={styles.topRow}>
            <View style={styles.logoBadge}>
              <Ionicons name="car-sport" size={26} color={COLORS.primaryText} />
            </View>
            <View style={styles.langRow}>
              {LANGUAGE_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.code}
                  style={[styles.langPill, language === opt.code && styles.langPillActive]}
                  onPress={() => void setLanguage(opt.code)}
                >
                  <Text style={[styles.langText, language === opt.code && styles.langTextActive]}>
                    {opt.short}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <Text style={styles.brand}>RYDR</Text>
          <Text style={styles.tagline}>{t.heroSub}</Text>
        </View>

        <View style={styles.cards}>
          <TouchableOpacity style={styles.primaryBtn} onPress={onExploreAsGuest} activeOpacity={0.85}>
            <View style={styles.btnRow}>
              <View style={styles.btnIconWrap}>
                <Ionicons name="navigate" size={20} color={COLORS.primaryText} />
              </View>
              <View style={styles.btnCopy}>
                <Text style={styles.primaryBtnTitle}>{t.guestBtn}</Text>
                <Text style={styles.primaryBtnSub}>{t.heroTitle}</Text>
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
                <Text style={styles.cardTitle}>{t.passengerBtn}</Text>
                <Text style={styles.cardSub}>{t.passengerSub}</Text>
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
                <Text style={styles.cardTitle}>{t.driverBtn}</Text>
                <Text style={styles.cardSub}>{t.driverSub}</Text>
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
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  langRow: {
    flexDirection: "row",
    gap: 6,
  },
  langPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  langPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  langText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: "700",
  },
  langTextActive: {
    color: COLORS.primaryText,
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
