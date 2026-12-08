import { Badge, type BadgeProps } from "@/components/ui/badge";
import { BOOKING_STATUS_LABELS } from "@/constants";

const STATUS_VARIANTS: Record<string, BadgeProps["variant"]> = {
  completed: "success",
  approved: "success",
  paid: "success",
  resolved: "success",
  active: "success",
  in_progress: "default",
  accepted: "default",
  driver_assigned: "default",
  arrived: "default",
  pending: "warning",
  searching: "warning",
  open: "warning",
  cancelled: "destructive",
  rejected: "destructive",
  failed: "destructive",
  refunded: "secondary",
  closed: "secondary",
};

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const variant = STATUS_VARIANTS[normalized] ?? "outline";
  const label = BOOKING_STATUS_LABELS[normalized] ?? status.replace(/_/g, " ");
  return <Badge variant={variant} className="capitalize">{label}</Badge>;
}
