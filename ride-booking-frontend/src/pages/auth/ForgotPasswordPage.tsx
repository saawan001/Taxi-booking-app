import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import customerLoginImg from "@/assets/images/customer-login.jpg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout } from "@/layouts/AuthLayout";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordFormValues,
  type ResetPasswordFormValues,
} from "@/schemas/auth.schema";
import { authService } from "@/services/auth.service";
import { toast } from "@/store/toastStore";
import { handleAppError } from "@/utils/errorHandler";

export function ForgotPasswordPage() {
  const location = useLocation();
  const isRider = location.pathname.startsWith("/rider");
  const backPath = isRider ? "/rider/login" : "/customer/login";

  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [loading, setLoading] = useState(false);

  const requestForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const resetForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onRequestSubmit = async (values: ForgotPasswordFormValues) => {
    setLoading(true);
    try {
      await authService.forgotPassword(values.email, isRider ? 2 : 1);
      toast.success("Reset instructions sent", "Check your email for the reset token.");
      setStep("reset");
    } catch (err) {
      const normalized = handleAppError(err, "auth.forgotPassword");
      toast.error("Request failed", normalized.message);
    } finally {
      setLoading(false);
    }
  };

  const onResetSubmit = async (values: ResetPasswordFormValues) => {
    setLoading(true);
    try {
      await authService.resetPassword(values);
      toast.success("Password updated", "You can now sign in with your new password.");
      setStep("done");
    } catch (err) {
      const normalized = handleAppError(err, "auth.resetPassword");
      toast.error("Reset failed", normalized.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your registered email to receive a password reset code."
      imageSrc={customerLoginImg}
      imageAlt="Modern sedan at city curb"
      portalLabel="Account Recovery"
    >
      {step === "request" && (
        <form onSubmit={requestForm.handleSubmit(onRequestSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              {...requestForm.register("email")}
            />
            {requestForm.formState.errors.email && (
              <p className="text-xs text-red-600">
                {requestForm.formState.errors.email.message}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              "Send reset code"
            )}
          </Button>
          <button
            type="button"
            onClick={() => setStep("reset")}
            className="w-full text-center text-xs font-medium text-zinc-400 hover:text-zinc-100"
          >
            Already have a reset token?
          </button>
        </form>
      )}

      {step === "reset" && (
        <form onSubmit={resetForm.handleSubmit(onResetSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="token">Reset token</Label>
            <Input id="token" placeholder="Paste token from email" {...resetForm.register("token")} />
            {resetForm.formState.errors.token && (
              <p className="text-xs text-red-600">{resetForm.formState.errors.token.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              type="password"
              placeholder="At least 6 characters"
              {...resetForm.register("password")}
            />
            {resetForm.formState.errors.password && (
              <p className="text-xs text-red-600">{resetForm.formState.errors.password.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm_password">Confirm password</Label>
            <Input
              id="confirm_password"
              type="password"
              placeholder="Re-enter password"
              {...resetForm.register("confirm_password")}
            />
            {resetForm.formState.errors.confirm_password && (
              <p className="text-xs text-red-600">
                {resetForm.formState.errors.confirm_password.message}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? "Updating..." : "Reset password"}
          </Button>
        </form>
      )}

      {step === "done" && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
          <h3 className="mt-3 text-base font-semibold text-white">Password reset complete</h3>
          <p className="mt-1 text-sm text-zinc-300">
            Your password has been updated. Return to sign in.
          </p>
        </div>
      )}

      <div className="mt-6">
        <Link
          to={backPath}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-400 hover:text-[#FACC15]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to sign in
        </Link>
      </div>
    </AuthLayout>
  );
}
