import { useState } from "react";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Mail,
  MapPin,
  Newspaper,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Modal } from "@/components/common/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/store/toastStore";

export type InfoModalTopic = "about" | "contact" | "blog" | "safety" | "legal";

interface LandingInfoModalProps {
  topic: InfoModalTopic | null;
  onClose: () => void;
}

interface BlogPost {
  id: string;
  tag: string;
  date: string;
  readTime: string;
  title: string;
  excerpt: string;
  body: string[];
}

const BLOG_POSTS: BlogPost[] = [
  {
    id: "dispatch-engine",
    tag: "Engineering",
    date: "Dec 2026",
    readTime: "3 min read",
    title: "Inside Rydr's Sub-30s Live Dispatch Engine",
    excerpt:
      "How proximity scoring, real-time driver heartbeats, and OpenStreetMap routing keep pickup ETAs predictable.",
    body: [
      "Every ride request on Rydr is matched against live driver coordinates and road-network travel times rather than straight-line distance.",
      "If no driver accepts within 30 minutes, bookings automatically close with zero cancellation penalty so passengers are never left in limbo.",
    ],
  },
  {
    id: "regional-corridor",
    tag: "Network",
    date: "Nov 2026",
    readTime: "4 min read",
    title: "Expanding the 70 km Regional Ride Corridor",
    excerpt:
      "Seamless intercity and metro-edge mobility across Chandigarh, Mohali, Panchkula, Zirakpur, and Ambala.",
    body: [
      "Commuters shouldn't have to switch platforms for city hops versus regional trips. Rydr calculates upfront fares across our entire 70 km corridor.",
      "Choose RydrMoto for quick solo errands, RydrGo for everyday comfort, or RydrXL for airport and family travel.",
    ],
  },
  {
    id: "fleet-kyc",
    tag: "Trust & Safety",
    date: "Oct 2026",
    readTime: "2 min read",
    title: "100% KYC-Verified Drivers & Vehicle Standards",
    excerpt:
      "Every partner completes license, RC, insurance, and background verification before going online.",
    body: [
      "Our Operations Console reviews driver documents before activating any vehicle class on the dispatch network.",
      "Passengers can inspect driver details, live route telemetry, and fare breakdowns before and during every trip.",
    ],
  },
];

const MODAL_META: Record<InfoModalTopic, { title: string; description: string }> = {
  about: {
    title: "About Rydr Mobility",
    description: "Built for fast, transparent, and reliable urban & regional travel.",
  },
  contact: {
    title: "Contact Us",
    description: "Reach our 24/7 dispatch, passenger support, or fleet onboarding team.",
  },
  blog: {
    title: "Rydr Journal & Blog",
    description: "Product dispatches, engineering notes, and corridor updates.",
  },
  safety: {
    title: "Safety Ecosystem",
    description: "Verified partners, live telemetry, and transparent trip protection.",
  },
  legal: {
    title: "Privacy & Terms",
    description: "How we handle your trip data, fares, and platform policies.",
  },
};

export function LandingInfoModal({ topic, onClose }: LandingInfoModalProps) {
  const [selectedPost, setSelectedPost] = useState<BlogPost | null>(null);
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactSent, setContactSent] = useState(false);

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedPost(null);
      setContactSent(false);
      onClose();
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) {
      toast.error("Please fill in your name, email, and message.");
      return;
    }
    setContactSent(true);
    toast.success("Message received. Our team will reply shortly.");
    setContactName("");
    setContactEmail("");
    setContactMessage("");
  };

  const meta = topic ? MODAL_META[topic] : { title: "", description: "" };

  return (
    <Modal
      open={Boolean(topic)}
      onOpenChange={handleOpenChange}
      title={meta.title}
      description={meta.description}
      className="max-h-[85vh] overflow-y-auto sm:max-w-xl"
      footer={
        <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
          Close
        </Button>
      }
    >
      {topic === "about" && (
        <div className="space-y-4 text-sm text-zinc-300">
          <div className="rounded-xl border border-yellow-400/20 bg-yellow-400/5 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#FACC15]">
              <Sparkles className="h-3.5 w-3.5" />
              Point of Mobility
            </div>
            <p className="mt-2 leading-relaxed text-zinc-200">
              Rydr connects passengers, verified driver partners, and operations teams on a
              single real-time dispatch platform. From quick two-wheeler hops to executive
              SUVs, every fare is calculated upfront before you confirm.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
              <p className="text-lg font-bold text-[#FACC15]">&lt; 30s</p>
              <p className="mt-0.5 text-xs text-zinc-400">Average driver dispatch</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
              <p className="text-lg font-bold text-white">70 km</p>
              <p className="mt-0.5 text-xs text-zinc-400">Regional ride corridor</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
              <p className="text-lg font-bold text-white">100%</p>
              <p className="mt-0.5 text-xs text-zinc-400">KYC-verified fleet</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs text-zinc-400">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
            <span>
              Headquartered in the Chandigarh Tricity corridor, serving daily commuters,
              airport transfers, and regional travelers 24/7.
            </span>
          </div>
        </div>
      )}

      {topic === "contact" && (
        <div className="space-y-5 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
              <div>
                <p className="text-xs font-semibold text-white">Support Email</p>
                <p className="text-xs text-zinc-400">support@rydrmobility.in</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
              <div>
                <p className="text-xs font-semibold text-white">24/7 Dispatch Desk</p>
                <p className="text-xs text-zinc-400">+91 172 400 8899</p>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
            <div>
              <p className="text-xs font-semibold text-white">Operations Hub</p>
              <p className="text-xs text-zinc-400">
                Sector 61, S.A.S. Nagar (Mohali), Punjab 160070
              </p>
            </div>
          </div>

          {contactSent ? (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-white">Inquiry submitted</p>
                <p className="mt-0.5 text-zinc-300">
                  Our support desk will respond to your email within a few hours.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-3 border-t border-white/10 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="contact-name">Name</Label>
                  <Input
                    id="contact-name"
                    placeholder="Your name"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-email">Email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    placeholder="you@example.com"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-msg">Message</Label>
                <textarea
                  id="contact-msg"
                  rows={3}
                  placeholder="How can we help?"
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-white/[0.04] p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
                />
              </div>
              <Button type="submit" className="w-full">
                Send Message
              </Button>
            </form>
          )}
        </div>
      )}

      {topic === "blog" && (
        <div className="space-y-3 text-sm">
          {selectedPost ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#FACC15] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to all posts
              </button>
              <div className="space-y-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-zinc-400">
                  <span className="text-[#FACC15]">{selectedPost.tag}</span>
                  <span>&bull;</span>
                  <span>{selectedPost.date}</span>
                  <span>&bull;</span>
                  <span>{selectedPost.readTime}</span>
                </div>
                <h3 className="text-lg font-bold text-white">{selectedPost.title}</h3>
              </div>
              <div className="space-y-3 leading-relaxed text-zinc-300">
                {selectedPost.body.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            </div>
          ) : (
            BLOG_POSTS.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => setSelectedPost(post)}
                className="w-full cursor-pointer rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left transition-colors hover:border-[#FACC15]/50 hover:bg-white/[0.06]"
              >
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#FACC15]">
                    <Newspaper className="h-3 w-3" />
                    {post.tag}
                  </span>
                  <span>
                    {post.date} &bull; {post.readTime}
                  </span>
                </div>
                <h3 className="mt-1.5 font-semibold text-white">{post.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">{post.excerpt}</p>
              </button>
            ))
          )}
        </div>
      )}

      {topic === "safety" && (
        <div className="space-y-3 text-sm text-zinc-300">
          {[
            {
              title: "Mandatory KYC & Document Audit",
              desc: "Drivers submit government ID, driving license, vehicle RC, and insurance before approval in our Operations Console.",
            },
            {
              title: "Live OpenStreetMap Telemetry",
              desc: "Track pickup, route progress, and ETA in real time from booking confirmation to drop-off.",
            },
            {
              title: "30-Minute Auto-Cancel Protection",
              desc: "Unassigned requests automatically close after 30 minutes with no fee charged.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5"
            >
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
              <div>
                <p className="font-semibold text-white">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {topic === "legal" && (
        <div className="space-y-3 text-xs leading-relaxed text-zinc-300">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <p className="font-semibold text-white">Location & Telemetry Privacy</p>
            <p className="mt-1 text-zinc-400">
              Pickup and destination coordinates are used solely to compute routes, upfront
              fares, and live driver dispatch. Location permissions can be revoked anytime in
              your browser settings.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <p className="font-semibold text-white">Fare & Cancellation Terms</p>
            <p className="mt-1 text-zinc-400">
              Estimated fares are displayed prior to ride confirmation. Rides operate within
              our 70 km service corridor and may be cancelled free of charge before driver
              pickup.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <p className="font-semibold text-white">Payments & Receipts</p>
            <p className="mt-1 text-zinc-400">
              All completed trips generate itemized receipts accessible under Payments &amp;
              Receipts in your Passenger Portal.
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
