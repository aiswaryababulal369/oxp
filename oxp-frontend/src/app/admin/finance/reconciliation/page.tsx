"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDate, inr, istDate } from "@/lib/format";
import { Badge, Button, Callout, Card, CardHeader, PageHeader, Spinner, Stat, Table, cx, useToast } from "@/components/ui";

export default function ReconciliationPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [date, setDate] = useState(istDate(-1));
  const q = useQuery({ queryKey: ["recon", date], queryFn: () => api.admin.reconciliation(date) });
  const close = useMutation({ mutationFn: () => api.admin.closeReconciliation(date), onSuccess: () => { qc.invalidateQueries({ queryKey: ["recon"] }); toast(`${fmtDate(date)} marked reconciled`); } });
  const days = Array.from({ length: 7 }, (_, i) => istDate(-1 - i));
  return (
    <div>
      <PageHeader title="Gateway reconciliation" sub="Razorpay settlements matched against OXP payments and refunds (daily job at 06:00). Unmatched items hold the payout lines of their booking." />
      <div className="scroll-x mb-5 flex gap-2">
        {days.map((d) => (
          <button key={d} onClick={() => setDate(d)} aria-pressed={d === date} className={cx("min-h-11 shrink-0 rounded-xl border px-4 text-sm font-semibold", d === date ? "border-plum bg-plum text-white" : "border-line bg-surface")}>{fmtDate(d)}</button>
        ))}
      </div>
      {q.isLoading || !q.data ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Stat label="Payments captured" value={inr(q.data.totals.payments)} />
            <Stat label="Refunds" value={inr(q.data.totals.refunds)} />
            <Stat label="Settled to bank" value={inr(q.data.totals.settled)} tone="teal" />
            <Stat label="Gateway fees" value={inr(q.data.totals.fees)} />
            <Stat label="Matched lines" value={q.data.matched} hint={`${q.data.mismatches.length} need review`} tone={q.data.mismatches.length ? "marigold" : "plain"} />
          </div>
          <Card className="mt-6">
            <CardHeader title={`Mismatches · ${fmtDate(date)}`} action={q.data.status === "RECONCILED" ? <Badge tone="ok"><CheckCircle2 className="size-3.5" />Reconciled</Badge> : <Button loading={close.isPending} onClick={() => close.mutate()}>Mark day reconciled</Button>} />
            {q.data.mismatches.length === 0 ? <div className="p-5"><Callout tone="ok">Every payment and refund matched the settlement file.</Callout></div> : (
              <Table head={["Type", "Gateway ref", "Booking", "OXP", "Gateway", "Note"]}>
                {q.data.mismatches.map((m) => (
                  <tr key={m.id}>
                    <td><Badge tone={m.kind === "DUPLICATE" ? "err" : "warn"}>{m.kind.replace(/_/g, " ").toLowerCase()}</Badge></td>
                    <td className="text-sm">{m.reference}</td>
                    <td className="whitespace-nowrap text-sm font-semibold">{m.bookingRef}</td>
                    <td className="tabular">{m.oxpAmount ? inr(m.oxpAmount) : "—"}</td>
                    <td className="tabular">{m.gatewayAmount ? inr(m.gatewayAmount) : "—"}</td>
                    <td className="text-sm text-muted">{m.note}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
