import customerSignupImg from "@/assets/images/customer-signup.jpg";
import { SignupForm } from "@/components/forms/SignupForm";
import { AuthLayout } from "@/layouts/AuthLayout";

export function CustomerSignupPage() {
  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join Rydr for reliable pickups, transparent fares, and live tracking."
      imageSrc={customerSignupImg}
      imageAlt="Passenger stepping into a modern black sedan"
      portalLabel="Customer Registration"
    >
      <SignupForm
        role="customer"
        loginPath="/customer/login"
        submitLabel="Create account"
        submittingLabel="Creating account..."
        loginPrompt="Already have an account?"
      />
    </AuthLayout>
  );
}
