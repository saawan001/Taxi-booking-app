import {
  Award,
  BadgePercent,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const LOYALTY_TIERS = [
  {
    name: "Bronze Partner",
    commission: "18% Commission",
    requirement: "0 – 49 trips / month",
    perks: ["Standard dispatch priority", "Weekly instant payout"],
    active: true,
  },
  {
    name: "Silver Partner",
    commission: "15% Commission",
    requirement: "50+ trips • 4.7+ rating",
    perks: ["3% commission rebate", "Priority airport & hub queue"],
    active: false,
  },
  {
    name: "Gold Partner",
    commission: "12% Commission",
    requirement: "120+ trips • 4.85+ rating",
    perks: ["6% commission rebate", "Fuel & maintenance partner discounts"],
    active: false,
  },
  {
    name: "Platinum Elite",
    commission: "10% Commission",
    requirement: "220+ trips • 95%+ on-time",
    perks: ["Lowest 10% commission cap", "Dedicated Operations Manager"],
    active: false,
  },
];

const DRIVER_BADGES = [
  {
    title: "On-Time Ace",
    subtitle: "Punctual Pickups",
    description:
      "Awarded for arriving within ETA on 95%+ of accepted rides. Unlocks peak-hour dispatch boosts.",
    incentive: "+₹250 weekly streak bonus",
    icon: Clock,
  },
  {
    title: "Polite & 5-Star Host",
    subtitle: "Passenger Courtesy",
    description:
      "Earned by maintaining a 4.85+ courtesy rating and positive rider feedback on clean cabins & polite service.",
    incentive: "+₹300 courtesy incentive",
    icon: HeartHandshake,
  },
  {
    title: "Zero-Cancel Streak",
    subtitle: "Reliability Champion",
    description:
      "Complete 25 consecutive assigned trips without driver-side cancellations to unlock guaranteed surge multipliers.",
    incentive: "1.15x streak multiplier",
    icon: CheckCircle2,
  },
  {
    title: "Peak Corridor Hero",
    subtitle: "High-Demand Zones",
    description:
      "Drive during morning & evening rush windows along the 70 km corridor for extra per-trip payout bonuses.",
    incentive: "+₹40 / peak trip",
    icon: TrendingUp,
  },
];

const COMING_SOON_PROTECTIONS = [
  {
    title: "Company Promotion & Decal Bonus",
    badge: "Coming Soon",
    icon: Megaphone,
    points: [
      "Monthly fixed payout for carrying official Rydr vehicle decals or roof-top branding.",
      "Extra referral bonus for every KYC-verified driver partner you onboard.",
      "Sponsored city campaign & airport shuttle bonus pools.",
    ],
  },
  {
    title: "Accidental Protection & Insurance",
    badge: "Coming Soon",
    icon: ShieldCheck,
    points: [
      "Automatic on-trip accidental & hospitalization coverage while your driver status is Online.",
      "Daily income-loss protection in case of covered road incidents or vehicle downtime.",
      "24/7 cashless emergency claim desk integrated directly inside the Driver Portal.",
    ],
  },
];

export function RiderLoyaltyPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-yellow-400/30 bg-yellow-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FACC15]">
            <Sparkles className="h-3.5 w-3.5" />
            Driver Loyalty &amp; Perks &bull; Coming Soon
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-white">
            Commission, Rewards &amp; Protection
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Lower commission tiers, on-time &amp; polite driving badges, promotional bonuses,
            and accidental insurance — rolling out soon for Rydr partners.
          </p>
        </div>
      </div>

      {/* Commission Tiers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BadgePercent className="h-4 w-4 text-[#FACC15]" />
            Commission &amp; Loyalty Tiers
            <span className="ml-auto rounded-full border border-yellow-400/30 bg-yellow-400/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FACC15]">
              Coming Soon
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LOYALTY_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={
                  tier.active
                    ? "rounded-xl border border-[#FACC15]/50 bg-yellow-400/[0.06] p-4"
                    : "rounded-xl border border-white/10 bg-white/[0.02] p-4"
                }
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-white">{tier.name}</p>
                  {tier.active && (
                    <span className="rounded-full bg-[#FACC15] px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-950">
                      Base
                    </span>
                  )}
                </div>
                <p className="mt-2 text-lg font-extrabold text-[#FACC15]">
                  {tier.commission}
                </p>
                <p className="mt-0.5 text-xs text-zinc-400">{tier.requirement}</p>
                <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-xs text-zinc-300">
                  {tier.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-1.5">
                      <Star className="mt-0.5 h-3 w-3 shrink-0 text-[#FACC15]" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Rider Badges & Incentives */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Award className="h-4 w-4 text-[#FACC15]" />
            Driver Badges &amp; Performance Incentives
            <span className="ml-auto rounded-full border border-yellow-400/30 bg-yellow-400/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FACC15]">
              Coming Soon
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            {DRIVER_BADGES.map((badge) => {
              const Icon = badge.icon;
              return (
                <div
                  key={badge.title}
                  className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-yellow-400/15 text-[#FACC15]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="text-sm font-semibold text-white">
                            {badge.title}
                          </h3>
                          <p className="text-xs text-zinc-400">{badge.subtitle}</p>
                        </div>
                      </div>
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        {badge.incentive}
                      </span>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                      {badge.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Promotion Bonus & Accidental Insurance */}
      <div className="grid gap-4 md:grid-cols-2">
        {COMING_SOON_PROTECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <Card key={section.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Icon className="h-4 w-4 text-[#FACC15]" />
                  {section.title}
                  <span className="ml-auto rounded-full border border-yellow-400/30 bg-yellow-400/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FACC15]">
                    {section.badge}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2.5 text-xs leading-relaxed text-zinc-300">
                  {section.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-white/[0.02] p-3"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
