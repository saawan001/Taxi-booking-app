import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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

  const isDriver = role === "rider";

  const handleSendOtp = async () => {
    if (!phone.trim() && !email.trim()) {
      Alert.alert("Missing contact", "Enter your phone number or email first.");
      return;
    }
    setSendingOtp(true);
    try {
      await authApi.sendOtp({
        phone: phone.trim() || null,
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
    setLoading(true);
    try {
      if (tab === "signup") {
        if (!firstName.trim() || !lastName.trim() || !email.trim() || !phone.trim() || password.length < 6) {
          Alert.alert("Incomplete form", "Fill all fields (password must be at least 6 characters).");
          setLoading(false);
          return;
        }
        const regRes = await authApi.register({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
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
      if (loginMethod === "otp") {
        if ((!phone.trim() && !email.trim()) || !otp.trim()) {
          Alert.alert("Missing OTP", "Enter your email/phone and the OTP code.");
          setLoading(false);
          return;
        }
      } else if ((!email.trim() && !phone.trim()) || !password) {
        Alert.alert("Missing credentials", "Enter your email/phone and password.");
        setLoading(false);
        return;
      }

      const res = await authApi.login({
        email: usePhone ? null : email.trim().toLowerCase() || null,
        phone: usePhone ? phone.trim() : null,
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
          {onBack && (
            <TouchableOpacity style={styles.backBtn} onPress={onBack}>
              <Ionicons name="arrow-back" size={20} color={COLORS.text} />
              <Text style={styles.backText}>Back</Text>
            </TouchableOpacity>
          )}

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
            {(["login", "signup"] as const).map((t) => (
              <TouchableOpacity
                key={t}
                onPress={() => setTab(t)}
                style={[styles.segmentBtn, tab === t && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, tab === t && styles.segmentTextActive]}>
                  {t === "login" ? "Sign In" : "Sign Up"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {tab === "signup" && (
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.half]}
                placeholder="First name"
                placeholderTextColor={COLORS.textDim}
                value={firstName}
                onChangeText={setFirstName}
              />
              <TextInput
                style={[styles.input, styles.half]}
                placeholder="Last name"
                placeholderTextColor={COLORS.textDim}
                value={lastName}
                onChangeText={setLastName}
              />
            </View>
          )}

          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor={COLORS.textDim}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <TextInput
            style={styles.input}
            placeholder={tab === "login" ? "Phone (optional if using email)" : "Phone number"}
            placeholderTextColor={COLORS.textDim}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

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
            <TextInput
              style={styles.input}
              placeholder="Password (6+ chars)"
              placeholderTextColor={COLORS.textDim}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          ) : (
            <View style={styles.row}>
              <TextInput
                style={[styles.input, styles.flex]}
                placeholder="Enter OTP"
                placeholderTextColor={COLORS.textDim}
                keyboardType="number-pad"
                value={otp}
                onChangeText={setOtp}
              />
              <TouchableOpacity
                style={styles.otpBtn}
                onPress={handleSendOtp}
                disabled={sendingOtp}
              >
                <Text style={styles.otpBtnText}>{sendingOtp ? "..." : "Send OTP"}</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            style={styles.submitBtn}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.primaryText} />
            ) : (
              <Text style={styles.submitText}>
                {tab === "login" ? "Sign In" : "Create Account"}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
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
});
