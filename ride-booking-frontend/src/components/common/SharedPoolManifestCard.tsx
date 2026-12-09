import { Users, MapPin, Navigation } from "lucide-react";
import type { SharedRideGroupSummary } from "@/types";
import { StatusBadge } from "./StatusBadge";

interface SharedPoolManifestCardProps {
  group: SharedRideGroupSummary;
  highlightBookingId?: string | number;
  compact?: boolean;
}

export function SharedPoolManifestCard({
  group,
  highlightBookingId,
  compact = false,
}: SharedPoolManifestCardProps) {
  const splitLabel =
    group.split_mode === "distance_proportional" ? "Distance-Based Split" : "Equal Split";

  return (
    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-300">
            <Users className="h-3.5 w-3.5" />
            Shared Pool #{group.id}
          </span>
          <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-zinc-300">
            {splitLabel}
          </span>
        </div>
        <span className="font-bold text-emerald-300">
          Total Pool: ₹{group.total_pool_fare.toFixed(2)} · {group.seats_occupied}/{group.max_seats} seats
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {group.passengers.map((p) => {
          const isMe =
            highlightBookingId !== undefined && String(p.booking_id) === String(highlightBookingId);
          return (
            <div
              key={p.booking_id}
              className={`rounded-lg border p-2.5 ${
                isMe
                  ? "border-[#FACC15]/40 bg-[#FACC15]/[0.07]"
                  : "border-white/10 bg-zinc-950/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-zinc-100">
                  <span>
                    {p.passenger_name}
                    {isMe ? " (You)" : ""}
                  </span>
                  <span className="text-[11px] font-normal text-zinc-400">
                    · {p.seats_booked} {p.seats_booked === 1 ? "seat" : "seats"} · {p.distance_km} km
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={p.status} />
                  <span className="font-bold text-[#FACC15]">₹{p.final_fare.toFixed(0)}</span>
                </div>
              </div>

              {!compact && (
                <div className="mt-1.5 space-y-1 text-[11px] text-zinc-400">
                  <p className="flex items-center gap-1.5 truncate">
                    <MapPin className="h-3 w-3 shrink-0 text-[#FACC15]" />
                    <span className="truncate">{p.pickup_address}</span>
                  </p>
                  <p className="flex items-center gap-1.5 truncate">
                    <Navigation className="h-3 w-3 shrink-0 text-emerald-400" />
                    <span className="truncate">{p.dropoff_address}</span>
                  </p>
                </div>
              )}

              {p.savings > 0 && (
                <p className="mt-1 text-[11px] text-emerald-300">
                  Saved ₹{p.savings.toFixed(0)} vs solo ₹{p.original_solo_fare.toFixed(0)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
