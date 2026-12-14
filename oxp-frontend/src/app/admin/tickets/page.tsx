"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDateTime, relativeTime } from "@/lib/format";
import { Badge, Button, Card, CardHeader, PageHeader, Spinner, Tabs, Textarea, cx, useToast } from "@/components/ui";

export default function TicketsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["admin-tickets"], queryFn: () => api.admin.tickets() });
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const [sel, setSel] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [now] = useState(() => Date.now());
  const resolve = useMutation({
    mutationFn: ({ id, o }: { id: string; o: "UPHELD" | "REJECTED" | "RESOLVED" }) => api.admin.resolveTicket(id, o, note),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-tickets"] }); toast("Ticket resolved and guest notified"); setNote(""); },
  });
  if (q.isLoading || !q.data) return <Spinner />;
  const order = { P1: 0, P2: 1, P3: 2 };
  const list = q.data.data.filter((t) => (tab === "open" ? t.status !== "RESOLVED" : t.status === "RESOLVED")).sort((a, b) => order[a.priority] - order[b.priority] || a.slaDueAt.localeCompare(b.slaDueAt));
  const t = list.find((x) => x.id === sel) ?? list[0];
  return (
    <div>
      <PageHeader title="Tickets and disputes" sub="Sorted by priority, then SLA. Disputes put the booking's payout on hold until decided." />
      <Tabs value={tab} onChange={(v) => { setTab(v); setSel(null); }} tabs={[{ value: "open", label: "Open", count: q.data.data.filter((x) => x.status !== "RESOLVED").length }, { value: "resolved", label: "Resolved" }]} />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="space-y-2">
          {list.map((x) => {
            const overdue = new Date(x.slaDueAt) < new Date(now + 3 * 3600000);
            return (
              <button key={x.id} onClick={() => setSel(x.id)} className={cx("w-full rounded-2xl border bg-surface p-4 text-left", t?.id === x.id ? "border-2 border-plum" : "border-line")}>
                <div className="flex flex-wrap items-center gap-2"><Badge tone={x.priority === "P1" ? "err" : x.priority === "P2" ? "warn" : "neutral"}>{x.priority}</Badge><Badge tone={x.category === "DISPUTE" ? "err" : "plum"}>{x.category.toLowerCase()}</Badge><span className="ml-auto text-[12px] text-muted">{x.id}</span></div>
                <div className="mt-1 font-semibold">{x.subject}</div>
                <div className={cx("mt-1 flex items-center gap-1 text-[13px]", overdue && x.status !== "RESOLVED" ? "font-semibold text-err" : "text-muted")}><Clock className="size-3.5" />SLA {relativeTime(x.slaDueAt)} · {x.status.replace("_", " ").toLowerCase()}</div>
              </button>
            );
          })}
        </div>
        {t && (
          <Card>
            <CardHeader title={t.subject} sub={`${t.openedBy} · ${t.bookingRef ?? "no booking"} · opened ${fmtDateTime(t.createdAt)}`} />
            <ol className="space-y-3 px-5 py-4">
              {t.messages.map((m, i) => (
                <li key={i} className={cx("max-w-[85%] rounded-2xl px-4 py-3", m.from === "OXP Support" ? "ml-auto bg-plum text-white" : "bg-canvas")}>
                  <div className="text-[12px] opacity-75">{m.from} · {fmtDateTime(m.at)}</div>
                  <div className="text-[15px]">{m.text}</div>
                </li>
              ))}
            </ol>
            {t.status !== "RESOLVED" && (
              <div className="border-t border-line px-5 py-4">
                <Textarea placeholder="Decision note (sent to guest and vendor)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Decision note" />
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  {t.category === "DISPUTE" ? (
                    <>
                      <Button variant="outline" disabled={!note} onClick={() => resolve.mutate({ id: t.id, o: "REJECTED" })}>Reject dispute</Button>
                      <Button disabled={!note} onClick={() => resolve.mutate({ id: t.id, o: "UPHELD" })}>Uphold and refund per policy</Button>
                    </>
                  ) : (
                    <Button disabled={!note} onClick={() => resolve.mutate({ id: t.id, o: "RESOLVED" })}>Reply and resolve</Button>
                  )}
                </div>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
