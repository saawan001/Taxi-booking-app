import { Link, Outlet } from "react-router-dom";
import { Car } from "lucide-react";
import { Button } from "@/components/ui/button";

export function GuestBookingLayout() {
  return (
    <div className="min-h-screen bg-[#09090b]">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#09090B]/95 text-white backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5 text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950 shadow-sm">
                <Car className="h-4 w-4" />
              </span>
              <span className="text-base font-bold uppercase tracking-[0.22em]">Rydr</span>
            </Link>
            <span className="hidden rounded-full border border-[#FACC15]/30 bg-[#FACC15]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#FACC15] sm:inline-block">
              Guest Fare Explorer
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Button asChild variant="ghost" size="sm" className="text-zinc-200 hover:text-white">
              <Link to="/customer/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/customer/signup">Create account</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
