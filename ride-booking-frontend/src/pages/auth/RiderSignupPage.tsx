import riderSignupImg from "@/assets/images/rider-signup.jpg";
import { SignupForm } from "@/components/forms/SignupForm";
import { AuthLayout } from "@/layouts/AuthLayout";

export function RiderSignupPage() {
  return (
    <AuthLayout
      title="Drive with Rydr"
      subtitle="Register as a driver partner and upload your documents for verification."
      imageSrc={riderSignupImg}
      imageAlt="Driver standing beside a modern black sedan"
      portalLabel="Driver Onboarding"
    >
      <SignupForm
        role="rider"
        loginPath="/rider/login"
        submitLabel="Submit Driver Application"
        submittingLabel="Submitting..."
        loginPrompt="Already registered?"
        emailPlaceholder="driver@example.com"
      />
    </AuthLayout>
  );
}
