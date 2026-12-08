import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { registerSchema, type RegisterFormValues } from "@/schemas/auth.schema";
import { authService } from "@/services/auth.service";
import { toast } from "@/store/toastStore";
import type { UserRole } from "@/types";
import { cn } from "@/utils/cn";
import { handleAppError } from "@/utils/errorHandler";

interface SignupFormProps {
  role: Extract<UserRole, "customer" | "rider">;
  loginPath: string;
  submitLabel: string;
  submittingLabel?: string;
  loginPrompt: string;
  emailPlaceholder?: string;
}

export function SignupForm({
  role,
  loginPath,
  submitLabel,
  submittingLabel = "Creating account...",
  loginPrompt,
  emailPlaceholder = "you@example.com",
}: SignupFormProps) {
  const { register: registerUser, isLoading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
  });

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const id = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [otpCooldown]);

  const handleSendOtp = async () => {
    if (sendingOtp || otpCooldown > 0) return;
    const ok = await trigger(["email", "phone"]);
    if (!ok) return;

    const emailVal = watch("email")?.trim().toLowerCase() || null;
    const phoneVal = watch("phone")?.replace(/[\s()-]/g, "").trim() || null;

    setSendingOtp(true);
    try {
      await authService.sendOtp({ email: emailVal, phone: phoneVal, role });
      setOtpSent(true);
      setOtpCooldown(30);
      toast.success("OTP sent", "Check your email or phone for the verification code.");
    } catch (err) {
      const normalized = handleAppError(err, "auth.sendOtp");
      toast.error("Failed to send OTP", normalized.message);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    const code = otpInput.trim();
    if (!/^[0-9]{4,6}$/.test(code)) {
      toast.error("Invalid OTP", "Enter a 4 to 6 digit OTP.");
      return;
    }
    const phoneVal = watch("phone")?.replace(/[\s()-]/g, "").trim() || "";
    setVerifyingOtp(true);
    try {
      await authService.verifyPhone({ phone: phoneVal, otp: code });
      setOtpVerified(true);
      toast.success("Contact verified");
    } catch {
      toast.error("Verification failed", "Please check the OTP and try again.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  const passwordValue = watch("password") ?? "";
  const passwordChecks = [
    { label: "6–8 characters", met: passwordValue.length >= 6 && passwordValue.length <= 8 },
    { label: "Uppercase letter", met: /[A-Z]/.test(passwordValue) },
    { label: "Lowercase letter", met: /[a-z]/.test(passwordValue) },
    { label: "Number", met: /[0-9]/.test(passwordValue) },
    { label: "No spaces", met: passwordValue.length > 0 && /^\S+$/.test(passwordValue) },
  ];

  const onSubmit = async (values: RegisterFormValues) => {
    await registerUser(
      {
        first_name: values.first_name,
        last_name: values.last_name,
        email: values.email,
        phone: values.phone,
        password: values.password,
        role,
        referral_code: values.referral_code?.trim() || null,
      },
      loginPath
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="first_name">First name</Label>
          <Input
            id="first_name"
            autoComplete="given-name"
            placeholder="Aarav"
            maxLength={20}
            aria-invalid={Boolean(errors.first_name)}
            {...register("first_name")}
          />
          {errors.first_name && (
            <p role="alert" className="text-xs text-red-600">
              {errors.first_name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="last_name">Last name</Label>
          <Input
            id="last_name"
            autoComplete="family-name"
            placeholder="Sharma"
            maxLength={20}
            aria-invalid={Boolean(errors.last_name)}
            {...register("last_name")}
          />
          {errors.last_name && (
            <p role="alert" className="text-xs text-red-600">
              {errors.last_name.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={emailPlaceholder}
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
          {errors.email && (
            <p role="alert" className="text-xs text-red-600">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone number</Label>
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            inputMode="numeric"
            placeholder="9876543210"
            maxLength={10}
            aria-invalid={Boolean(errors.phone)}
            {...register("phone")}
          />
          {errors.phone && (
            <p role="alert" className="text-xs text-red-600">
              {errors.phone.message}
            </p>
          )}
        </div>
      </div>

      {/* Contact OTP Verification */}
      <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <KeyRound className="h-3.5 w-3.5 text-[#FACC15]" />
            <span className="font-medium text-zinc-200">
              {otpVerified ? "Contact verified" : "Phone / Email OTP Verification"}
            </span>
          </div>
          {otpVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              Verified
            </span>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sendingOtp || otpCooldown > 0}
              onClick={() => void handleSendOtp()}
              className="h-7 px-3 text-[11px]"
            >
              {sendingOtp ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : otpCooldown > 0 ? (
                `Resend (${otpCooldown}s)`
              ) : (
                "Send OTP"
              )}
            </Button>
          )}
        </div>

        {otpSent && !otpVerified && (
          <div className="flex gap-2">
            <Input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="Enter 4-6 digit OTP"
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
              className="h-9 font-mono tracking-[0.25em]"
            />
            <Button
              type="button"
              size="sm"
              disabled={verifyingOtp}
              onClick={() => void handleVerifyOtp()}
              className="h-9 shrink-0 px-4"
            >
              {verifyingOtp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Verify"}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Password (6–8 characters)</Label>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="6 to 8 characters"
            maxLength={8}
            className="pr-10"
            aria-invalid={Boolean(errors.password)}
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-400 hover:text-neutral-700"
            aria-label="Toggle password visibility"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && (
          <p role="alert" className="text-xs text-red-600">
            {errors.password.message}
          </p>
        )}

        <ul className="grid grid-cols-2 gap-x-3 gap-y-1 pt-1 text-[11px]">
          {passwordChecks.map((rule) => (
            <li
              key={rule.label}
              className={cn(
                "flex items-center gap-1.5 transition-colors",
                rule.met ? "text-emerald-700" : "text-neutral-400"
              )}
            >
              <Check className={cn("h-3 w-3 shrink-0", rule.met ? "opacity-100" : "opacity-40")} />
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="confirm_password">Confirm password</Label>
        <Input
          id="confirm_password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Re-enter password"
          maxLength={8}
          aria-invalid={Boolean(errors.confirm_password)}
          {...register("confirm_password")}
        />
        {errors.confirm_password && (
          <p role="alert" className="text-xs text-red-600">
            {errors.confirm_password.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="referral_code">Referral code (optional)</Label>
        <Input
          id="referral_code"
          autoComplete="off"
          placeholder="Optional referral code"
          maxLength={20}
          aria-invalid={Boolean(errors.referral_code)}
          {...register("referral_code")}
        />
        {errors.referral_code && (
          <p role="alert" className="text-xs text-red-600">
            {errors.referral_code.message}
          </p>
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

      <p className="text-center text-sm text-zinc-400">
        {loginPrompt}{" "}
        <Link to={loginPath} className="font-semibold text-white hover:text-[#FACC15] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
