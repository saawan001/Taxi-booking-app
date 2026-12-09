import { Link } from "react-router-dom";
import { ArrowLeft, Car, Mail, Phone, ShieldCheck } from "lucide-react";

interface LegalPageProps {
  kind: "terms" | "privacy" | "contact";
}

export function LegalPage({ kind }: LegalPageProps) {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="border-b border-white/10 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950">
              <Car className="h-4 w-4" />
            </span>
            <span className="text-base font-bold uppercase tracking-[0.24em]">Rydr</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-[#FACC15]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        {kind === "privacy" && (
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-yellow-400/30 bg-yellow-400/10 px-3 py-1 text-xs font-semibold text-[#FACC15]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Privacy Policy
            </div>
            <h1 className="text-3xl font-extrabold text-white">Rydr Privacy Policy</h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              Effective Date: {new Date().getFullYear()}. Rydr Mobility respects your privacy and protects the personal data you share when booking solo or shared rides.
            </p>
            <section className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-zinc-300">
              <h2 className="font-bold text-white">1. Location &amp; GPS Data</h2>
              <p>
                We collect pickup, destination, and live GPS coordinates while you book or track a ride so we can match nearby drivers, calculate routes/fares, enable shared ride pooling, and provide live trip tracking.
              </p>
            </section>
            <section className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-zinc-300">
              <h2 className="font-bold text-white">2. Phone Number &amp; Identity</h2>
              <p>
                Your phone number and email are used for account authentication (password/OTP), ride verification OTPs, driver-passenger trip coordination, and transactional notifications. We never sell your contact details to third parties.
              </p>
            </section>
            <section className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-zinc-300">
              <h2 className="font-bold text-white">3. Payments &amp; Data Retention</h2>
              <p>
                Wallet balances, trip receipts, and refund records are stored securely. You may request account or data deletion anytime by contacting support@rydr.in.
              </p>
            </section>
          </div>
        )}

        {kind === "terms" && (
          <div className="space-y-6">
            <h1 className="text-3xl font-extrabold text-white">Rydr Terms of Service</h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              By creating an account or booking a ride on Rydr, you agree to the following terms.
            </p>
            <section className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-zinc-300">
              <h2 className="font-bold text-white">1. Ride Bookings &amp; Shared Pools</h2>
              <p>
                Estimated fares are calculated based on route distance, duration, and vehicle category. For Shared Rides, your fare automatically adjusts based on active co-riders and the selected split mode (Equal or Distance-Proportional), never exceeding your solo fare.
              </p>
            </section>
            <section className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-zinc-300">
              <h2 className="font-bold text-white">2. Cancellations &amp; Refunds</h2>
              <p>
                Rides may be cancelled prior to trip start. Paid wallet fares for eligible cancelled rides are automatically refunded to your Rydr wallet.
              </p>
            </section>
            <section className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-sm text-zinc-300">
              <h2 className="font-bold text-white">3. Safety &amp; Conduct</h2>
              <p>
                Passengers and driver partners must share accurate pickup/dropoff details, verify the 4-digit ride OTP before trip start, and follow local traffic and safety laws.
              </p>
            </section>
          </div>
        )}

        {kind === "contact" && (
          <div className="space-y-6">
            <h1 className="text-3xl font-extrabold text-white">Contact Rydr Support</h1>
            <p className="text-sm leading-relaxed text-zinc-400">
              Need help with a booking, fare split, refund, or driver verification? Reach our operations team directly.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <a
                href="mailto:support@rydr.in"
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 hover:border-[#FACC15]/40"
              >
                <Mail className="h-5 w-5 text-[#FACC15]" />
                <div>
                  <p className="text-xs text-zinc-400">Email Support</p>
                  <p className="font-semibold text-white">support@rydr.in</p>
                </div>
              </a>
              <a
                href="tel:+919876500000"
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 hover:border-[#FACC15]/40"
              >
                <Phone className="h-5 w-5 text-[#FACC15]" />
                <div>
                  <p className="text-xs text-zinc-400">24x7 Safety &amp; Ops Helpline</p>
                  <p className="font-semibold text-white">+91 98765 00000</p>
                </div>
              </a>
            </div>
            <div className="pt-2">
              <Link
                to="/customer/login"
                className="inline-flex items-center rounded-xl bg-[#FACC15] px-4 py-2.5 text-sm font-bold text-zinc-950 hover:bg-[#FDE047]"
              >
                Sign in to open a support ticket
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
