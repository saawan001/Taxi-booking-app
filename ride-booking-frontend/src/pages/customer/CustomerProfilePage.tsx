import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, Trash2, Upload } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { LocationAutocompleteInput } from "@/components/forms/LocationAutocompleteInput";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfile } from "@/hooks/useProfile";
import { profileSchema, type ProfileFormValues } from "@/schemas/booking.schema";
import { userService } from "@/services/user.service";
import { toast } from "@/store/toastStore";
import type { LocationSuggestion } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function CustomerProfilePage() {
  const { profile, addresses, loading, error, refetch } = useProfile();
  const [saving, setSaving] = useState(false);
  const [addressLabel, setAddressLabel] = useState("");
  const [addressQuery, setAddressQuery] = useState("");
  const [selectedLoc, setSelectedLoc] = useState<LocationSuggestion | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name || "",
        phone: profile.phone || "",
        email: profile.email || "",
      });
    }
  }, [profile, reset]);

  const onSaveProfile = async (values: ProfileFormValues) => {
    setSaving(true);
    try {
      await userService.updateProfile(values);
      toast.success("Profile updated");
      void refetch();
    } catch (err) {
      toast.error("Update failed", handleAppError(err, "CustomerProfile.update").message);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await userService.uploadProfileImage(file);
      // toast.success("Profile photo updated");b
      void refetch();
    } catch (err) {
      toast.error("Upload failed", handleAppError(err, "CustomerProfile.upload").message);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressLabel || !selectedLoc) {
      toast.warning("Incomplete address", "Enter a label and choose a location.");
      return;
    }
    try {
      await userService.addAddress({
        label: addressLabel,
        address: selectedLoc.address || selectedLoc.label,
        latitude: selectedLoc.latitude,
        longitude: selectedLoc.longitude,
      });
      setAddressLabel("");
      setAddressQuery("");
      setSelectedLoc(null);
      toast.success("Address saved");
      void refetch();
    } catch (err) {
      toast.error("Could not save address", handleAppError(err, "CustomerProfile.addAddress").message);
    }
  };

  const handleDeleteAddress = async (id: string | number) => {
    try {
      await userService.deleteAddress(id);
      toast.info("Address removed");
      void refetch();
    } catch (err) {
      toast.error("Delete failed", handleAppError(err, "CustomerProfile.deleteAddress").message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading profile..." />;
  if (error) return <ErrorState message={error} onRetry={() => void refetch()} />;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={profile?.avatar_url} alt={profile?.full_name} />
              <AvatarFallback>
                {(profile?.full_name || profile?.email || "U").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 px-3.5 py-2 text-sm font-medium hover:bg-white/[0.05]">
              <Upload className="h-4 w-4" />
              Change photo
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>
          </div>

          <form onSubmit={handleSubmit(onSaveProfile)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full name</Label>
              <Input id="full_name" {...register("full_name")} />
              {errors.full_name && (
                <p className="text-xs text-red-600">{errors.full_name.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...register("email")} />
              {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" {...register("phone")} />
              {errors.phone && <p className="text-xs text-red-600">{errors.phone.message}</p>}
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Saved Addresses</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleAddAddress} className="space-y-3 rounded-xl bg-white/[0.04] p-4">
            <Input
              value={addressLabel}
              onChange={(e) => setAddressLabel(e.target.value)}
              placeholder="Label (e.g. Home, Office)"
            />
            <LocationAutocompleteInput
              value={addressQuery}
              onChange={setAddressQuery}
              onSelect={setSelectedLoc}
              placeholder="Search address"
            />
            <Button type="submit" variant="secondary" size="sm">
              Save Address
            </Button>
          </form>

          <div className="divide-y divide-white/10">
            {addresses.length === 0 ? (
              <p className="py-4 text-sm text-zinc-400">No saved addresses yet.</p>
            ) : (
              addresses.map((addr) => (
                <div key={addr.id} className="flex items-center justify-between py-3">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 text-zinc-400" />
                    <div>
                      <p className="text-sm font-semibold">{addr.label}</p>
                      <p className="text-xs text-zinc-400">{addr.address}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => void handleDeleteAddress(addr.id)}
                    aria-label="Delete address"
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
