"use client";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { api } from "@/lib/api";
import { Button, Card, CardHeader, PageHeader, Spinner } from "@/components/ui";

export default function PartnerProfile() {
  const q = useQuery({ queryKey: ["partner-profile"], queryFn: () => api.partner.profile() });
  if (q.isLoading || !q.data) return <Spinner />;
  const p = q.data;
  const rows: [string, string][] = [
    ["Business", p.businessName],
    ["Type", p.type],
    ["Contact", p.contactName],
    ["Phone", p.phone],
    ["Email", p.email],
    ["Address", p.address],
    ["GSTIN", p.gstin ?? "Not registered"],
    ["PAN", p.pan],
    ["Payout bank", p.bank],
  ];
  return (
    <div>
      <PageHeader title="Business profile" sub="Changes to bank or tax details are re-verified, and payouts pause for 48 hours after a bank change." actions={<Button variant="outline">Request a change</Button>} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2">{p.businessName}<BadgeCheck className="size-5 text-teal" /></span>} sub="OXP-verified partner" />
          <dl className="divide-y divide-line">
            {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[140px_1fr] gap-3 px-5 py-3 text-[15px]"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </Card>
        <Card>
          <CardHeader title="Staff phones" sub="Bookings made from these numbers are not credited to you (self-referral rule)" />
          <ul className="divide-y divide-line">{p.staffPhones.map((s) => <li key={s} className="px-5 py-3">{s}</li>)}</ul>
        </Card>
      </div>
    </div>
  );
}
