import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore } from "@/store/toastStore";
import { cn } from "@/utils/cn";

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-4 top-4 z-[1250] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role="status"
          className={cn(
            "flex items-start gap-3 rounded-xl border bg-[#111318]/95 p-4 text-zinc-100 shadow-2xl backdrop-blur-md transition-all animate-in fade-in slide-in-from-top-2",
            item.variant === "error" && "border-red-500/40 bg-red-950/90",
            item.variant === "success" && "border-emerald-500/40 bg-emerald-950/90",
            item.variant === "warning" && "border-yellow-400/40 bg-yellow-950/90",
            item.variant === "default" && "border-white/15"
          )}
        >
          {item.variant === "success" && (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          )}
          {item.variant === "error" && (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          )}
          {item.variant === "warning" && (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          )}
          {item.variant === "default" && (
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-zinc-300" />
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-white">{item.title}</p>
            {item.description && (
              <p className="mt-0.5 break-words text-xs text-zinc-400">
                {item.description}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => removeToast(item.id)}
            className="rounded-md p-1 text-neutral-400 transition-colors hover:bg-black/5 hover:text-zinc-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
