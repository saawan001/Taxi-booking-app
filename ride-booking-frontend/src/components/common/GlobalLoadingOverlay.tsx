import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useLoadingStore } from "@/store/loadingStore";

/**
 * Full-screen loading overlay that appears when API requests take longer than 300ms,
 * preventing flicker on fast responses while giving clear feedback on slow ones.
 */
export function GlobalLoadingOverlay() {
  const activeRequests = useLoadingStore((s) => s.activeRequests);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (activeRequests === 0) {
      setVisible(false);
      return;
    }

    const timer = setTimeout(() => {
      setVisible(true);
    }, 300);

    return () => clearTimeout(timer);
  }, [activeRequests]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/60 backdrop-blur-[3px]"
    >
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/15 bg-[#111318] px-7 py-6 shadow-2xl">
        <Loader2 className="h-8 w-8 animate-spin text-[#FACC15]" />
        <div className="text-center">
          <p className="text-sm font-semibold text-white">Loading...</p>
          <p className="mt-0.5 text-xs text-zinc-400">
            Waiting for server response
          </p>
        </div>
      </div>
    </div>
  );
}
