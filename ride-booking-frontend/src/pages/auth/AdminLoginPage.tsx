import { Shield } from "lucide-react";
import promoBusinessImg from "@/assets/images/promo-business.jpg";
import { LoginForm } from "@/components/forms/LoginForm";
import { AuthLayout } from "@/layouts/AuthLayout";

export function AdminLoginPage() {
  return (
    <AuthLayout
      title="Operations Console"
      subtitle="Authorized administrators only. Sign in with your admin credentials."
      imageSrc={promoBusinessImg}
      imageAlt="Executive city skyline from vehicle interior"
      portalLabel="Admin Access"
    >
      <div className="mb-6 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-xs text-zinc-400">
        <Shield className="h-4 w-4 shrink-0 text-zinc-100" />
        <span>Public signup is disabled for operations &amp; admin accounts.</span>
      </div>

      <LoginForm
        role="admin"
        emailLabel="Work email"
        emailPlaceholder="ops@rydr.com"
        submitLabel="Access Admin Dashboard"
        submittingLabel="Verifying..."
        demoLabel="Continue as Demo Admin"
      />
    </AuthLayout>
  );
}
