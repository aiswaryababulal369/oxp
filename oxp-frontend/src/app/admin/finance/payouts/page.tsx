"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDate, inr, istDate } from "@/lib/format";
import { Badge, Button, Callout, Card, CardHeader, PageHeader, Proposed, Spinner, Table, cx, useToast } from "@/components/ui";

const TONE = { DRAFT: "neutral", SUBMITTED: "warn", APPROVED: "teal", PAID: "ok", PARTIALLY_FAILED: "err" } as const;

export default function PayoutsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["payout-runs"], queryFn: () => api.admin.payoutRuns() });
  const [sel, setSel] = useState<string | null>(null);
  const inv = () => qc.invalidateQueries({ queryKey: ["payout-runs"] });
  const create = useMutation({ mutationFn: () => api.admin.createPayoutRun(istDate(-8), istDate(-2)), onSuccess: (r) => { inv(); setSel(r.id); toast("Draft run created. Review exceptions, then submit"); } });
  const submit = useMutation({ mutationFn: (id: string) => api.admin.submitPayoutRun(id), onSuccess: () => { inv(); toast("Submitted to checker"); } });
  const approve = useMutation({ mutationFn: (id: string) => api.admin.approvePayoutRun(id), onSuccess: () => { inv(); toast("Approved. Transfers queue in the worker"); } });
  if (q.isLoading || !q.data) return <Spinner />;
  const run = q.data.find((r) => r.id === sel) ?? q.data[0];
  return (
    <div>
      <PageHeader title="Vendor payout runs" sub={<>Weekly, Wednesday 10:00 IST. Maker creates and submits, a different person approves. <Proposed id="A-7" /></>} actions={!q.data.some((r) => r.status === "DRAFT" || r.status === "SUBMITTED") && <Button loading={create.isPending} onClick={() => create.mutate()}><Plus className="size-4" />Create this week&apos;s run</Button>} />
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="space-y-2">
          {q.data.map((r) => (
            <button key={r.id} onClick={() => setSel(r.id)} className={cx("w-full rounded-2xl border bg-surface p-4 text-left", run?.id === r.id ? "border-2 border-plum" : "border-line")}>
              <div className="flex items-center justify-between"><b>{r.id.replace("run_", "Run #")}</b><Badge tone={TONE[r.status]}>{r.status.toLowerCase().replace("_", " ")}</Badge></div>
              <div className="text-sm text-muted">{fmtDate(r.periodStart, { day: "numeric", month: "short" })} – {fmtDate(r.periodEnd, { day: "numeric", month: "short" })}</div>
              <div className="mt-1 font-display text-xl font-extrabold">{inr(r.total)}</div>
            </button>
          ))}
        </div>
        {run && (
          <Card>
            <CardHeader title={`${run.id.replace("run_", "Run #")} · ${run.vendors} vendors`} sub={`Maker ${run.maker}${run.checker ? ` · Checker ${run.checker}` : ""}`} action={
              run.status === "DRAFT" ? <Button loading={submit.isPending} onClick={() => submit.mutate(run.id)}>Submit for approval</Button>
              : run.status === "SUBMITTED" ? <Button variant="teal" loading={approve.isPending} onClick={() => approve.mutate(run.id)}><ShieldCheck className="size-4" />Approve as checker</Button> : null
            } />
            {run.status === "SUBMITTED" && <div className="px-5 pt-4"><Callout tone="info">Checker must be a different finance user from the maker, and re-enter their authenticator code. In the demo, approval is simulated as Joseph Antony.</Callout></div>}
            <Table head={["Vendor", "Bookings", "Gross collected", "Deductions", "Net payout", "Status"]}>
              {run.lines.map((l) => (
                <tr key={l.vendor}>
                  <td className="font-semibold">{l.vendor}{l.holdReasons && <div className="text-[12px] font-normal text-warn">{l.holdReasons.join(", ")}</div>}</td>
                  <td>{l.bookings}</td>
                  <td className="tabular">{inr(l.gross)}</td>
                  <td className="tabular text-err">−{inr(l.deductions)}</td>
                  <td className="font-semibold tabular">{inr(l.net)}</td>
                  <td><Badge tone={l.status === "PAID" ? "ok" : l.status === "READY" ? "teal" : l.status === "ON_HOLD" ? "warn" : "err"}>{l.status.toLowerCase().replace("_", " ")}</Badge></td>
                </tr>
              ))}
            </Table>
            <div className="border-t border-line px-5 py-3 text-sm text-muted">Deductions are commission, GST on commission, TCS, TDS and penalties. Lines on hold move to next week automatically.</div>
          </Card>
        )}
      </div>
    </div>
  );
}
