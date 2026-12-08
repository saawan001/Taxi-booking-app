import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Ambulance,
  Ban,
  Car,
  Flame,
  Headphones,
  PackageSearch,
  PawPrint,
  Share2,
  ShieldAlert,
  Siren,
  Wrench,
} from "lucide-react";
import { Modal } from "@/components/common/Modal";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/authStore";
import { toast } from "@/store/toastStore";
import { cn } from "@/utils/cn";

export type SafetyPerspective = "customer" | "rider";

interface SafetyFeatureItem {
  id: string;
  title: string;
  description: string;
  tag: string;
  icon: typeof Siren;
  accent?: "red" | "yellow";
}

export const PASSENGER_SAFETY_FEATURES: SafetyFeatureItem[] = [
  {
    id: "sos-panic",
    title: "SOS Panic Button (Police, Ambulance & Fire)",
    description:
      "One-tap emergency dispatch that shares your live GPS coordinates, vehicle plate, and trip ID with Police, Ambulance, or Fire services.",
    tag: "Coming Soon",
    icon: Siren,
    accent: "red",
  },
  {
    id: "live-support",
    title: "24/7 Live Safety Support",
    description:
      "Instant priority escalation to a live safety agent with full trip telemetry and audio-check assistance.",
    tag: "Coming Soon",
    icon: Headphones,
  },
  {
    id: "share-family",
    title: "Share Live Ride Details with Family",
    description:
      "Send a real-time tracking link with route progress, driver profile, and live ETA to trusted family members.",
    tag: "Coming Soon",
    icon: Share2,
  },
  {
    id: "lost-theft",
    title: "Lost Items & Theft Resolution",
    description:
      "Report left-behind belongings or theft immediately to lock trip logs, connect with the driver, and file a priority recovery ticket.",
    tag: "Coming Soon",
    icon: PackageSearch,
  },
  {
    id: "breakdown-tire",
    title: "Breakdown & Tire Puncture Backup",
    description:
      "Automatic replacement vehicle dispatch and zero-penalty fare adjustment if your ride breaks down or gets a flat tire.",
    tag: "Coming Soon",
    icon: Wrench,
  },
  {
    id: "impaired-driver",
    title: "Impaired Driver / Illegal Substance Flag",
    description:
      "Report suspected drunk driving, unsafe conduct, or illegal substances to immediately end the trip and alert Operations.",
    tag: "Coming Soon",
    icon: Ban,
    accent: "red",
  },
];

export const DRIVER_SAFETY_FEATURES: SafetyFeatureItem[] = [
  {
    id: "driver-sos",
    title: "Driver SOS Panic (Police, Ambulance & Fire)",
    description:
      "Discreet one-tap emergency trigger broadcasting live vehicle telemetry and cabin alert status to Police, Ambulance, or Fire.",
    tag: "Coming Soon",
    icon: Siren,
    accent: "red",
  },
  {
    id: "driver-weapons-animals",
    title: "Weapons, Prohibited Items & Animal Policy",
    description:
      "Zero-penalty trip cancellation and instant safety logging if a passenger carries weapons, hazardous cargo, or unapproved animals.",
    tag: "Coming Soon",
    icon: PawPrint,
    accent: "red",
  },
  {
    id: "driver-intoxicated",
    title: "Drunk Passenger & Illegal Substance",
    description:
      "Protected ride refusal and immediate incident reporting for intoxicated, abusive passengers or suspected illegal substances.",
    tag: "Coming Soon",
    icon: ShieldAlert,
    accent: "red",
  },
  {
    id: "driver-breakdown",
    title: "Vehicle Breakdown & Tire Puncture Assist",
    description:
      "Request roadside recovery and auto-reassign the passenger to a nearby partner without hurting your completion score.",
    tag: "Coming Soon",
    icon: Wrench,
  },
  {
    id: "driver-live-support",
    title: "24/7 Priority Driver Support",
    description:
      "Direct line to the Operations Console for route disputes, passenger no-shows, or urgent on-road incidents.",
    tag: "Coming Soon",
    icon: Headphones,
  },
  {
    id: "driver-family-share",
    title: "Share Shift Location with Family",
    description:
      "Share your active shift status and live location with trusted family contacts during late-night or intercity runs.",
    tag: "Coming Soon",
    icon: Share2,
  },
];

interface SafetyComingSoonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultPerspective?: SafetyPerspective;
}

export function SafetyComingSoonModal({
  open,
  onOpenChange,
  defaultPerspective = "customer",
}: SafetyComingSoonModalProps) {
  const { isAuthenticated, user } = useAuthStore();
  const lockedPerspective: SafetyPerspective | null =
    isAuthenticated && user?.role === "rider"
      ? "rider"
      : isAuthenticated && user?.role === "customer"
        ? "customer"
        : null;

  const [perspective, setPerspective] = useState<SafetyPerspective>(
    lockedPerspective ?? defaultPerspective
  );

  useEffect(() => {
    if (open) {
      setPerspective(lockedPerspective ?? defaultPerspective);
    }
  }, [open, defaultPerspective, lockedPerspective]);

  const activePerspective = lockedPerspective ?? perspective;
  const features =
    activePerspective === "customer"
      ? PASSENGER_SAFETY_FEATURES
      : DRIVER_SAFETY_FEATURES;

  const modalDescription =
    lockedPerspective === "customer"
      ? "Upcoming real-time protection tools for passengers."
      : lockedPerspective === "rider"
        ? "Upcoming real-time protection tools for driver partners."
        : "Upcoming real-time protection tools for both passengers and driver partners.";

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Safety & Emergency Hub"
      description={modalDescription}
      className="max-h-[88vh] overflow-y-auto sm:max-w-2xl"
      footer={
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Perspective Switcher (only shown when not logged in as a passenger or driver) */}
        {!lockedPerspective && (
          <div className="flex gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1">
            <button
              type="button"
              onClick={() => setPerspective("customer")}
              className={cn(
                "flex-1 cursor-pointer rounded-full py-2 text-xs font-semibold uppercase tracking-wider transition-all",
                activePerspective === "customer"
                  ? "bg-[#FACC15] text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              Passenger Perspective
            </button>
            <button
              type="button"
              onClick={() => setPerspective("rider")}
              className={cn(
                "flex-1 cursor-pointer rounded-full py-2 text-xs font-semibold uppercase tracking-wider transition-all",
                activePerspective === "rider"
                  ? "bg-[#FACC15] text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              Driver Perspective
            </button>
          </div>
        )}

        {/* Emergency Quick Preview Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/25 bg-red-500/10 p-3">
          <div className="flex items-center gap-2 text-xs text-red-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span>Emergency Dispatch Preview (Coming Soon)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "Police 112", icon: Siren },
              { label: "Ambulance 108", icon: Ambulance },
              { label: "Fire 101", icon: Flame },
            ].map((svc) => (
              <button
                key={svc.label}
                type="button"
                onClick={() =>
                  toast.info(`${svc.label} one-tap SOS dispatch is coming soon.`)
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-400/35 bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-200 transition-colors hover:bg-red-500/30"
              >
                <svc.icon className="h-3 w-3" />
                {svc.label}
              </button>
            ))}
          </div>
        </div>

        {/* Feature Cards */}
        <div className="grid gap-3 sm:grid-cols-2">
          {features.map((item) => {
            const Icon = item.icon;
            const isRed = item.accent === "red";
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/20"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        isRed
                          ? "bg-red-500/15 text-red-400"
                          : "bg-yellow-400/15 text-[#FACC15]"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="rounded-full border border-yellow-400/30 bg-yellow-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FACC15]">
                      {item.tag}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-semibold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5 text-xs text-zinc-400">
          <Car className="h-4 w-4 shrink-0 text-[#FACC15]" />
          <span>
            All SOS, live sharing, breakdown recovery, and incident resolution tools are
            rolling out in an upcoming release.
          </span>
        </div>
      </div>
    </Modal>
  );
}
