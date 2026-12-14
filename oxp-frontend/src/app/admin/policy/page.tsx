"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { Badge, Button, Card, CardHeader, PageHeader, Proposed, Spinner } from "@/components/ui";

const CONFIG = [
  ["payment.advance.min_bps", "3000", "Minimum advance 30% (or commission + GST + gateway floor)", "A-1"],
  ["hold.ttl_minutes", "10", "Inventory hold while the guest pays", "FR-C5"],
  ["noshow.grace_minutes", "15", "Grace before a guest can be marked no-show", "BR-18"],
  ["payout.weekday", "WED 10:00 IST", "Weekly vendor payout run", "A-7"],
  ["affiliate.fee_bps", "500", "Affiliate fee on value before vendor GST, earned when boarded", "A-6"],
  ["affiliate.attribution_days", "7", "Last-scan window", "A-6"],
  ["tax.tcs_base", "FULL_VALUE", "TCS base until CA confirms", "A-8"],
];

export default function PolicyPage() {
  const q = useQuery({ queryKey: ["policy"], queryFn: () => api.admin.policy() });
  if (q.isLoading || !q.data) return <Spinner />;
  const p = q.data;
  return (
    <div>
      <PageHeader title="Policies and configuration" sub="Policy changes create a new version. Bookings keep the version they were made under." actions={<Button>New policy version</Button>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={<>Cancellation policy {p.version} <Proposed id="A-4" /></>} sub={`Effective from ${fmtDate(p.effectiveFrom)}`} />
          <ul className="divide-y divide-line">
            {p.bands.map((b) => <li key={b.from} className="flex justify-between gap-4 px-5 py-3"><span>{b.label}</span><b>{b.fee}</b></li>)}
            <li className="flex justify-between gap-4 px-5 py-3"><span>Vendor cancellation (breakdown, overbooked)</span><b>10% penalty to vendor</b></li>
            <li className="flex justify-between gap-4 px-5 py-3"><span>Free reschedule</span><b>Once, ≥ {p.freeRescheduleHours} h before</b></li>
          </ul>
          <div className="border-t border-line px-5 py-3 text-sm text-muted">History: {p.history.map((h) => `${h.version} from ${fmtDate(h.from)}`).join(" · ")}</div>
        </Card>
        <Card>
          <CardHeader title="Rule configuration" sub="Each proposed rule is data, so a different client decision changes a value, not code" />
          <ul className="divide-y divide-line">
            {CONFIG.map(([k, v, d, ref]) => (
              <li key={k} className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-2"><code className="rounded bg-plum-tint px-1.5 text-[13px] text-plum">{k}</code><b>{v}</b><Badge tone="warn" className="ml-auto">{ref}</Badge></div>
                <div className="text-sm text-muted">{d}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
