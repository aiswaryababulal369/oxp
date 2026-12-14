"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { fmtDateTime, inr } from "@/lib/format";
import { Badge, Button, Card, CardHeader, PageHeader, Spinner, useToast } from "@/components/ui";

export default function RefundsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["refunds"], queryFn: () => api.admin.refunds() });
  const m = useMutation({ mutationFn: ({ id, a }: { id: string; a: boolean }) => api.admin.decideRefund(id, a), onSuccess: (_, v) => { qc.invalidateQueries({ queryKey: ["refunds"] }); toast(v.a ? "Refund approved and queued with Razorpay" : "Refund rejected", v.a ? "ok" : "info"); } });
  if (q.isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Exceptional refunds" sub="Refunds outside the cancellation policy, requested by Support or Hub ops. Finance decides the amount and who bears it." />
      <div className="grid gap-4 lg:grid-cols-2">
        {q.data?.map((r) => (
          <Card key={r.id}>
            <CardHeader title={`${inr(r.amount)} to ${r.guest}`} sub={`${r.bookingRef} · ${fmtDateTime(r.createdAt)}`} action={<Badge tone={r.status === "PENDING_APPROVAL" ? "warn" : r.status === "REJECTED" ? "err" : "ok"}>{r.status.toLowerCase().replace("_", " ")}</Badge>} />
            <div className="px-5 py-4 text-[15px]">
              <p>{r.reason}</p>
              <p className="mt-2 text-sm text-muted">Requested by {r.requestedBy} · borne by <b>{r.bearer === "VENDOR" ? "vendor ledger" : r.bearer === "OXP" ? "OXP" : "split"}</b></p>
              {r.status === "PENDING_APPROVAL" && (
                <div className="mt-4 flex justify-end gap-2">
                  <Button variant="outline" onClick={() => m.mutate({ id: r.id, a: false })}>Reject</Button>
                  <Button onClick={() => m.mutate({ id: r.id, a: true })}>Approve refund</Button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
