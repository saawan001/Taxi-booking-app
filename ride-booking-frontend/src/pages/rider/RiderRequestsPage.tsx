import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Check, MapPin, X } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { SharedPoolManifestCard } from "@/components/common/SharedPoolManifestCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { driverService } from "@/services/driver.service";
import { useWebSocketEvent } from "@/hooks/useWebSocket";
import { toast } from "@/store/toastStore";
import type { Booking } from "@/types";
import {
  getStoredActiveRide,
  setStoredActiveRide,
} from "@/utils/driverActiveRide";
import { handleAppError } from "@/utils/errorHandler";
import { formatCurrency } from "@/utils/formatters";

export function RiderRequestsPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<Booking[]>([]);
  const [activeRide, setActiveRide] = useState<Booking | null>(() =>
    getStoredActiveRide()
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadRequests = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const [reqRes, activeRes] = await Promise.all([
        driverService.getRideRequests(),
        driverService.getActiveRide(),
      ]);
      const pendingList = Array.isArray(reqRes.data) ? reqRes.data : [];
      setRequests(
        pendingList.filter((b) => ["pending", "searching"].includes(b.status))
      );

      const currentActive = activeRes.data ?? null;
      setActiveRide(currentActive);
      setStoredActiveRide(currentActive);
    } catch (err) {
      if (!silent) {
        setError(handleAppError(err, "RiderRequests").message);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadRequests();
    const timer = setInterval(() => {
      void loadRequests(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [loadRequests]);

  useWebSocketEvent<{ booking?: Booking }>("new_ride_request", (data) => {
    if (data?.booking) {
      setRequests((prev) => {
        if (prev.some((r) => String(r.id) === String(data.booking!.id))) return prev;
        return [data.booking!, ...prev];
      });
    } else {
      void loadRequests(true);
    }
  });

  useWebSocketEvent<{ booking_id?: number }>("ride_taken", (data) => {
    if (data?.booking_id) {
      setRequests((prev) => prev.filter((r) => String(r.id) !== String(data.booking_id)));
    }
  });

  const handleAccept = async (req: Booking) => {
    const existingActive = activeRide ?? getStoredActiveRide();
    if (existingActive) {
      toast.warning(
        "Active ride in progress",
        "Complete your current ride before accepting another request."
      );
      return;
    }

    const id = String(req.id);
    setActingId(id);
    try {
      const res = await driverService.acceptRide(id);
      const accepted = res.data ?? { ...req, status: "accepted" };
      setStoredActiveRide(accepted);
      setActiveRide(accepted);
      toast.success("Ride accepted!", "Navigate to pickup location.");
      navigate("/rider/active-ride");
    } catch (err) {
      toast.error("Could not accept ride", handleAppError(err, "RiderRequests.accept").message);
      void loadRequests();
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setActingId(id);
    try {
      await driverService.rejectRide(id);
      toast.info("Ride declined");
      setRequests((prev) => prev.filter((r) => String(r.id) !== id));
    } catch (err) {
      toast.error("Action failed", handleAppError(err, "RiderRequests.reject").message);
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Incoming Ride Requests</h1>
          <p className="text-sm text-zinc-400">
            Accept or decline nearby trip requests. Accepted rides must be started within 30 minutes or they are automatically cancelled.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadRequests()}>
          Refresh
        </Button>
      </div>

      {activeRide && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-white">You already have an active ride</p>
              <p className="text-xs text-amber-200/80">
                Complete or cancel your current trip before accepting a new request.
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => navigate("/rider/active-ride")}>
            Go to Active Ride
          </Button>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Checking for ride requests..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadRequests()} />
      ) : requests.length === 0 ? (
        <EmptyState
          showIllustration
          title="No incoming requests"
          description="Stay online and new ride requests near you will appear here."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <Card key={req.id}>
              <CardContent className="space-y-4 p-5">
                <div className="flex items-center justify-between">
                  <StatusBadge status={req.status} />
                  <span className="text-lg font-bold text-white">
                    {formatCurrency(req.estimated_fare)}
                  </span>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                    <div>
                      <p className="text-xs text-zinc-400">Pickup</p>
                      <p className="font-medium">{req.pickup_address}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-xs text-zinc-400">Destination</p>
                      <p className="font-medium">{req.dropoff_address}</p>
                    </div>
                  </div>
                </div>

                {req.shared_group && (
                  <SharedPoolManifestCard group={req.shared_group} compact />
                )}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <Button
                    variant="outline"
                    disabled={actingId === String(req.id)}
                    onClick={() => void handleReject(String(req.id))}
                  >
                    <X className="h-4 w-4" />
                    Decline
                  </Button>
                  <Button
                    disabled={Boolean(activeRide) || actingId === String(req.id)}
                    onClick={() => void handleAccept(req)}
                  >
                    <Check className="h-4 w-4" />
                    {activeRide ? "Active Ride Open" : "Accept Ride"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
