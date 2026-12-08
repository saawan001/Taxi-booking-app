import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/common/ErrorState";
import { Pagination } from "@/components/common/Pagination";
import { SearchInput } from "@/components/common/SearchInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable, type Column } from "@/components/tables/DataTable";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDebounce } from "@/hooks/useDebounce";
import api from "@/services/api";
import { managerService } from "@/services/manager.service";
import { toast } from "@/store/toastStore";
import type { User } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatDate } from "@/utils/formatters";

export function AdminCustomersPage() {
  const [customers, setCustomers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<User | null>(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await managerService.getCustomers({
        search: debouncedSearch || undefined,
        page,
      });
      if (Array.isArray(res.data)) {
        setCustomers(res.data);
        setTotalCount(res.data.length);
      } else {
        setCustomers(res.data?.results ?? []);
        setTotalCount(res.data?.count ?? 0);
      }
    } catch (err) {
      setError(handleAppError(err, "ManagerCustomers").message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const columns: Column<User>[] = [
    {
      key: "name",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="font-semibold text-white">{row.full_name || "—"}</p>
          <p className="text-xs text-zinc-400">{row.email}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (row) => row.phone || "—",
    },
    {
      key: "verified",
      header: "Email Verified",
      render: (row) => (row.is_email_verified ? "Verified" : "Pending"),
    },
    {
      key: "joined",
      header: "Joined",
      render: (row) => <span className="text-xs text-zinc-400">{formatDate(row.created_at)}</span>,
    },
    {
      key: "status_action",
      header: "Account",
      render: (row) => (
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-2"
        >
          <StatusBadge status={row.is_active === false ? "inactive" : "active"} />
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              try {
                const nextActive = row.is_active === false;
                await api.patch(`/api/admin/customers/${row.id}/status/`, {
                  is_active: nextActive,
                });
                toast.success(
                  nextActive ? "Customer activated" : "Customer blocked",
                  `${row.full_name || row.email} is now ${nextActive ? "active" : "blocked"}.`
                );
                void loadCustomers();
              } catch (err) {
                toast.error("Update failed", handleAppError(err, "AdminCustomers.toggle").message);
              }
            }}
          >
            {row.is_active === false ? "Activate" : "Block"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-sm text-zinc-400">Search and inspect passenger accounts.</p>
        </div>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search name, email, or phone..."
          className="sm:w-72"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void loadCustomers()} />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={customers}
            keyExtractor={(r) => r.id}
            loading={loading}
            onRowClick={setSelected}
            emptyTitle="No customers found"
            emptyDescription="No customer records match your query."
          />
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(totalCount / 10))}
            onPageChange={setPage}
          />
        </>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.full_name || "Customer Details"}</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="mt-4 space-y-2 text-sm">
              <p>
                <span className="text-zinc-400">Email:</span> {selected.email}
              </p>
              <p>
                <span className="text-zinc-400">Phone:</span> {selected.phone || "—"}
              </p>
              <p>
                <span className="text-zinc-400">Joined:</span> {formatDate(selected.created_at)}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
