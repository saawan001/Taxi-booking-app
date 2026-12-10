import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Car,
  MapPin,
  Phone,
  Plus,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { familyService, type EmergencyContact, type FamilyMember } from "@/services/family.service";
import { locationService } from "@/services/location.service";
import { userService } from "@/services/user.service";
import { toast } from "@/store/toastStore";
import type { Booking, SavedAddress } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency } from "@/utils/formatters";

export function CustomerFamilySafetyPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [familyRides, setFamilyRides] = useState<Booking[]>([]);
  const [savedPlaces, setSavedPlaces] = useState<SavedAddress[]>([]);

  const [mName, setMName] = useState("");
  const [mPhone, setMPhone] = useState("");
  const [mRel, setMRel] = useState<"parent" | "child" | "spouse" | "other">("parent");
  const [mWomen, setMWomen] = useState(false);
  const [mAssist, setMAssist] = useState(true);
  const [mMaxFare, setMMaxFare] = useState("");

  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cRel, setCRel] = useState("Parent");

  const [pLabel, setPLabel] = useState("Home");
  const [pAddress, setPAddress] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [mRes, cRes, rRes, aRes] = await Promise.all([
        familyService.getMembers(),
        familyService.getEmergencyContacts(),
        familyService.getFamilyRides(),
        userService.getAddresses(),
      ]);
      setMembers(Array.isArray(mRes.data) ? mRes.data : []);
      setContacts(Array.isArray(cRes.data) ? cRes.data : []);
      setFamilyRides(rRes.data?.results ?? []);
      setSavedPlaces(Array.isArray(aRes.data) ? aRes.data : []);
    } catch (err) {
      toast.error("Load failed", handleAppError(err, "FamilySafety.load").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleTriggerSos = () => {
    const sendSos = async (lat?: number, lng?: number) => {
      try {
        const res = await familyService.triggerSos({
          latitude: lat,
          longitude: lng,
          message: "Emergency SOS triggered from Rydr Web Safety Center",
        });
        toast.error(
          "SOS Alert Sent!",
          `Admin & ${res.data.contacts_notified} emergency contact(s) alerted.`
        );
      } catch (err) {
        toast.error("SOS failed", handleAppError(err, "FamilySafety.sos").message);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => void sendSos(pos.coords.latitude, pos.coords.longitude),
        () => void sendSos(),
        { timeout: 4000 }
      );
    } else {
      void sendSos();
    }
  };

  const handleAddMember = async () => {
    if (!mName.trim() || !mPhone.trim()) {
      toast.warning("Missing details", "Enter family member name and phone.");
      return;
    }
    try {
      const profileType =
        mRel === "parent" ? "senior_citizen" : mRel === "child" ? "child" : "women_safety";
      await familyService.createMember({
        full_name: mName.trim(),
        phone: mPhone.trim(),
        relationship_type: mRel,
        profile_type: profileType,
        require_otp: true,
        auto_share_trip: true,
        women_driver_preferred: mWomen || profileType === "women_safety",
        assistance_needed: mAssist || profileType === "senior_citizen",
        max_fare_limit: mMaxFare ? Number(mMaxFare) : null,
      });
      toast.success("Family profile created");
      setMName("");
      setMPhone("");
      setMMaxFare("");
      void loadAll();
    } catch (err) {
      toast.error("Failed to add profile", handleAppError(err, "FamilySafety.addMember").message);
    }
  };

  const handleAddContact = async () => {
    if (!cName.trim() || !cPhone.trim()) {
      toast.warning("Missing details", "Enter contact name and phone.");
      return;
    }
    try {
      await familyService.createEmergencyContact({
        name: cName.trim(),
        phone: cPhone.trim(),
        relationship: cRel.trim() || "Family",
        is_primary: contacts.length === 0,
      });
      toast.success("Emergency contact saved");
      setCName("");
      setCPhone("");
      void loadAll();
    } catch (err) {
      toast.error("Failed to save contact", handleAppError(err, "FamilySafety.addContact").message);
    }
  };

  const handleAddPlace = async () => {
    if (!pLabel.trim() || !pAddress.trim()) {
      toast.warning("Missing details", "Enter label and address.");
      return;
    }
    try {
      const res = await locationService.autocomplete(pAddress.trim(), undefined, 1);
      const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
      const first = list[0];
      if (!first) {
        toast.warning("Address not found", "Try a more specific city/area address.");
        return;
      }
      await userService.addAddress({
        label: pLabel.trim(),
        address:
          (first as { formatted_address?: string; address?: string }).formatted_address ||
          (first as { address?: string }).address ||
          pAddress.trim(),
        latitude: first.latitude,
        longitude: first.longitude,
      });
      toast.success("Saved frequent location", pLabel);
      setPAddress("");
      void loadAll();
    } catch (err) {
      toast.error("Failed to save place", handleAppError(err, "FamilySafety.addPlace").message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading Family & Safety Hub..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 p-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <ShieldCheck className="h-6 w-6 text-[#FACC15]" />
            Family, Women Safety &amp; Senior Care
          </h1>
          <p className="mt-1 text-sm text-zinc-300">
            Book &amp; pay rides for parents or children, set guardian limits, track live trips, and manage SOS contacts.
          </p>
        </div>
        <Button variant="destructive" size="lg" onClick={handleTriggerSos}>
          <AlertTriangle className="h-4 w-4" />
          Trigger SOS Alert
        </Button>
      </div>

      {/* Family Profiles */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-[#FACC15]" />
              Create Family Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                placeholder="Name (e.g. Mom, Aarav)"
                value={mName}
                onChange={(e) => setMName(e.target.value)}
              />
              <Input
                placeholder="Phone number"
                value={mPhone}
                onChange={(e) => setMPhone(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(["parent", "child", "spouse", "other"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setMRel(r);
                    setMAssist(r === "parent");
                    setMWomen(r === "spouse");
                  }}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                    mRel === r ? "bg-[#FACC15] text-zinc-950" : "bg-white/[0.06] text-zinc-300"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={mWomen}
                  onChange={(e) => setMWomen(e.target.checked)}
                  className="accent-[#FACC15]"
                />
                Prefer Women Driver
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={mAssist}
                  onChange={(e) => setMAssist(e.target.checked)}
                  className="accent-[#FACC15]"
                />
                Senior Assistance
              </label>
            </div>
            <div className="flex gap-2">
              <Input
                type="number"
                placeholder="Guardian Max Fare ₹ (optional)"
                value={mMaxFare}
                onChange={(e) => setMMaxFare(e.target.value)}
              />
              <Button onClick={() => void handleAddMember()}>
                <Plus className="h-4 w-4" />
                Save Profile
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Saved Family Profiles ({members.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {members.length === 0 ? (
              <p className="text-xs text-zinc-400">No family profiles yet.</p>
            ) : (
              members.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {m.full_name} ·{" "}
                      <span className="capitalize text-[#FACC15]">{m.relationship_type}</span>
                    </p>
                    <p className="text-zinc-400">
                      {m.phone}
                      {m.max_fare_limit ? ` · Max ₹${m.max_fare_limit}` : ""}
                      {m.women_driver_preferred ? " · Women Driver Pref" : ""}
                      {m.assistance_needed ? " · Senior Assistance" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => navigate(`/customer/book-ride?family_member_id=${m.id}`)}
                    >
                      <Car className="h-3.5 w-3.5" />
                      Book &amp; Pay
                    </Button>
                    <button
                      type="button"
                      onClick={() => void familyService.deleteMember(m.id).then(() => loadAll())}
                      className="cursor-pointer p-1 text-zinc-400 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Track Family Rides */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Track Family Members&apos; Rides ({familyRides.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {familyRides.length === 0 ? (
            <p className="text-xs text-zinc-400">Rides booked for your family members will appear here.</p>
          ) : (
            familyRides.slice(0, 8).map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">
                      {(b as unknown as { passenger_name?: string }).passenger_name || `Ride #${b.id}`}
                    </span>
                    <StatusBadge status={b.status} />
                    <span className="font-bold text-[#FACC15]">{formatCurrency(b.final_fare)}</span>
                  </div>
                  <p className="mt-1 truncate text-zinc-400">
                    {b.pickup_address} → {b.dropoff_address}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => navigate(`/customer/ride/${b.id}`)}>
                    Track Live
                  </Button>
                  {(b as unknown as { share_token?: string }).share_token && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const tok = (b as unknown as { share_token?: string }).share_token;
                        const apiBase = (
                          import.meta.env.VITE_API_BASE_URL ||
                          "https://taxi-booking-app-g3cb.onrender.com"
                        ).replace(/\/$/, "");
                        const link = `${apiBase}/api/family/track-shared/${tok}`;
                        void navigator.clipboard?.writeText(link);
                        toast.success("Tracking link copied", link);
                      }}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Share Link
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Emergency Contacts & Frequently Visited Locations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Phone className="h-4 w-4 text-emerald-400" />
              Emergency Contacts ({contacts.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <Input placeholder="Name" value={cName} onChange={(e) => setCName(e.target.value)} />
              <Input placeholder="Phone" value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
              <Input placeholder="Relation" value={cRel} onChange={(e) => setCRel(e.target.value)} />
            </div>
            <Button size="sm" onClick={() => void handleAddContact()}>
              Add Emergency Contact
            </Button>
            <div className="space-y-2 pt-1">
              {contacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs"
                >
                  <span>
                    <strong className="text-white">{c.name}</strong> ({c.relationship}) · {c.phone}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void familyService.deleteEmergencyContact(c.id).then(() => loadAll())
                    }
                    className="cursor-pointer text-zinc-400 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4 text-[#FACC15]" />
              Frequently Visited Locations ({savedPlaces.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {["Home", "Hospital", "School", "Office"].map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setPLabel(lbl)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${
                    pLabel === lbl ? "bg-[#FACC15] text-zinc-950" : "bg-white/[0.06] text-zinc-300"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Search address (e.g. Model Town, Ludhiana)"
                value={pAddress}
                onChange={(e) => setPAddress(e.target.value)}
              />
              <Button size="sm" onClick={() => void handleAddPlace()}>
                Save
              </Button>
            </div>
            <div className="space-y-2 pt-1">
              {savedPlaces.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <strong className="text-white">{p.label}</strong>
                    <p className="truncate text-zinc-400">{p.address}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void userService.deleteAddress(Number(p.id)).then(() => loadAll())
                    }
                    className="ml-2 cursor-pointer text-zinc-400 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
