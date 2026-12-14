"use client";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDate, inr } from "@/lib/format";
import { Badge, Button, Callout, Card, PageHeader, Spinner, Table, useToast } from "@/components/ui";

const LABEL: Record<string, [string, "ok" | "warn" | "plum" | "neutral" | "teal"]> = {
  GENERATED: ["generated", "neutral"],
  INVOICE_NEEDED: ["invoice needed", "warn"],
  INVOICE_RECEIVED: ["invoice received", "teal"],
  PAID: ["paid", "ok"],
  CARRIED_FORWARD: ["below ₹500, carried forward", "neutral"],
};

export default function StatementsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["statements"], queryFn: () => api.partner.statements() });
  const up = useMutation({ mutationFn: ({ id, name }: { id: string; name: string }) => api.partner.uploadInvoice(id, name), onSuccess: () => { qc.invalidateQueries({ queryKey: ["statements"] }); qc.invalidateQueries({ queryKey: ["partner-dash"] }); toast("Invoice received. Payout will be released by the 10th"); } });
  if (q.isLoading || !q.data) return <Spinner />;
  const needs = q.data.find((s) => s.status === "INVOICE_NEEDED");
  return (
    <div>
      <PageHeader title="Statements and payouts" sub="Statement on the 1st. GST-registered partners upload an invoice by the 5th. Payout by the 10th if the total is ₹500 or more. TDS is deducted as required." />
      {needs && <Callout tone="warn" className="mb-4" title={`${needs.month}: upload your invoice for ${inr(needs.gross)}`}>Due by {fmtDate(needs.invoiceDueBy!)}. Raise it to OXP Experiences Pvt Ltd for the gross amount; TDS is deducted on our side.</Callout>}
      <Card>
        <Table head={["Month", "Bookings", "Gross fees", "TDS", "Net payout", "Status", ""]}>
          {q.data.map((s) => (
            <tr key={s.id}>
              <td className="font-semibold">{s.month}</td>
              <td>{s.bookings}</td>
              <td className="tabular">{inr(s.gross)}</td>
              <td className="tabular text-err">−{inr(s.tds)}</td>
              <td className="font-semibold tabular">{inr(s.net)}</td>
              <td><Badge tone={LABEL[s.status][1]}>{LABEL[s.status][0]}</Badge>{s.paidOn && <div className="text-[12px] text-muted">on {fmtDate(s.paidOn)}</div>}</td>
              <td className="text-right">
                {s.status === "INVOICE_NEEDED" ? (
                  <Button size="sm" loading={up.isPending} onClick={() => { setTarget(s.id); file.current?.click(); }}><Upload className="size-4" />Upload invoice</Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => toast("Statement PDF comes from the backend", "info")}><Download className="size-4" />PDF</Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      <input ref={file} type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f && target) up.mutate({ id: target, name: f.name }); e.target.value = ""; }} />
      <p className="mt-3 text-sm text-muted">No file handy? <button className="font-semibold text-plum underline" onClick={() => needs && up.mutate({ id: needs.id, name: "demo-invoice.pdf" })}>Use a sample invoice</button> for the demo.</p>
    </div>
  );
}
