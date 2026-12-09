import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { loginSchema, type LoginFormValues } from "@/schemas/auth.schema";
import { authService } from "@/services/auth.service";
import { AUTH_COPY, useLanguageStore } from "@/store/languageStore";
import { toast } from "@/store/toastStore";
import type { UserRole } from "@/types";
import { cn } from "@/utils/cn";
import { handleAppError } from "@/utils/errorHandler";

const COUNTRY_CODES = [
  { code: "+91", flag: "🇮🇳", label: "India (+91)" },
  { code: "+1", flag: "🇺🇸", label: "USA (+1)" },
  { code: "+44", flag: "🇬🇧", label: "UK (+44)" },
  { code: "+971", flag: "🇦🇪", label: "UAE (+971)" },
  { code: "+61", flag: "🇦🇺", label: "Australia (+61)" },
];

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: () => void };
        };
      };
    };
  }
}

interface LoginFormProps {
  role: UserRole;
  emailLabel?: string;
  emailPlaceholder?: string;
  submitLabel: string;
  submittingLabel?: string;
  demoLabel?: string;
  forgotPasswordPath?: string;
  hideGuestExplore?: boolean;
  onSuccess?: () => void;
  footer?: ReactNode;
}

export function LoginForm({
  role,
  emailLabel = "Email address",
  emailPlaceholder = "you@example.com",
  submitLabel,
  submittingLabel = "Signing in...",
  forgotPasswordPath,
  hideGuestExplore = false,
  onSuccess,
  footer,
}: LoginFormProps) {
  const { login, loginWithGoogle, isLoading } = useAuth();
  const language = useLanguageStore((s) => s.language);
  const t = AUTH_COPY[language];
  const [showPassword, setShowPassword] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [countryCode, setCountryCode] = useState("+91");
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return localStorage.getItem("rydr_remember_me") !== "false";
    } catch {
      return true;
    }
  });
  const [googleLoading, setGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: {
      mode: "email",
      authMethod: "password",
      email: "",
      phone: "",
      password: "",
      otp: "",
    },
  });

  const mode = watch("mode");
  const authMethod = watch("authMethod");
  const supportsOtp = role === "customer" || role === "rider";

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const id = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [otpCooldown]);

  const handleSendOtp = async () => {
    if (!supportsOtp || sendingOtp || otpCooldown > 0) return;
    const validTarget = await trigger(mode);
    if (!validTarget) return;

    const emailVal = watch("email")?.trim().toLowerCase() || null;
    const rawPhone = watch("phone")?.replace(/[\s()-]/g, "").trim() || "";
    const phoneVal = rawPhone
      ? countryCode === "+91"
        ? rawPhone
        : `${countryCode}${rawPhone}`
      : null;

    setSendingOtp(true);
    try {
      await authService.sendOtp({
        email: mode === "email" ? emailVal : null,
        phone: mode === "phone" ? phoneVal : null,
        role: role as Extract<UserRole, "customer" | "rider">,
      });
      setOtpCooldown(30);
      toast.success("OTP sent", `Check your ${mode === "email" ? "email" : "phone"} for the verification code.`);
    } catch (err) {
      const normalized = handleAppError(err, "auth.sendOtp");
      toast.error("Failed to send OTP", normalized.message);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleModeChange = (nextMode: "email" | "phone") => {
    if (nextMode === mode) return;
    setValue("mode", nextMode);
    clearErrors(["email", "phone"]);
  };

  const handleAuthMethodChange = (nextMethod: "password" | "otp") => {
    if (nextMethod === authMethod) return;
    setValue("authMethod", nextMethod);
    clearErrors(["password", "otp"]);
  };

  const onSubmit = async (values: LoginFormValues) => {
    try {
      localStorage.setItem("rydr_remember_me", rememberMe ? "true" : "false");
    } catch {
      // ignore
    }
    const normalizedEmail = values.email?.trim().toLowerCase() || null;
    const rawPhone = values.phone?.replace(/[\s()-]/g, "").trim() || "";
    const normalizedPhone = rawPhone
      ? countryCode === "+91"
        ? rawPhone
        : `${countryCode}${rawPhone}`
      : null;

    const ok = await login(
      {
        email: values.mode === "email" ? normalizedEmail : null,
        phone: values.mode === "phone" ? normalizedPhone : null,
        password: values.authMethod === "password" ? values.password : null,
        otp: supportsOtp && values.authMethod === "otp" ? values.otp?.trim() : null,
        role,
      },
      role,
      onSuccess ? { skipNavigate: true } : undefined
    );
    if (ok && onSuccess) {
      onSuccess();
    }
  };

  const handleGoogleSignIn = async () => {
    if (!supportsOtp || googleLoading) return;
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
    if (!clientId) {
      toast.info(
        "Google Sign-In setup required",
        "Set VITE_GOOGLE_CLIENT_ID in your Vercel/frontend environment variables to enable Google OAuth."
      );
      return;
    }

    setGoogleLoading(true);
    try {
      if (!window.google?.accounts?.oauth2) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://accounts.google.com/gsi/client";
          script.async = true;
          script.defer = true;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Failed to load Google Sign-In script"));
          document.head.appendChild(script);
        });
      }

      const tokenClient = window.google?.accounts?.oauth2?.initTokenClient({
        client_id: clientId,
        scope: "openid email profile",
        callback: async (resp) => {
          setGoogleLoading(false);
          if (resp.error || !resp.access_token) {
            toast.error("Google sign in cancelled", resp.error || "No access token received.");
            return;
          }
          const ok = await loginWithGoogle(
            { access_token: resp.access_token },
            role as Extract<UserRole, "customer" | "rider">,
            onSuccess ? { skipNavigate: true } : undefined
          );
          if (ok && onSuccess) {
            onSuccess();
          }
        },
      });
      tokenClient?.requestAccessToken();
    } catch (err) {
      setGoogleLoading(false);
      toast.error("Google Sign-In unavailable", handleAppError(err, "auth.googleScript").message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="grid grid-cols-2 rounded-lg border border-white/10 bg-white/[0.04] p-1" role="tablist" aria-label="Sign in method">
        {(["email", "phone"] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={mode === option}
            onClick={() => handleModeChange(option)}
            className={cn(
              "rounded-md py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer",
              mode === option
                ? "bg-[#FACC15] text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:text-white"
            )}
          >
            {option === "email" ? t.emailTab : t.phoneTab}
          </button>
        ))}
      </div>

      {mode === "email" ? (
        <div key="email-field" className="space-y-1.5">
          <Label htmlFor="email">{emailLabel === "Email address" ? t.emailLabel : emailLabel}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={emailPlaceholder}
            className={errors.email ? "border-red-500/80 focus-visible:ring-red-500/40" : ""}
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
          {errors.email && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {errors.email.message}
            </p>
          )}
        </div>
      ) : (
        <div key="phone-field" className="space-y-1.5">
          <Label htmlFor="phone">{t.phoneLabel}</Label>
          <div className="flex gap-2">
            <select
              aria-label="Country code"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="h-10 shrink-0 cursor-pointer rounded-md border border-white/15 bg-white/[0.04] px-2.5 text-sm text-zinc-100 outline-none focus:border-[#FACC15]"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={`${c.flag}-${c.code}`} value={c.code} className="bg-zinc-950 text-zinc-100">
                  {c.flag} {c.code}
                </option>
              ))}
            </select>
            <Input
              id="phone"
              type="tel"
              autoComplete="tel"
              inputMode="numeric"
              placeholder="9876543210"
              maxLength={12}
              className={errors.phone ? "border-red-500/80 focus-visible:ring-red-500/40" : ""}
              aria-invalid={Boolean(errors.phone)}
              {...register("phone")}
            />
          </div>
          {errors.phone && (
            <p role="alert" className="text-xs font-medium text-red-400">
              {errors.phone.message}
            </p>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={supportsOtp && authMethod === "otp" ? "otp" : "password"}>
            {supportsOtp && authMethod === "otp" ? "One-Time Passcode (OTP)" : "Password"}
          </Label>

          {supportsOtp ? (
            <div
              className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.04] p-0.5"
              role="tablist"
              aria-label="Verification method"
            >
              {(
                [
                  { id: "password", label: "Password" },
                  { id: "otp", label: "OTP" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="tab"
                  aria-selected={authMethod === option.id}
                  onClick={() => handleAuthMethodChange(option.id)}
                  className={cn(
                    "cursor-pointer rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                    authMethod === option.id
                      ? "bg-[#FACC15] text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : (
            forgotPasswordPath && (
              <Link
                to={forgotPasswordPath}
                className="text-xs font-medium text-zinc-400 hover:text-[#FACC15]"
              >
                Forgot password?
              </Link>
            )
          )}
        </div>

        {supportsOtp && authMethod === "otp" ? (
          <div key="otp-field" className="space-y-1.5">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FACC15]" />
                <Input
                  id="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="• • • •"
                  maxLength={6}
                  className="pl-9 font-mono tracking-[0.3em]"
                  aria-invalid={Boolean(errors.otp)}
                  {...register("otp")}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={sendingOtp || otpCooldown > 0}
                onClick={() => void handleSendOtp()}
                className="shrink-0"
              >
                {sendingOtp ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : otpCooldown > 0 ? (
                  `Resend (${otpCooldown}s)`
                ) : (
                  "Send OTP"
                )}
              </Button>
            </div>
            <p className="text-[11px] text-zinc-400">
              Click Send OTP, then enter your 4–6 digit code to sign in.
            </p>
            {errors.otp && (
              <p role="alert" className="text-xs text-red-500">
                {errors.otp.message}
              </p>
            )}
          </div>
        ) : (
          <div key="password-field" className="space-y-1.5">
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="6 to 64 characters"
                maxLength={64}
                className="pr-10"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-zinc-400 hover:text-white"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              {errors.password ? (
                <p role="alert" className="text-xs text-red-500">
                  {errors.password.message}
                </p>
              ) : (
                <span />
              )}
              {supportsOtp && forgotPasswordPath && (
                <Link
                  to={forgotPasswordPath}
                  className="text-xs font-medium text-zinc-400 hover:text-[#FACC15]"
                >
                  Forgot password?
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300 select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-[#FACC15]"
          />
          {t.rememberMe}
        </label>
        {supportsOtp && forgotPasswordPath && (
          <Link
            to={forgotPasswordPath}
            className="text-xs font-medium text-zinc-400 hover:text-[#FACC15]"
          >
            {t.forgotPassword}
          </Link>
        )}
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {submittingLabel}
          </>
        ) : (
          submitLabel
        )}
      </Button>

      {supportsOtp && (
        <>
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-[#09090b] px-2 text-zinc-500">{t.orContinueWith}</span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full gap-2"
            disabled={googleLoading || isLoading}
            onClick={() => void handleGoogleSignIn()}
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.1 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
            )}
            {t.continueWithGoogle}
          </Button>
        </>
      )}

      {role === "customer" && !hideGuestExplore && (
        <>
          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#09090b] px-2 text-zinc-400">Or check fares first</span>
            </div>
          </div>

          <Button asChild type="button" variant="outline" size="lg" className="w-full">
            <Link to="/book-ride">
              <MapPin className="h-4 w-4 text-[#FACC15]" />
              Explore Rides &amp; Fares as Guest
            </Link>
          </Button>
        </>
      )}

      {footer}
    </form>
  );
}
