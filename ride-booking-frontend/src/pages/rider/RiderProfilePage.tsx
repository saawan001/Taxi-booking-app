import { useCallback, useEffect, useState } from "react";
import { Star, Upload } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { driverService } from "@/services/driver.service";
import { userService } from "@/services/user.service";
import { toast } from "@/store/toastStore";
import type { DriverProfile } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function RiderProfilePage() {
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await driverService.getProfile();
      setProfile(res.data);
      setFullName(res.data.full_name || res.data.user?.full_name || "");
      setPhone(res.data.phone || res.data.user?.phone || "");
    } catch (err) {
      setError(handleAppError(err, "RiderProfile").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await userService.updateProfile({ full_name: fullName, phone });
      toast.success("Driver profile updated");
      void loadProfile();
    } catch (err) {
      toast.error("Update failed", handleAppError(err, "RiderProfile.save").message);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await userService.uploadProfileImage(file);
      toast.success("Profile photo updated");
      void loadProfile();
    } catch (err) {
      toast.error("Upload failed", handleAppError(err, "RiderProfile.avatar").message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading driver profile..." />;
  if (error) return <ErrorState message={error} onRetry={() => void loadProfile()} />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Driver Profile</CardTitle>
          <StatusBadge status={profile?.verification_status || "pending"} />
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarImage src={profile?.user?.avatar_url} />
                <AvatarFallback>{(fullName || "DR").slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold text-white">{fullName || "Driver Partner"}</p>
                <p className="flex items-center gap-1 text-xs text-amber-600">
                  <Star className="h-3.5 w-3.5 fill-amber-500" />
                  {profile?.rating ? profile.rating.toFixed(1) : "5.0"} rating &bull;{" "}
                  {profile?.total_rides ?? 0} rides
                </p>
              </div>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium hover:bg-white/[0.05]">
              <Upload className="h-3.5 w-3.5" />
              Photo
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full name</Label>
              <Input
                id="full_name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Update Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
