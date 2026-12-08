import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { driverService } from "@/services/driver.service";
import { toast } from "@/store/toastStore";
import type { DriverProfile } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function AdminDriverDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [driver, setDriver] = useState<DriverProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [acting, setActing] = useState(false);

  const loadDriver = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await driverService.getAdminDrivers();
      const list = Array.isArray(res.data) ? res.data : res.data?.results ?? [];
      const found = list.find((d) => String(d.id) === String(id)) ?? null;
      setDriver(found);
      if (!found) setError("Driver record not found.");
    } catch (err) {
      setError(handleAppError(err, "ManagerDriverDetail").message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadDriver();
  }, [loadDriver]);

  const handleVerify = async (status: "approved" | "rejected") => {
    if (!id) return;
    setActing(true);
    try {
      const res = await driverService.verifyDriver(id, {
        status,
        reason: status === "rejected" ? rejectReason : undefined,
      });
      setDriver(res.data);
      toast.success(`Driver ${status}`);
    } catch (err) {
      toast.error("Verification failed", handleAppError(err, "ManagerDriverDetail.verify").message);
    } finally {
      setActing(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading driver details..." />;
  if (error || !driver) return <ErrorState message={error || "Not found"} onRetry={() => void loadDriver()} />;

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => navigate("/admin/drivers")}>
        <ArrowLeft className="h-4 w-4" />
        Back to Drivers
      </Button>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{driver.full_name || driver.user?.full_name || "Driver Profile"}</CardTitle>
            <p className="mt-1 text-sm text-zinc-400">
              {driver.email || driver.user?.email} &bull; {driver.phone || driver.user?.phone}
            </p>
          </div>
          <StatusBadge status={driver.verification_status} />
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-white/[0.04] p-4">
              <p className="text-xs text-zinc-400">Licence Number</p>
              <p className="mt-1 font-mono font-semibold">{driver.license_number || "—"}</p>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-4">
              <p className="text-xs text-zinc-400">Rating</p>
              <p className="mt-1 font-semibold">{driver.rating?.toFixed(1) ?? "5.0"}</p>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-4">
              <p className="text-xs text-zinc-400">Total Rides</p>
              <p className="mt-1 font-semibold">{driver.total_rides ?? 0}</p>
            </div>
          </div>

          <div>
            <h3 className="mb-3 font-semibold">Submitted Documents</h3>
            {!driver.documents?.length ? (
              <p className="text-sm text-zinc-400">No documents uploaded yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {driver.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold capitalize">
                        {String(doc.document_type ?? "").replace(/_/g, " ")}
                      </p>
                      {doc.file_url && (
                        <a
                          href={doc.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-blue-600 hover:underline"
                        >
                          View file
                        </a>
                      )}
                    </div>
                    <StatusBadge status={doc.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
            <Button
              disabled={acting}
              onClick={() => void handleVerify("approved")}
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve Driver
            </Button>
            <div className="flex flex-1 gap-2">
              <Input
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Rejection reason (optional)"
              />
              <Button
                variant="destructive"
                disabled={acting}
                onClick={() => void handleVerify("rejected")}
              >
                <XCircle className="h-4 w-4" />
                Reject
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
