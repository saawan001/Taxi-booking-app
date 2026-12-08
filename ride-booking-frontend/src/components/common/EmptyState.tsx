import emptyRidesImg from "@/assets/images/empty-rides.jpg";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  showIllustration?: boolean;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  showIllustration = false,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.04]/50 px-6 py-12 text-center">
      {showIllustration && (
        <img
          src={emptyRidesImg}
          alt="No items"
          className="mb-5 h-32 w-48 rounded-xl object-cover mix-blend-multiply"
        />
      )}
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-zinc-400">{description}</p>
      {actionLabel && onAction && (
        <Button className="mt-5" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
