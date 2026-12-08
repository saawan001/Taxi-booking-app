import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Car,
  Pause,
  Play,
  Radar,
  ShieldAlert,
  Snowflake,
  Sparkles,
  X,
} from "lucide-react";
import {
  LandingInfoModal,
  type InfoModalTopic,
} from "@/components/common/LandingInfoModal";
import {
  DRIVER_SAFETY_FEATURES,
  PASSENGER_SAFETY_FEATURES,
  SafetyComingSoonModal,
  type SafetyPerspective,
} from "@/components/common/SafetyComingSoonModal";
import { LoginForm } from "@/components/forms/LoginForm";
import customerSignupImg from "@/assets/images/customer-signup.jpg";
import heroRideImg from "@/assets/images/hero-ride.jpg";
import promoBusinessImg from "@/assets/images/promo-business.jpg";
import riderLoginImg from "@/assets/images/rider-login.jpg";
import vehicleMotoImg from "@/assets/images/vehicle-moto.jpg";
import vehicleSedanImg from "@/assets/images/vehicle-sedan.jpg";
import vehicleSuvImg from "@/assets/images/vehicle-suv.jpg";
import { LocationAutocompleteInput } from "@/components/forms/LocationAutocompleteInput";
import { RideMap } from "@/components/maps/RideMap";
import { Button } from "@/components/ui/button";
import { locationService } from "@/services/location.service";
import { useAuthStore } from "@/store/authStore";
import { useBookingStore } from "@/store/bookingStore";
import { cn } from "@/utils/cn";

const FLEET_SHOWCASE = [
  {
    name: "RydrGo",
    tag: "Urban Compact",
    description:
      "Quiet, efficient city sedans calibrated for everyday commutes with upfront fares.",
    capacity: "4 seats",
    image: vehicleSedanImg,
  },
  {
    name: "RydrXL",
    tag: "Executive / Group",
    description:
      "Spacious SUVs built for families, corporate teams, and airport transfers.",
    capacity: "6 seats",
    image: vehicleSuvImg,
  },
  {
    name: "RydrMoto",
    tag: "Rapid Transit",
    description:
      "Agile two-wheeler dispatch engineered to bypass peak-hour congestion.",
    capacity: "1 seat",
    image: vehicleMotoImg,
  },
];

const SERVICE_PILLARS = [
  {
    id: "mobility",
    label: "Smart Mobility",
    eyebrow: "On-Demand Dispatch",
    title: "Seamless city rides, routed in real time",
    description:
      "Intelligent matching connects you to the nearest verified driver in seconds, with OpenStreetMap polylines and transparent fare breakdowns before you confirm.",
    image: heroRideImg,
    highlights: [
      "Instant GPS area detection via reverse geocoding",
      "Upfront route distance, ETA, and promo code support",
      "Real-time driver tracking from pickup to drop-off",
    ],
    ctaLabel: "Book a ride",
    ctaTo: "/customer/book-ride",
  },
  {
    id: "safety",
    label: "Safety Ecosystem",
    eyebrow: "Verified & Monitored",
    title: "Built-in protection on every trip",
    description:
      "Every driver partner completes document and vehicle verification before going online, paired with OTP trip start confirmation and live route visibility.",
    image: riderLoginImg,
    highlights: [
      "KYC-verified drivers and inspected fleet vehicles",
      "4-digit OTP handshake before trip start",
      "24/7 support tickets and live ride status alerts",
    ],
    ctaLabel: "Explore safety",
    ctaTo: "/customer/signup",
  },
  {
    id: "executive",
    label: "Executive Travel",
    eyebrow: "Comfort & Reliability",
    title: "Calm, predictable business transfers",
    description:
      "Reserve spacious sedans or XL SUVs for airport runs and client meetings with digital receipts and instant payment verification.",
    image: promoBusinessImg,
    highlights: [
      "Dedicated Sedan and XL fleet categories",
      "Instant digital payment history and invoices",
      "Saved addresses for home, office, and airport",
    ],
    ctaLabel: "Create passenger account",
    ctaTo: "/customer/signup",
  },
  {
    id: "drivers",
    label: "Driver Partners",
    eyebrow: "Flexible Earnings",
    title: "Drive on your schedule with live demand",
    description:
      "Go online with one tap, review incoming requests, track daily and weekly payouts, and manage your vehicles and documents in one cockpit.",
    image: customerSignupImg,
    highlights: [
      "One-tap online/offline availability toggle",
      "Real-time earnings ledger and trip history",
      "Fast vehicle & document onboarding",
    ],
    ctaLabel: "Apply to drive",
    ctaTo: "/rider/signup",
  },
];

const POPULAR_ROUTES = [
  {
    label: "Connaught Place → IGI Airport",
    pickup: {
      id: "pop-1p",
      label: "Connaught Place",
      address: "Connaught Place, New Delhi",
      latitude: 28.6315,
      longitude: 77.2167,
    },
    dropoff: {
      id: "pop-1d",
      label: "IGI Airport T3",
      address: "Terminal 3, IGI Airport, New Delhi",
      latitude: 28.5562,
      longitude: 77.1,
    },
  },
  {
    label: "Hauz Khas → Cyber Hub",
    pickup: {
      id: "pop-2p",
      label: "Hauz Khas",
      address: "Hauz Khas Village, New Delhi",
      latitude: 28.5494,
      longitude: 77.2001,
    },
    dropoff: {
      id: "pop-2d",
      label: "Cyber Hub",
      address: "DLF Cyber City, Gurugram",
      latitude: 28.495,
      longitude: 77.0895,
    },
  },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();
  const { pickup, dropoff, setPickup, setDropoff } = useBookingStore();
  const [pickupQuery, setPickupQuery] = useState(pickup?.address || "");
  const [dropoffQuery, setDropoffQuery] = useState(dropoff?.address || "");
  const [activePillarId, setActivePillarId] = useState(SERVICE_PILLARS[0].id);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [portalDrawer, setPortalDrawer] = useState<"rider" | "admin" | null>(null);
  const [infoModal, setInfoModal] = useState<InfoModalTopic | null>(null);
  const lockedSafetyPerspective: SafetyPerspective | null =
    isAuthenticated && user?.role === "rider"
      ? "rider"
      : isAuthenticated && user?.role === "customer"
        ? "customer"
        : null;
  const [safetyTab, setSafetyTab] = useState<SafetyPerspective>(
    lockedSafetyPerspective ?? "customer"
  );
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);
  const activeSafetyTab = lockedSafetyPerspective ?? safetyTab;
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  const toggleHeroVideo = () => {
    const vid = heroVideoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
      setVideoPlaying(true);
    } else {
      vid.pause();
      setVideoPlaying(false);
    }
  };

  const activePillar =
    SERVICE_PILLARS.find((p) => p.id === activePillarId) ?? SERVICE_PILLARS[0];

  const handleMapLocateUser = async ({ lat, lng }: { lat: number; lng: number }) => {
    try {
      const res = await locationService.reverseGeocode(lat, lng);
      const geo = res.data;
      const areaLabel =
        [geo?.city, geo?.state].filter(Boolean).join(", ") || "Current Location";
      const formatted = geo?.formatted_address || areaLabel;
      setPickup({
        id: `current-${Date.now()}`,
        label: areaLabel,
        address: formatted,
        formatted_address: formatted,
        latitude: geo?.latitude ?? lat,
        longitude: geo?.longitude ?? lng,
      });
      setPickupQuery(formatted);
    } catch {
      try {
        const osmRes = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
        );
        const osmData = (await osmRes.json()) as {
          display_name?: string;
          address?: {
            suburb?: string;
            neighbourhood?: string;
            city?: string;
            town?: string;
            state?: string;
          };
        };
        const areaParts = [
          osmData.address?.neighbourhood || osmData.address?.suburb,
          osmData.address?.city || osmData.address?.town,
          osmData.address?.state,
        ].filter(Boolean);
        const areaLabel = areaParts.join(", ") || "Current Location";
        const formatted = osmData.display_name || areaLabel;
        setPickup({
          id: `current-${Date.now()}`,
          label: areaLabel,
          address: formatted,
          formatted_address: formatted,
          latitude: lat,
          longitude: lng,
        });
        setPickupQuery(formatted);
      } catch {
        const fallbackLabel = `Current Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        setPickup({
          id: `current-${Date.now()}`,
          label: "Current Location",
          address: fallbackLabel,
          latitude: lat,
          longitude: lng,
        });
        setPickupQuery(fallbackLabel);
      }
    }
  };

  const handleSearchRide = (e: React.FormEvent) => {
    e.preventDefault();
    if (isAuthenticated) {
      navigate("/customer/book-ride");
    } else {
      navigate("/book-ride");
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      {/* SEASE-Inspired Top Utility Bar + Centered Wordmark Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09090b]/90 backdrop-blur-xl">
        <div className="hidden border-b border-white/5 px-8 py-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-400 sm:flex sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <span className="text-[#FACC15]">
                {user?.role === "rider"
                  ? "Driver Portal Active"
                  : user?.role === "admin"
                    ? "Admin Console Active"
                    : "Passenger Portal Active"}
              </span>
            ) : (
              <>
                <span className="text-[#FACC15]">Passenger</span>
                <span>Driver</span>
              </>
            )}
          </div>
          <span>Live Dispatch &bull; 70 KM Corridor &bull; 30M Auto-Cancel</span>
          <span>OpenStreetMap Telemetry</span>
        </div>

        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
          <nav className="hidden items-center gap-6 text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-300 md:flex">
            <a href="#pillars" className="transition-colors hover:text-[#FACC15]">
              Mobility
            </a>
            <a href="#fleet" className="transition-colors hover:text-[#FACC15]">
              Fleet
            </a>
            {!isAuthenticated && (
              <>
                <button
                  type="button"
                  onClick={() => setPortalDrawer("rider")}
                  className="cursor-pointer transition-colors hover:text-[#FACC15]"
                >
                  Drive
                </button>
                <button
                  type="button"
                  onClick={() => setPortalDrawer("admin")}
                  className="cursor-pointer transition-colors hover:text-[#FACC15]"
                >
                  Ops
                </button>
              </>
            )}
          </nav>

          <Link to="/" className="flex flex-col items-center leading-none">
            <span className="text-lg font-semibold uppercase tracking-[0.36em] text-white">
              Rydr
            </span>
            <span className="mt-0.5 text-[9px] uppercase tracking-[0.26em] text-zinc-500">
              Point of Mobility
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Button asChild size="sm" className="px-4">
                <Link
                  to={
                    user?.role === "rider"
                      ? "/rider/dashboard"
                      : user?.role === "admin"
                        ? "/admin/dashboard"
                        : "/customer/book-ride"
                  }
                >
                  {user?.role === "rider"
                    ? "Driver Dashboard"
                    : user?.role === "admin"
                      ? "Ops Console"
                      : "Book Ride"}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/customer/login">Log in</Link>
                </Button>
                <Button asChild size="sm" className="px-4">
                  <Link to="/customer/signup">Book a ride</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Kinetic Full-Bleed Video Hero + Oversized Interactive Map */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#09090b]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <video
            ref={heroVideoRef}
            src="/2843866-hd_1920_1080_30fps.mp4"
            poster={heroRideImg}
            autoPlay
            muted
            loop
            playsInline
            className="h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090b]/90 via-[#09090b]/55 to-[#09090b]/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-transparent to-[#09090b]/45" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(217,107,67,0.12),transparent_60%)]" />
        </div>

        <button
          type="button"
          onClick={toggleHeroVideo}
          className="absolute bottom-5 left-5 z-20 hidden items-center gap-2 rounded-full border border-white/15 bg-[#09090b]/75 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-300 backdrop-blur-md transition-colors hover:border-[#FACC15] hover:text-white lg:inline-flex cursor-pointer"
        >
          {videoPlaying ? <Pause className="h-3 w-3 text-[#FACC15]" /> : <Play className="h-3 w-3 text-[#FACC15]" />}
          {videoPlaying ? "Pause Reel" : "Play Reel"}
        </button>

        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="animate-fade-slide-up space-y-7 lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-zinc-400">
                <Radar className="h-3.5 w-3.5 text-[#FACC15]" />
                Intelligent Urban Mobility
              </div>

              <h1 className="text-4xl font-light leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[54px]">
                Move smarter across{" "}
                <span className="text-[#FACC15]">every city mile.</span>
              </h1>

              <p className="max-w-md text-base leading-relaxed text-zinc-300">
                Detect your pickup area automatically, preview live OpenStreetMap
                routes, and ride with KYC-verified drivers at upfront fares.
              </p>

              <form
                onSubmit={handleSearchRide}
                className="space-y-3 rounded-2xl border border-white/15 bg-[#121216]/95 p-5 shadow-2xl backdrop-blur-md"
              >
                <LocationAutocompleteInput
                  value={pickupQuery}
                  onChange={setPickupQuery}
                  onSelect={(loc) => setPickup(loc)}
                  placeholder="Enter pickup location"
                  dotColor="black"
                  allowCurrentLocation
                />
                <LocationAutocompleteInput
                  value={dropoffQuery}
                  onChange={setDropoffQuery}
                  onSelect={(loc) => setDropoff(loc)}
                  placeholder="Enter destination"
                  dotColor="emerald"
                  allowCurrentLocation={false}
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {POPULAR_ROUTES.map((route) => (
                    <button
                      key={route.label}
                      type="button"
                      onClick={() => {
                        setPickup(route.pickup);
                        setDropoff(route.dropoff);
                        setPickupQuery(route.pickup.address);
                        setDropoffQuery(route.dropoff.address);
                      }}
                      className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:border-red-500/60 hover:text-white"
                    >
                      {route.label}
                    </button>
                  ))}
                </div>
                <Button type="submit" size="lg" className="w-full rounded-xl">
                  See prices &amp; book
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </div>

            {/* Oversized 7-Column Interactive Map */}
            <div className="animate-fade-slide-up lg:col-span-7" style={{ animationDelay: "120ms" }}>
              <div className="relative h-[460px] overflow-hidden rounded-3xl border border-white/15 bg-[#121216] shadow-2xl lg:h-[580px]">
                <RideMap
                  pickup={
                    pickup
                      ? { lat: pickup.latitude, lng: pickup.longitude, label: pickup.label }
                      : null
                  }
                  dropoff={
                    dropoff
                      ? { lat: dropoff.latitude, lng: dropoff.longitude, label: dropoff.label }
                      : null
                  }
                  onLocateUser={(coords) => void handleMapLocateUser(coords)}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Minimal Holiday Season Marquee */}
      <div className="overflow-hidden border-b border-white/10 bg-[#0c0e14] py-2.5">
        <div className="animate-marquee items-center gap-10 whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-300">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-10 pr-10">
              <span className="inline-flex items-center gap-2 text-[#FACC15]">
                <Snowflake className="h-3.5 w-3.5" />
                Holiday Season Dispatch
              </span>
              <span className="text-zinc-600">&bull;</span>
              <span>Smooth Winter Corridor Rides</span>
              <span className="text-zinc-600">&bull;</span>
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Festive Airport &amp; City Transfers
              </span>
              <span className="text-zinc-600">&bull;</span>
              <span>100% KYC-Verified Fleet</span>
              <span className="text-zinc-600">&bull;</span>
              <span className="text-[#FACC15]">Happy Holidays from Rydr</span>
              <span className="text-zinc-600">&bull;</span>
            </div>
          ))}
        </div>
      </div>

      {/* Architectural Hairline Telemetry Strip */}
      <section className="border-b border-white/10 bg-[#09090b]">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-white/10 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
          {[
            { index: "01", value: "< 30s", label: "Average driver dispatch" },
            { index: "02", value: "70 km", label: "Regional ride corridor" },
            { index: "03", value: "100%", label: "KYC-verified fleet" },
            { index: "04", value: "24/7", label: "Live telemetry & support" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="group px-6 py-8 transition-colors hover:bg-white/[0.02] sm:px-8 sm:py-10"
            >
              <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-zinc-500">
                {stat.index}
              </p>
              <p className="mt-3 text-3xl font-light tracking-tight text-white transition-colors group-hover:text-[#FACC15] sm:text-4xl">
                {stat.value}
              </p>
              <p className="mt-1.5 text-xs tracking-wide text-zinc-400">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* DiDi-Style Interactive Tabbed Service Pillars */}
      <section id="pillars" className="border-b border-white/10 bg-[#09090B] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="mb-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#FACC15]">
                <Sparkles className="h-3.5 w-3.5" />
                Platform Pillars
              </span>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Technology that moves with you
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {SERVICE_PILLARS.map((pillar) => {
                const isActive = pillar.id === activePillar.id;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => setActivePillarId(pillar.id)}
                    className={cn(
                      "cursor-pointer rounded-full px-4 py-2 text-sm font-medium transition-all",
                      isActive
                        ? "bg-[#FACC15] text-zinc-950 shadow-md shadow-red-950/40"
                        : "border border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    {pillar.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            key={activePillar.id}
            className="animate-fade-slide-up grid items-center gap-10 rounded-3xl border border-white/10 bg-[#121216] p-6 sm:p-10 lg:grid-cols-12"
          >
            <div className="group overflow-hidden rounded-2xl border border-white/10 lg:col-span-6">
              <img
                src={activePillar.image}
                alt={activePillar.title}
                className="h-[320px] w-full object-cover transition-transform duration-700 group-hover:scale-105 sm:h-[400px]"
              />
            </div>

            <div className="space-y-6 lg:col-span-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#FACC15]">
                  {activePillar.eyebrow}
                </p>
                <h3 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {activePillar.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                  {activePillar.description}
                </p>
              </div>

              <ul className="space-y-3">
                {activePillar.highlights.map((item) => (
                  <li key={item} className="flex items-center gap-3 text-sm text-zinc-200">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#FACC15]" />
                    {item}
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Button asChild size="lg" className="rounded-full px-6">
                  <Link to={activePillar.ctaTo}>
                    {activePillar.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Architectural Fleet Showcase */}
      <section id="fleet" className="border-b border-white/10 bg-[#09090b] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#FACC15]">
                The Fleet
              </span>
              <h2 className="mt-2 text-3xl font-light tracking-tight text-white sm:text-4xl">
                Rides for every <span className="text-[#FACC15]">journey.</span>
              </h2>
              <p className="mt-2 text-sm text-zinc-400">
                Select the vehicle class calibrated for your schedule and group size.
              </p>
            </div>
            <Button variant="outline" asChild>
              <Link to={isAuthenticated ? "/customer/book-ride" : "/book-ride"}>
                Book a ride now
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <div className="grid divide-y divide-white/10 overflow-hidden border border-white/10 md:grid-cols-3 md:divide-x md:divide-y-0">
            {FLEET_SHOWCASE.map((tier, idx) => (
              <Link
                key={tier.name}
                to={isAuthenticated ? "/customer/book-ride" : "/book-ride"}
                className="group relative flex h-[430px] flex-col justify-between overflow-hidden bg-[#0c0e14] p-6 transition-colors hover:bg-[#11141d]"
              >
                <div className="relative z-10 flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-400">
                  <span>0{idx + 1} / {tier.tag}</span>
                  <span className="text-zinc-300">{tier.capacity}</span>
                </div>

                <div className="relative my-4 flex flex-1 items-center justify-center overflow-hidden">
                  <img
                    src={tier.image}
                    alt={tier.name}
                    className="h-48 w-full object-contain transition-transform duration-700 group-hover:scale-105"
                  />
                </div>

                <div className="relative z-10 border-t border-white/10 pt-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-light tracking-tight text-white">
                      {tier.name}
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FACC15] opacity-70 transition-all group-hover:translate-x-0.5 group-hover:opacity-100">
                      Select
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {tier.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Coming Soon: Safety & Emergency Ecosystem */}
      <section id="safety-roadmap" className="border-b border-white/10 bg-[#09090B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.24em] text-[#FACC15]">
                <ShieldAlert className="h-3.5 w-3.5" />
                Coming Soon &bull; Safety &amp; Resolution
              </span>
              <h2 className="mt-2 text-3xl font-light tracking-tight text-white sm:text-4xl">
                Built for <span className="text-[#FACC15]">every emergency.</span>
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-zinc-400">
                SOS panic dispatch (Police, Ambulance, Fire), live family sharing, breakdown
                recovery, and mutual safety reporting for both passengers and drivers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!lockedSafetyPerspective && (
                <div className="flex gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1">
                  <button
                    type="button"
                    onClick={() => setSafetyTab("customer")}
                    className={cn(
                      "cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all",
                      activeSafetyTab === "customer"
                        ? "bg-[#FACC15] text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    Passenger
                  </button>
                  <button
                    type="button"
                    onClick={() => setSafetyTab("rider")}
                    className={cn(
                      "cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition-all",
                      activeSafetyTab === "rider"
                        ? "bg-[#FACC15] text-zinc-950"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    Driver
                  </button>
                </div>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSafetyModalOpen(true)}
              >
                Preview SOS Hub
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="grid divide-y divide-white/10 overflow-hidden border border-white/10 sm:grid-cols-2 lg:grid-cols-3 lg:divide-x lg:divide-y">
            {(activeSafetyTab === "customer"
              ? PASSENGER_SAFETY_FEATURES
              : DRIVER_SAFETY_FEATURES
            ).map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between bg-[#0c0e14] p-6 transition-colors hover:bg-[#11141d]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-lg",
                          item.accent === "red"
                            ? "bg-red-500/15 text-red-400"
                            : "bg-yellow-400/15 text-[#FACC15]"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="rounded-full border border-yellow-400/30 bg-yellow-400/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FACC15]">
                        {item.tag}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-medium text-white">{item.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#09090B] py-12 text-zinc-400">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-2.5 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950">
              <Car className="h-4 w-4" />
            </span>
            <span className="text-lg font-bold">Rydr</span>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <button
              type="button"
              onClick={() => setInfoModal("about")}
              className="cursor-pointer transition-colors hover:text-[#FACC15]"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => setInfoModal("contact")}
              className="cursor-pointer transition-colors hover:text-[#FACC15]"
            >
              Contact Us
            </button>
            <button
              type="button"
              onClick={() => setInfoModal("blog")}
              className="cursor-pointer transition-colors hover:text-[#FACC15]"
            >
              Blog
            </button>
            <button
              type="button"
              onClick={() => setInfoModal("safety")}
              className="cursor-pointer transition-colors hover:text-[#FACC15]"
            >
              Safety
            </button>
            <button
              type="button"
              onClick={() => setInfoModal("legal")}
              className="cursor-pointer transition-colors hover:text-[#FACC15]"
            >
              Privacy &amp; Terms
            </button>
            {isAuthenticated ? (
              <Link
                to={
                  user?.role === "rider"
                    ? "/rider/dashboard"
                    : user?.role === "admin"
                      ? "/admin/dashboard"
                      : "/customer/book-ride"
                }
                className="font-medium text-[#FACC15] transition-colors hover:underline"
              >
                {user?.role === "rider"
                  ? "Go to Driver Portal"
                  : user?.role === "admin"
                    ? "Go to Admin Console"
                    : "Go to Book Ride"}
              </Link>
            ) : (
              <>
                <Link to="/customer/login" className="transition-colors hover:text-white">
                  Passenger Login
                </Link>
                <Link to="/rider/login" className="transition-colors hover:text-white">
                  Driver Portal
                </Link>
                <Link to="/admin/login" className="transition-colors hover:text-white">
                  Admin Console
                </Link>
              </>
            )}
          </div>
          <p className="text-xs text-zinc-500">
            &copy; {new Date().getFullYear()} Rydr Mobility.
          </p>
        </div>
      </footer>

      {/* Right Slide-In Portal Drawer for Drive & Ops */}
      {!isAuthenticated && portalDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
          <div
            className="flex-1"
            onClick={() => setPortalDrawer(null)}
            aria-hidden="true"
          />
          <div className="animate-slide-in-right relative flex h-full w-full max-w-md flex-col justify-between overflow-y-auto border-l border-white/15 bg-[#09090b] p-6 text-zinc-100 shadow-2xl sm:p-8">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950">
                    <Car className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FACC15]">
                      {portalDrawer === "rider" ? "Driver Portal" : "Operations Console"}
                    </p>
                    <h2 className="text-lg font-bold text-white">
                      {portalDrawer === "rider" ? "Driver Partner Sign In" : "Admin Sign In"}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPortalDrawer(null)}
                  aria-label="Close panel"
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1">
                <button
                  type="button"
                  onClick={() => setPortalDrawer("rider")}
                  className={cn(
                    "flex-1 cursor-pointer rounded-full py-1.5 text-xs font-semibold uppercase tracking-wider transition-all",
                    portalDrawer === "rider"
                      ? "bg-[#FACC15] text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  Driver
                </button>
                <button
                  type="button"
                  onClick={() => setPortalDrawer("admin")}
                  className={cn(
                    "flex-1 cursor-pointer rounded-full py-1.5 text-xs font-semibold uppercase tracking-wider transition-all",
                    portalDrawer === "admin"
                      ? "bg-[#FACC15] text-zinc-950"
                      : "text-zinc-400 hover:text-white"
                  )}
                >
                  Ops / Admin
                </button>
              </div>

              <div className="mt-6">
                {portalDrawer === "rider" ? (
                  <LoginForm
                    role="rider"
                    emailPlaceholder="driver@example.com"
                    submitLabel="Sign in as Driver"
                    demoLabel="Continue as Demo Driver"
                    forgotPasswordPath="/rider/forgot-password"
                    footer={
                      <p className="text-center text-sm text-zinc-400">
                        Want to drive with Rydr?{" "}
                        <Link
                          to="/rider/signup"
                          onClick={() => setPortalDrawer(null)}
                          className="font-semibold text-[#FACC15] hover:underline"
                        >
                          Apply as a driver
                        </Link>
                      </p>
                    }
                  />
                ) : (
                  <LoginForm
                    role="admin"
                    emailPlaceholder="admin@rydr.com"
                    submitLabel="Sign in to Ops Console"
                    demoLabel="Continue as Demo Admin"
                  />
                )}
              </div>
            </div>

            <p className="mt-6 border-t border-white/10 pt-4 text-center text-[11px] text-zinc-500">
              Rydr Mobility &bull; Secure Portal Access
            </p>
          </div>
        </div>
      )}

      <LandingInfoModal topic={infoModal} onClose={() => setInfoModal(null)} />
      <SafetyComingSoonModal
        open={safetyModalOpen}
        onOpenChange={setSafetyModalOpen}
        defaultPerspective={activeSafetyTab}
      />
    </div>
  );
}
