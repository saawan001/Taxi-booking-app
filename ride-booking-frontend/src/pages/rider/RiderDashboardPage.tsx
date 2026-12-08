import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Car, DollarSign, Radio, Star } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { driverService } from "@/services/driver.service";
import { toast } from "@/store/toastStore";
import type { Booking, DriverEarnings, DriverProfile } from "@/types";
import { setStoredActiveRide } from "@/utils/driverActiveRide";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency } from "@/utils/formatters";

export function RiderDashboardPage() {
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [earnings, setEarnings] = useState<DriverEarnings | null>(null);
  const [activeRide, setActiveRide] = useState<Booking | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profRes, earnRes, activeRes, reqRes] = await Promise.all([
        driverService.getProfile(),
        driverService.getEarnings(),
        driverService.getActiveRide(),
        driverService.getRideRequests(),
      ]);
      setProfile(profRes.data);
      setEarnings(earnRes.data);
      const active = activeRes.data ?? null;
      setActiveRide(active);
      setStoredActiveRide(active);
      const reqList = Array.isArray(reqRes.data) ? reqRes.data : [];
      setPendingCount(
        reqList.filter((b) => ["pending", "searching"].includes(b.status)).length
      );
    } catch (err) {
      setError(handleAppError(err, "RiderDashboard").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!profile?.is_online || !navigator.geolocation) return;
    const sendPos = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void driverService
            .updateLocation(pos.coords.latitude, pos.coords.longitude)
            .catch(() => {});
        },
        () => {}
      );
    };
    sendPos();
    const timer = setInterval(sendPos, 15000);
    return () => clearInterval(timer);
  }, [profile?.is_online]);

  const handleToggleAvailability = async (checked: boolean) => {
    setToggling(true);
    try {
      await driverService.updateAvailability(checked);
      setProfile((prev) => (prev ? { ...prev, is_online: checked } : prev));
      toast.success(checked ? "You are now Online" : "You are now Offline");
    } catch (err) {
      toast.error("Status update failed", handleAppError(err, "RiderDashboard.toggle").message);
    } finally {
      setToggling(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading driver cockpit..." />;
  if (error) return <ErrorState message={error} onRetry={() => void loadDashboard()} />;

  return (
    <div className="space-y-6">
      {/* Duty Toggle Header */}
      <Card className="border-neutral-950 bg-[#161922] text-white">
        <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  profile?.is_online ? "bg-emerald-400" : "bg-zinc-500"
                }`}
              />
              <h1 className="text-xl font-bold">
                {profile?.is_online ? "Online — Ready for Rides" : "Offline"}
              </h1>
            </div>
            <p className="mt-1 text-xs text-neutral-400">
              Verification status:{" "}
              <span className="font-semibold capitalize text-white">
                {profile?.verification_status || "pending"}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-neutral-300">
              {profile?.is_online ? "Go Offline" : "Go Online"}
            </span>
            <Switch
              checked={Boolean(profile?.is_online)}
              disabled={toggling}
              onCheckedChange={(checked) => void handleToggleAvailability(checked)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium">Today</span>
              <DollarSign className="h-4 w-4" />
            </div>
            <p className="mt-2 text-xl font-bold">{formatCurrency(earnings?.today)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium">This Week</span>
              <DollarSign className="h-4 w-4" />
            </div>
            <p className="mt-2 text-xl font-bold">{formatCurrency(earnings?.weekly)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium">Completed</span>
              <Car className="h-4 w-4" />
            </div>
            <p className="mt-2 text-xl font-bold">{earnings?.completed_rides ?? 0}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-xs font-medium">Rating</span>
              <Star className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-xl font-bold">
              {profile?.rating ? profile.rating.toFixed(1) : "5.0"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Active Ride or Pending Requests CTA */}
      {activeRide ? (
        <Card className="border-emerald-500/30 bg-emerald-500/10">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <StatusBadge status={activeRide.status} />
                <span className="text-xs font-medium text-zinc-400">Current Active Ride</span>
              </div>
              <p className="mt-1.5 font-semibold text-white">
                {activeRide.pickup_address} &rarr; {activeRide.dropoff_address}
              </p>
            </div>
            <Button asChild>
              <Link to="/rider/active-ride">
                Open Trip View
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06]">
                <Radio className="h-5 w-5 text-zinc-100" />
              </div>
              <div>
                <p className="font-semibold text-white">
                  {pendingCount} Pending Ride Request{pendingCount === 1 ? "" : "s"}
                </p>
                <p className="text-xs text-zinc-400">View and accept nearby passenger trips</p>
              </div>
            </div>
            <Button variant="outline" asChild>
              <Link to="/rider/requests">View Requests</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
