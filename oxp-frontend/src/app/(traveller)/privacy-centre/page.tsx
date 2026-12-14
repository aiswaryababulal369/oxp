"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, PenLine, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { Badge, Button, Card, CardHeader, PageHeader, Spinner, cx, useToast } from "@/components/ui";

export default function PrivacyCentrePage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["privacy"], queryFn: () => api.support.privacy() });
  const toggle = useMutation({ mutationFn: (p: string) => api.support.withdrawConsent(p), onSuccess: () => qc.invalidateQueries({ queryKey: ["privacy"] }) });
  const req = useMutation({
    mutationFn: (t: "ACCESS" | "CORRECTION" | "ERASURE") => api.support.privacyRequest(t),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["privacy"] });
      toast("Request received. We'll verify it's you by OTP and reply within 30 days");
    },
  });
  if (q.isLoading || !q.data) return <Spinner />;
  const d = q.data;
  return (
    <div>
      <PageHeader title="Privacy centre" sub={`Control how OXP uses your data under India's DPDP Act. Notice version ${d.noticeVersion}.`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Your choices" sub="Change these any time. Booking messages are needed to deliver your tickets." />
          <ul className="divide-y divide-line">
            {d.consents.map((c) => (
              <li key={c.purpose} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1">
                  <div className="font-semibold">{c.label}</div>
                  <div className="text-[13px] text-muted">{c.granted ? `On since ${fmtDate(c.grantedAt ?? "")}` : "Off"}</div>
                </div>
                <button
                  role="switch"
                  aria-checked={c.granted}
                  aria-label={c.label}
                  disabled={c.purpose === "booking"}
                  onClick={() => toggle.mutate(c.purpose)}
                  className={cx("relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50", c.granted ? "bg-plum" : "bg-border")}
                >
                  <span className={cx("absolute top-1 size-5 rounded-full bg-white transition", c.granted ? "left-6" : "left-1")} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="What we hold about you" />
          <dl className="divide-y divide-line">
            {d.dataHeld.map((x) => (
              <div key={x.label} className="grid grid-cols-[130px_1fr] gap-3 px-5 py-3 text-[15px]">
                <dt className="text-muted">{x.label}</dt>
                <dd>{x.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <h3 className="font-bold">Make a request</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => req.mutate("ACCESS")}><Download className="size-4" />Get a copy of my data</Button>
            <Button variant="secondary" onClick={() => req.mutate("CORRECTION")}><PenLine className="size-4" />Correct my details</Button>
            <Button variant="danger" onClick={() => req.mutate("ERASURE")}><Trash2 className="size-4" />Delete my account</Button>
          </div>
          <p className="mt-2 text-[13px] text-muted">Invoices must be kept for 8 years under tax law, so erasure anonymises them instead of deleting.</p>
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
            {d.requests.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-[15px]">
                <span className="flex-1">{r.type === "ACCESS" ? "Copy of my data" : r.type === "CORRECTION" ? "Correction" : "Erasure"} · {fmtDate(r.createdAt)}</span>
                <Badge tone={r.status === "CLOSED" ? "ok" : "warn"}>{r.status.replace("_", " ").toLowerCase()}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
