import type React from "react";
import { Link } from "react-router-dom";
import { Car } from "lucide-react";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
  portalLabel: string;
  children: React.ReactNode;
}

export function AuthLayout({
  title,
  subtitle,
  imageSrc,
  imageAlt,
  portalLabel,
  children,
}: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen bg-[#09090b] text-zinc-100 lg:grid-cols-12">
      <div className="flex flex-col justify-between bg-[#09090b] px-6 py-8 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FACC15] text-zinc-950">
              <Car className="h-4 w-4" />
            </span>
            <span className="text-base font-bold uppercase tracking-[0.24em]">Rydr</span>
          </Link>
        </div>

        <div className="mx-auto my-10 w-full max-w-md">
          <span className="inline-block rounded-full border border-yellow-400/30 bg-yellow-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FACC15]">
            {portalLabel}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>

        <p className="text-xs text-zinc-500">
          &copy; {new Date().getFullYear()} Rydr Mobility. All rights reserved.
        </p>
      </div>

      <div className="relative hidden bg-neutral-950 lg:col-span-6 lg:block">
        <img
          src={imageSrc}
          alt={imageAlt}
          className="h-full w-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-neutral-300">
            {portalLabel}
          </p>
          <h2 className="mt-2 text-3xl font-bold leading-tight">
            Move seamlessly across your city with real-time precision.
          </h2>
        </div>
      </div>
    </div>
  );
}
