"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import { Badge, Card, PageHeader, Proposed, Spinner, Stat, Table } from "@/components/ui";

export default function AffiliatesPage() {
  const q = useQuery({ queryKey: ["affiliates"], queryFn: () => api.admin.affiliates() });
  if (q.isLoading || !q.data) return <Spinner />;
  const live = q.data.filter((a) => a.status === "VERIFIED");
  const scans = live.reduce((s, a) => s + a.scans30d, 0);
  const bookings = live.reduce((s, a) => s + a.bookings30d, 0);
  return (
    <div>
      <PageHeader title="Affiliates" sub={<>Hotels, homestays, hostels, cafes and travel desks with OXP standee QR codes. 5% fee, earned when the guest boards. <Proposed id="A-6" /></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Active partners" value={live.length} />
        <Stat label="Scans (30 d)" value={scans} />
        <Stat label="Bookings (30 d)" value={bookings} hint={`${((bookings / scans) * 100).toFixed(1)}% conversion`} tone="teal" />
        <Stat label="Fees earned (30 d)" value={inr(live.reduce((s, a) => s + a.feesEarned, 0))} tone="marigold" />
      </div>
      <Card className="mt-6">
        <Table head={["Partner", "Type", "Hub", "Standees", "Scans 30 d", "Bookings 30 d", "Conversion", "Fees earned", "Status"]}>
          {q.data.map((a) => (
            <tr key={a.id}>
              <td className="font-semibold">{a.name}</td>
              <td className="text-sm">{a.type}</td>
              <td>{a.hubId === "hub_alp" ? "Alappuzha" : "Kochi"}</td>
              <td>{a.standees}</td>
              <td className="tabular">{a.scans30d}</td>
              <td className="tabular">{a.bookings30d}</td>
              <td className="tabular">{a.scans30d ? `${((a.bookings30d / a.scans30d) * 100).toFixed(1)}%` : "—"}</td>
              <td className="tabular">{inr(a.feesEarned)}</td>
              <td><Badge tone={a.status === "VERIFIED" ? "ok" : "warn"}>{a.status.toLowerCase()}</Badge></td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
