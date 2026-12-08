import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { Modal } from "@/components/common/Modal";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import api from "@/services/api";
import { managerService } from "@/services/manager.service";
import { toast } from "@/store/toastStore";
import type { SupportTicket } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatDate } from "@/utils/formatters";

export function AdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [statusValue, setStatusValue] = useState("open");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await managerService.getSupportTickets();
      setTickets(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(handleAppError(err, "ManagerSupport").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const openManage = (ticket: SupportTicket) => {
    setSelected(ticket);
    setStatusValue(ticket.status || "open");
    setAdminNotes((ticket as SupportTicket & { admin_notes?: string }).admin_notes || "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await api.patch(`/api/admin/support/tickets/${selected.id}/`, {
        status: statusValue,
        admin_notes: adminNotes,
      });
      toast.success("Ticket updated", `Ticket #${selected.id} is now ${statusValue}.`);
      setSelected(null);
      void loadTickets();
    } catch (err) {
      toast.error("Update failed", handleAppError(err, "AdminSupport.update").message);
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<SupportTicket>[] = [
    {
      key: "subject",
      header: "Subject",
      render: (t) => (
        <div>
          <p className="font-semibold text-white">{t.subject}</p>
          <p className="line-clamp-1 text-xs text-zinc-400">{t.description}</p>
        </div>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      render: (t) => <span className="capitalize">{t.priority || "medium"}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: "created",
      header: "Created",
      render: (t) => <span className="text-xs text-zinc-400">{formatDate(t.created_at)}</span>,
    },
    {
      key: "actions",
      header: "",
      render: (t) => (
        <Button size="sm" variant="outline" onClick={() => openManage(t)}>
          Manage
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Support Desk</h1>
        <p className="text-sm text-zinc-400">Customer and driver support requests.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void loadTickets()} />
      ) : (
        <DataTable
          columns={columns}
          data={tickets}
          keyExtractor={(t) => t.id}
          loading={loading}
          emptyTitle="No support tickets"
          emptyDescription="Incoming support tickets will appear here."
        />
      )}

      <Modal
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected ? `Manage Ticket #${selected.id}` : "Manage Ticket"}
      >
        {selected && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
              <p className="font-semibold text-white">{selected.subject}</p>
              <p className="mt-1 text-zinc-300">{selected.description}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ticket-status">Status</Label>
              <select
                id="ticket-status"
                value={statusValue}
                onChange={(e) => setStatusValue(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-white/15 bg-zinc-900 px-3 text-sm text-white"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-notes">Admin Reply / Notes</Label>
              <textarea
                id="admin-notes"
                rows={4}
                placeholder="Write a resolution note for this ticket..."
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Saving..." : "Update Ticket"}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
