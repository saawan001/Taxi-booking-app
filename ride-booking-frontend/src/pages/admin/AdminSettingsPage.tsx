import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { managerService } from "@/services/manager.service";
import { toast } from "@/store/toastStore";
import type { PlatformSettings } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings>({
    base_fare: 40,
    per_km_rate: 12,
    per_minute_rate: 2,
    cancellation_fee: 30,
    free_cancellation_minutes: 3,
    commission_percentage: 20,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await managerService.getSettings();
      if (res.data) setSettings(res.data);
    } catch (err) {
      setError(handleAppError(err, "ManagerSettings").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await managerService.updateSettings(settings);
      toast.success("Platform settings saved");
    } catch (err) {
      toast.error("Save failed", handleAppError(err, "ManagerSettings.save").message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading platform settings..." />;
  if (error) return <ErrorState message={error} onRetry={() => void loadSettings()} />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Platform Settings</h1>
        <p className="text-sm text-zinc-400">
          Configure fare pricing, cancellation rules, and driver commission rates.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Fare, Cancellation &amp; Commission Rules</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Base Fare</Label>
                <Input
                  type="number"
                  value={settings.base_fare}
                  onChange={(e) => setSettings({ ...settings, base_fare: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Per KM Rate</Label>
                <Input
                  type="number"
                  value={settings.per_km_rate}
                  onChange={(e) => setSettings({ ...settings, per_km_rate: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Per Minute Rate</Label>
                <Input
                  type="number"
                  value={settings.per_minute_rate}
                  onChange={(e) =>
                    setSettings({ ...settings, per_minute_rate: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Cancellation Fee</Label>
                <Input
                  type="number"
                  value={settings.cancellation_fee}
                  onChange={(e) =>
                    setSettings({ ...settings, cancellation_fee: Number(e.target.value) })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Free Cancellation Window (min)</Label>
                <Input
                  type="number"
                  value={settings.free_cancellation_minutes}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      free_cancellation_minutes: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Platform Commission (%)</Label>
                <Input
                  type="number"
                  value={settings.commission_percentage}
                  onChange={(e) =>
                    setSettings({ ...settings, commission_percentage: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Configuration"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
