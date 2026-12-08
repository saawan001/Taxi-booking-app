import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supportTicketSchema, type SupportTicketFormValues } from "@/schemas/booking.schema";
import { managerService } from "@/services/manager.service";
import { toast } from "@/store/toastStore";
import type { SupportTicket } from "@/types";
import { handleAppError } from "@/utils/errorHandler";
import { formatDate } from "@/utils/formatters";

export function CustomerSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SupportTicketFormValues>({
    resolver: zodResolver(supportTicketSchema),
    defaultValues: { priority: "medium" },
  });

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await managerService.getSupportTickets();
      setTickets(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(handleAppError(err, "CustomerSupport.load").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const onSubmit = async (values: SupportTicketFormValues) => {
    setSubmitting(true);
    try {
      await managerService.createSupportTicket(values);
      toast.success("Support ticket created", "Our team will respond shortly.");
      reset();
      void loadTickets();
    } catch (err) {
      toast.error("Failed to submit ticket", handleAppError(err, "CustomerSupport.create").message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <Card>
          <CardHeader>
            <CardTitle>Open a Support Ticket</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="subject">Subject</Label>
                <Input id="subject" placeholder="Issue with recent ride" {...register("subject")} />
                {errors.subject && (
                  <p className="text-xs text-red-600">{errors.subject.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="priority">Priority</Label>
                <select
                  id="priority"
                  {...register("priority")}
                  className="h-11 w-full rounded-lg border border-white/10 bg-[#111318] px-3 text-sm text-zinc-100 focus:border-[#FACC15] focus:outline-none"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">Description</Label>
                <textarea
                  id="description"
                  rows={4}
                  placeholder="Describe what happened..."
                  {...register("description")}
                  className="w-full rounded-lg border border-white/10 bg-[#111318] p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#FACC15] focus:outline-none"
                />
                {errors.description && (
                  <p className="text-xs text-red-600">{errors.description.message}</p>
                )}
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "Submitting..." : "Submit Ticket"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-7">
        <Card>
          <CardHeader>
            <CardTitle>Your Support Tickets</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <LoadingSpinner label="Loading tickets..." />
            ) : error ? (
              <ErrorState message={error} onRetry={() => void loadTickets()} />
            ) : tickets.length === 0 ? (
              <EmptyState
                title="No support tickets"
                description="Need help with a trip or payment? Submit a ticket on the left."
              />
            ) : (
              <div className="divide-y divide-white/10">
                {tickets.map((t) => (
                  <div key={t.id} className="py-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-white">{t.subject}</p>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="mt-1 text-sm text-zinc-400">{t.description}</p>
                    <p className="mt-1.5 text-xs text-neutral-400">{formatDate(t.created_at)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
