"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CircleDashed, FileWarning, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import type { VerificationItem } from "@/lib/api/types";
import { fmtDate, relativeTime } from "@/lib/format";
import { Badge, Button, Callout, Card, CardHeader, EmptyState, PageHeader, Spinner, Tabs, Textarea, cx, useToast } from "@/components/ui";

export default function VerificationPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["verification"], queryFn: () => api.admin.verification() });
  const [tab, setTab] = useState<"open" | "returned" | "done">("open");
  const [sel, setSel] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const decide = useMutation({
    mutationFn: ({ id, d }: { id: string; d: "APPROVE" | "RETURN" }) => api.admin.decideVerification(id, d, note),
    onSuccess: (_, v) => { qc.invalidateQueries({ queryKey: ["verification"] }); toast(v.d === "APPROVE" ? "Approved. Applicant notified on WhatsApp" : "Returned with your notes", v.d === "APPROVE" ? "ok" : "info"); setNote(""); },
  });
  if (q.isLoading || !q.data) return <Spinner />;
  const groups = { open: q.data.filter((v) => v.status === "SUBMITTED" || v.status === "IN_REVIEW"), returned: q.data.filter((v) => v.status === "RETURNED"), done: q.data.filter((v) => v.status === "VERIFIED") };
  const list = groups[tab];
  const item = list.find((v) => v.id === sel) ?? list[0];
  return (
    <div>
      <PageHeader title="Verification queue" sub="Vendors, affiliates and new listings. Oldest first. Check every document before approving." />
      <Tabs value={tab} onChange={(t) => { setTab(t); setSel(null); }} tabs={[{ value: "open", label: "To review", count: groups.open.length }, { value: "returned", label: "Returned", count: groups.returned.length }, { value: "done", label: "Approved", count: groups.done.length }]} />
      {list.length === 0 ? <EmptyState title="Nothing here" body="The queue is clear." /> : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="space-y-2">
            {list.map((v) => (
              <button key={v.id} onClick={() => setSel(v.id)} className={cx("w-full rounded-2xl border bg-surface p-4 text-left", item?.id === v.id ? "border-2 border-plum" : "border-line hover:border-plum")}>
                <div className="flex items-center gap-2"><Badge tone={v.kind === "VENDOR" ? "teal" : v.kind === "AFFILIATE" ? "marigold" : "plum"}>{v.kind.toLowerCase()}</Badge><span className="text-[12px] text-muted">{relativeTime(v.submittedAt)}</span></div>
                <div className="mt-1 font-semibold">{v.name}</div>
                <div className="text-sm text-muted">{v.summary}</div>
              </button>
            ))}
          </div>
          {item && <Detail v={item} note={note} setNote={setNote} onDecide={(d) => decide.mutate({ id: item.id, d })} busy={decide.isPending} />}
        </div>
      )}
    </div>
  );
}

function Detail({ v, note, setNote, onDecide, busy }: { v: VerificationItem; note: string; setNote: (s: string) => void; onDecide: (d: "APPROVE" | "RETURN") => void; busy: boolean }) {
  const blocking = v.documents.filter((d) => d.status === "MISSING" || d.status === "EXPIRED");
  return (
    <Card>
      <CardHeader title={v.name} sub={`${v.contact} · ${v.hubId === "hub_alp" ? "Alappuzha" : "Kochi"} · submitted ${fmtDate(v.submittedAt)}`} />
      <div className="px-5 py-4">
        <h4 className="text-sm font-semibold text-muted">Documents</h4>
        <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
          {v.documents.map((d) => (
            <li key={d.label} className="flex items-center gap-3 px-4 py-3">
              {d.status === "OK" ? <CheckCircle2 className="size-5 text-ok" /> : d.status === "UNCHECKED" ? <CircleDashed className="size-5 text-muted" /> : d.status === "EXPIRED" ? <FileWarning className="size-5 text-err" /> : <XCircle className="size-5 text-err" />}
              <span className="flex-1">{d.label}</span>
              <Badge tone={d.status === "OK" ? "ok" : d.status === "UNCHECKED" ? "neutral" : "err"}>{d.status === "EXPIRED" && d.expiresOn ? `expired ${fmtDate(d.expiresOn)}` : d.status.toLowerCase()}</Badge>
              <button className="text-sm font-semibold text-plum">View</button>
            </li>
          ))}
        </ul>
        {blocking.length > 0 && <Callout tone="err" className="mt-4" title="Cannot approve yet">{blocking.map((b) => b.label).join(", ")} {blocking.length > 1 ? "are" : "is"} missing or expired.</Callout>}
        {v.status !== "VERIFIED" && (
          <>
            <label htmlFor="vnote" className="mt-4 block text-sm font-semibold">Note to applicant (required to return)</label>
            <Textarea id="vnote" className="mt-1" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please upload the renewed fire safety certificate" />
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={!note || busy} onClick={() => onDecide("RETURN")}>Return with notes</Button>
              <Button disabled={blocking.length > 0 || busy} onClick={() => onDecide("APPROVE")}><CheckCircle2 className="size-4" />Approve</Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
