import { Link } from "react-router-dom";
import riderLoginImg from "@/assets/images/rider-login.jpg";
import { LoginForm } from "@/components/forms/LoginForm";
import { AuthLayout } from "@/layouts/AuthLayout";

export function RiderLoginPage() {
  return (
    <AuthLayout
      title="Driver Partner Sign In"
      subtitle="Go online, accept ride requests, and track your daily earnings."
      imageSrc={riderLoginImg}
      imageAlt="Driver cockpit view on city street"
      portalLabel="Driver Portal"
    >
      <LoginForm
        role="rider"
        emailPlaceholder="driver@example.com"
        submitLabel="Sign in as Driver"
        demoLabel="Continue as Demo Driver"
        forgotPasswordPath="/rider/forgot-password"
        footer={
          <p className="text-center text-sm text-zinc-400">
            Want to drive with Rydr?{" "}
            <Link to="/rider/signup" className="font-semibold text-white hover:underline">
              Apply as a driver
            </Link>
          </p>
        }
      />
    </AuthLayout>
  );
}
