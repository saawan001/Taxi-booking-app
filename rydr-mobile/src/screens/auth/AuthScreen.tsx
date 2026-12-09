import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { getApiErrorMessage } from "../../services/api";
import { authApi } from "../../services/endpoints";
import { mapApiUser, useAuthStore } from "../../store/authStore";
import type { UserRole } from "../../types";

type MobileLang = "en" | "hi" | "pa";

const MOBILE_COPY: Record<
  MobileLang,
  {
    back: string;
    signIn: string;
    signUp: string;
    rememberMe: string;
    googleBtn: string;
    terms: string;
    privacy: string;
    support: string;
  }
> = {
  en: {
    back: "Back to Home",
    signIn: "Sign In",
    signUp: "Sign Up",
    rememberMe: "Keep me signed in",
    googleBtn: "Continue with Google",
    terms: "Terms",
    privacy: "Privacy Policy",
    support: "Contact Support",
  },
  hi: {
    back: "होम पर वापस",
    signIn: "साइन इन",
    signUp: "साइन अप",
    rememberMe: "मुझे साइन इन रखें",
    googleBtn: "Google के साथ जारी रखें",
    terms: "शर्तें",
    privacy: "गोपनीयता नीति",
    support: "सहायता",
  },
  pa: {
    back: "ਹੋਮ 'ਤੇ ਵਾਪਸ",
    signIn: "ਸਾਈਨ ਇਨ",
    signUp: "ਸਾਈਨ ਅੱਪ",
    rememberMe: "ਮੈਨੂੰ ਸਾਈਨ ਇਨ ਰੱਖੋ",
    googleBtn: "Google ਨਾਲ ਜਾਰੀ ਰੱਖੋ",
    terms: "ਸ਼ਰਤਾਂ",
    privacy: "ਗੋਪਨੀਯਤਾ ਨੀਤੀ",
    support: "ਸਹਾਇਤਾ",
  },
};

const COUNTRY_CODES = [
  { code: "+91", flag: "🇮🇳", name: "India" },
  { code: "+1", flag: "🇺🇸", name: "USA / Canada" },
  { code: "+44", flag: "🇬🇧", name: "United Kingdom" },
  { code: "+971", flag: "🇦🇪", name: "UAE" },
  { code: "+61", flag: "🇦🇺", name: "Australia" },
];

interface AuthScreenProps {
  role: Extract<UserRole, "customer" | "rider">;
  onBack?: () => void;
  onSuccess?: () => void;
}

function unwrapAuthPayload(
  body: unknown
): { access_token?: string; refresh_token?: string; user?: Record<string, unknown> } | null {
  if (!body || typeof body !== "object") return null;
  const obj = body as Record<string, unknown>;
  const raw = (obj.data && typeof obj.data === "object" ? obj.data : obj) as Record<string, unknown>;
  const access_token = (raw.access_token ?? raw.access) as string | undefined;
  const refresh_token = (raw.refresh_token ?? raw.refresh) as string | undefined;
  const user = raw.user as Record<string, unknown> | undefined;
  return { access_token, refresh_token, user };
}

export function AuthScreen({ role, onBack, onSuccess }: AuthScreenProps) {
  const setAuth = useAuthStore((s) => s.setAuth);
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [loginMethod, setLoginMethod] = useState<"password" | "otp">("password");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [lang, setLang] = useState<MobileLang>("en");
  const [countryCode, setCountryCode] = useState("+91");
  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const t = MOBILE_COPY[lang];
  const isDriver = role === "rider";
  const selectedCountry = COUNTRY_CODES.find((c) => c.code === countryCode) ?? COUNTRY_CODES[0];

  const formatPhoneForApi = (raw: string) => {
    const cleaned = raw.replace(/[\s()-]/g, "").trim();
    if (!cleaned) return "";
    return countryCode === "+91" ? cleaned : `${countryCode}${cleaned}`;
  };

  const validateFields = () => {
    const errs: Record<string, string> = {};
    if (tab === "signup") {
      if (!firstName.trim()) errs.firstName = "First name is required";
      if (!lastName.trim()) errs.lastName = "Last name is required";
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        errs.email = "Enter a valid email address";
      }
      const digits = phone.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) {
        errs.phone = "Enter a valid phone number";
      }
      if (password.length < 6) {
        errs.password = "Password must be at least 6 characters";
      }
    } else {
      const hasEmail = Boolean(email.trim());
      const hasPhone = Boolean(phone.trim());
      if (!hasEmail && !hasPhone) {
        errs.email = "Enter email or phone number";
      } else if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        errs.email = "Enter a valid email address";
      } else if (hasPhone) {
        const digits = phone.replace(/\D/g, "");
        if (digits.length < 7 || digits.length > 15) {
          errs.phone = "Enter a valid phone number";
        }
      }
      if (loginMethod === "otp") {
        if (!otp.trim() || otp.trim().length < 4) errs.otp = "Enter your 4–6 digit OTP";
      } else if (!password || password.length < 6) {
        errs.password = "Password must be at least 6 characters";
      }
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSendOtp = async () => {
    if (!phone.trim() && !email.trim()) {
      Alert.alert("Missing contact", "Enter your phone number or email first.");
      return;
    }
    setSendingOtp(true);
    try {
      await authApi.sendOtp({
        phone: formatPhoneForApi(phone) || null,
        email: !phone.trim() ? email.trim().toLowerCase() : null,
        role,
      });
      Alert.alert("OTP Sent", "Check your phone/email for the verification code.");
    } catch (err) {
      Alert.alert("Failed to send OTP", getApiErrorMessage(err));
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async () => {
    if (!validateFields()) return;
    setLoading(true);
    try {
      if (tab === "signup") {
        const regRes = await authApi.register({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim().toLowerCase(),
          phone: formatPhoneForApi(phone),
          password,
          role,
        });
        const regData = unwrapAuthPayload(regRes.data);
        if (regData?.access_token && regData?.user) {
          await setAuth({
            user: mapApiUser(regData.user),
            accessToken: regData.access_token,
            refreshToken: regData.refresh_token ?? null,
          });
          onSuccess?.();
          return;
        }
        // Fallback auto-login if register did not return a token
        const loginRes = await authApi.login({
          email: email.trim().toLowerCase(),
          password,
          role,
        });
        const ld = unwrapAuthPayload(loginRes.data);
        if (!ld?.access_token || !ld?.user) {
          throw new Error("Invalid login response from server.");
        }
        await setAuth({
          user: mapApiUser(ld.user),
          accessToken: ld.access_token,
          refreshToken: ld.refresh_token ?? null,
        });
        onSuccess?.();
        return;
      }

      const usePhone = Boolean(phone.trim() && !email.trim());

      const res = await authApi.login({
        email: usePhone ? null : email.trim().toLowerCase() || null,
        phone: usePhone ? formatPhoneForApi(phone) : null,
        password: loginMethod === "password" ? password : null,
        otp: loginMethod === "otp" ? otp.trim() : null,
        role,
      });
      const data = unwrapAuthPayload(res.data);
      if (!data?.access_token || !data?.user) {
        throw new Error("Invalid login response from server.");
      }
      await setAuth({
        user: mapApiUser(data.user),
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? null,
      });
      onSuccess?.();
    } catch (err) {
      Alert.alert("Authentication failed", getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            {onBack ? (
              <TouchableOpacity style={styles.backBtn} onPress={onBack}>
                <Ionicons name="arrow-back" size={18} color={COLORS.text} />
                <Text style={styles.backText}>{t.back}</Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}

            <View style={styles.langRow}>
              {(
                [
                  { code: "en", label: "EN" },
                  { code: "hi", label: "हिं" },
                  { code: "pa", label: "ਪੰ" },
                ] as const
              ).map((item) => (
                <TouchableOpacity
                  key={item.code}
                  style={[styles.langPill, lang === item.code && styles.langPillActive]}
                  onPress={() => setLang(item.code)}
                >
                  <Text style={[styles.langText, lang === item.code && styles.langTextActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>{isDriver ? "DRIVER PARTNER" : "PASSENGER"}</Text>
          </View>

          <Text style={styles.title}>
            {tab === "login"
              ? isDriver
                ? "Driver Sign In"
                : "Welcome back"
              : isDriver
                ? "Become a Rydr Driver"
                : "Create account"}
          </Text>

          <View style={styles.segment}>
            {(["login", "signup"] as const).map((tabOption) => (
              <TouchableOpacity
                key={tabOption}
                onPress={() => {
                  setTab(tabOption);
                  setFieldErrors({});
                }}
                style={[styles.segmentBtn, tab === tabOption && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, tab === tabOption && styles.segmentTextActive]}>
                  {tabOption === "login" ? t.signIn : t.signUp}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {tab === "signup" && (
            <>
              <View style={styles.row}>
                <TextInput
                  style={[styles.input, styles.half, fieldErrors.firstName && styles.inputError]}
                  placeholder="First name"
                  placeholderTextColor={COLORS.textDim}
                  value={firstName}
                  onChangeText={(v) => {
                    setFirstName(v);
                    setFieldErrors((p) => ({ ...p, firstName: "" }));
                  }}
                />
                <TextInput
                  style={[styles.input, styles.half, fieldErrors.lastName && styles.inputError]}
                  placeholder="Last name"
                  placeholderTextColor={COLORS.textDim}
                  value={lastName}
                  onChangeText={(v) => {
                    setLastName(v);
                    setFieldErrors((p) => ({ ...p, lastName: "" }));
                  }}
                />
              </View>
              {(fieldErrors.firstName || fieldErrors.lastName) ? (
                <Text style={styles.errorText}>{fieldErrors.firstName || fieldErrors.lastName}</Text>
              ) : null}
            </>
          )}

          <TextInput
            style={[styles.input, fieldErrors.email && styles.inputError]}
            placeholder="Email address"
            placeholderTextColor={COLORS.textDim}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setFieldErrors((p) => ({ ...p, email: "" }));
            }}
          />
          {fieldErrors.email ? <Text style={styles.errorText}>{fieldErrors.email}</Text> : null}

          <View style={styles.row}>
            <TouchableOpacity
              style={styles.countryBtn}
              onPress={() => setCountryModalOpen(true)}
            >
              <Text style={styles.countryText}>
                {selectedCountry.flag} {selectedCountry.code}
              </Text>
              <Ionicons name="chevron-down" size={14} color={COLORS.textMuted} />
            </TouchableOpacity>
            <TextInput
              style={[styles.input, styles.flex, fieldErrors.phone && styles.inputError]}
              placeholder={tab === "login" ? "Phone (optional)" : "Phone number"}
              placeholderTextColor={COLORS.textDim}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={(v) => {
                setPhone(v);
                setFieldErrors((p) => ({ ...p, phone: "" }));
              }}
            />
          </View>
          {fieldErrors.phone ? <Text style={styles.errorText}>{fieldErrors.phone}</Text> : null}

          {tab === "login" && (
            <View style={styles.methodRow}>
              <TouchableOpacity
                onPress={() => setLoginMethod("password")}
                style={[styles.pill, loginMethod === "password" && styles.pillActive]}
              >
                <Text style={[styles.pillText, loginMethod === "password" && styles.pillTextActive]}>
                  Password
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setLoginMethod("otp")}
                style={[styles.pill, loginMethod === "otp" && styles.pillActive]}
              >
                <Text style={[styles.pillText, loginMethod === "otp" && styles.pillTextActive]}>
                  OTP Login
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {tab === "signup" || loginMethod === "password" ? (
            <>
              <TextInput
                style={[styles.input, fieldErrors.password && styles.inputError]}
                placeholder="Password (6+ chars)"
                placeholderTextColor={COLORS.textDim}
                secureTextEntry
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  setFieldErrors((p) => ({ ...p, password: "" }));
                }}
              />
              {fieldErrors.password ? <Text style={styles.errorText}>{fieldErrors.password}</Text> : null}
            </>
          ) : (
            <>
              <View style={styles.row}>
                <TextInput
                  style={[styles.input, styles.flex, fieldErrors.otp && styles.inputError]}
                  placeholder="Enter OTP"
                  placeholderTextColor={COLORS.textDim}
                  keyboardType="number-pad"
                  value={otp}
                  onChangeText={(v) => {
                    setOtp(v);
                    setFieldErrors((p) => ({ ...p, otp: "" }));
                  }}
                />
                <TouchableOpacity
                  style={styles.otpBtn}
                  onPress={handleSendOtp}
                  disabled={sendingOtp}
                >
                  <Text style={styles.otpBtnText}>{sendingOtp ? "..." : "Send OTP"}</Text>
                </TouchableOpacity>
              </View>
              {fieldErrors.otp ? <Text style={styles.errorText}>{fieldErrors.otp}</Text> : null}
            </>
          )}

          <TouchableOpacity
            style={styles.rememberRow}
            onPress={() => setRememberMe((prev) => !prev)}
          >
            <Ionicons
              name={rememberMe ? "checkbox" : "square-outline"}
              size={18}
              color={rememberMe ? COLORS.primary : COLORS.textMuted}
            />
            <Text style={styles.rememberText}>{t.rememberMe}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.submitBtn}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.primaryText} />
            ) : (
              <Text style={styles.submitText}>
                {tab === "login" ? t.signIn : t.signUp}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.googleBtn}
            onPress={() =>
              Alert.alert(
                "Google Sign-In",
                "Google OAuth is ready on the backend (/api/auth/google/). Configure your Expo Google OAuth Client ID to enable native one-tap Google login."
              )
            }
          >
            <Ionicons name="logo-google" size={18} color="#EA4335" />
            <Text style={styles.googleText}>{t.googleBtn}</Text>
          </TouchableOpacity>

          <View style={styles.legalRow}>
            <TouchableOpacity
              onPress={() => void Linking.openURL("https://taxi-booking-app-ride-booking-front.vercel.app/terms")}
            >
              <Text style={styles.legalLink}>{t.terms}</Text>
            </TouchableOpacity>
            <Text style={styles.legalDot}>·</Text>
            <TouchableOpacity
              onPress={() => void Linking.openURL("https://taxi-booking-app-ride-booking-front.vercel.app/privacy")}
            >
              <Text style={styles.legalLink}>{t.privacy}</Text>
            </TouchableOpacity>
            <Text style={styles.legalDot}>·</Text>
            <TouchableOpacity
              onPress={() => void Linking.openURL("https://taxi-booking-app-ride-booking-front.vercel.app/contact")}
            >
              <Text style={styles.legalLink}>{t.support}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={countryModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCountryModalOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setCountryModalOpen(false)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Select Country Code</Text>
            {COUNTRY_CODES.map((c) => (
              <TouchableOpacity
                key={`${c.flag}-${c.code}`}
                style={styles.countryOption}
                onPress={() => {
                  setCountryCode(c.code);
                  setCountryModalOpen(false);
                }}
              >
                <Text style={styles.countryOptionText}>
                  {c.flag} {c.name} ({c.code})
                </Text>
                {c.code === countryCode && (
                  <Ionicons name="checkmark" size={18} color={COLORS.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  flex: { flex: 1 },
  scroll: { padding: SPACING.xl, gap: 12 },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  backText: { color: COLORS.text, fontSize: 14, fontWeight: "600" },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(250, 204, 21, 0.14)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  badgeText: { color: COLORS.primary, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  title: { fontSize: 28, fontWeight: "800", color: COLORS.text, marginBottom: 6 },
  segment: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segmentBtn: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: RADIUS.sm },
  segmentBtnActive: { backgroundColor: COLORS.primary },
  segmentText: { color: COLORS.textMuted, fontWeight: "700", fontSize: 13 },
  segmentTextActive: { color: COLORS.primaryText },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  half: { flex: 1 },
  input: {
    height: 48,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    color: COLORS.text,
    fontSize: 15,
  },
  methodRow: { flexDirection: "row", gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pillActive: { backgroundColor: "rgba(250, 204, 21, 0.16)", borderColor: COLORS.primary },
  pillText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "600" },
  pillTextActive: { color: COLORS.primary },
  otpBtn: {
    height: 48,
    paddingHorizontal: 14,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    justifyContent: "center",
  },
  otpBtnText: { color: COLORS.primary, fontWeight: "700", fontSize: 13 },
  submitBtn: {
    marginTop: 8,
    height: 52,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  submitText: { color: COLORS.primaryText, fontSize: 16, fontWeight: "800" },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  langRow: { flexDirection: "row", gap: 6 },
  langPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  langPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  langText: { color: COLORS.textMuted, fontSize: 11, fontWeight: "700" },
  langTextActive: { color: COLORS.primaryText },
  countryBtn: {
    height: 48,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
  },
  countryText: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  inputError: { borderColor: COLORS.danger },
  errorText: { color: COLORS.danger, fontSize: 12, fontWeight: "600", marginTop: -6 },
  rememberRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  rememberText: { color: COLORS.textMuted, fontSize: 13 },
  googleBtn: {
    height: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  googleText: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  legalRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  legalLink: { color: COLORS.textMuted, fontSize: 12, textDecorationLine: "underline" },
  legalDot: { color: COLORS.textDim, fontSize: 12 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  modalTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800", marginBottom: 4 },
  countryOption: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  countryOptionText: { color: COLORS.text, fontSize: 14 },
});
