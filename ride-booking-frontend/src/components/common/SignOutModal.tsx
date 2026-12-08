import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useAuth } from "@/hooks/useAuth";

interface SignOutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  redirectTo: string;
}

/** Shared sign-out confirmation modal used across Customer, Rider, and Manager layouts. */
export function SignOutModal({ open, onOpenChange, redirectTo }: SignOutModalProps) {
  const { logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleConfirm = async () => {
    setSigningOut(true);
    try {
      await logout(redirectTo);
      onOpenChange(false);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Sign out of Rydr?"
      description="You will be signed out of your current session and returned to the login page."
      confirmLabel="Sign out"
      destructive
      loading={signingOut}
      onConfirm={() => void handleConfirm()}
    />
  );
}

