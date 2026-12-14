"use client";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { CATEGORY_LABEL, fmtDate, inr } from "@/lib/format";
import { Badge, Button, Card, CardHeader, PageHeader, Proposed, Spinner, Table } from "@/components/ui";

export default function CataloguePage() {
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.admin.categories() });
  const rules = useQuery({ queryKey: ["commission"], queryFn: () => api.admin.commissionRules() });
  const listings = useQuery({ queryKey: ["listings", "all"], queryFn: () => api.catalogue.listings() });
  if (cats.isLoading || rules.isLoading || listings.isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Catalogue and commission" sub="Hubs, categories, published listings and commission rules. The most specific active rule wins." actions={<Button><Plus className="size-4" />Commission rule</Button>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={<>Commission rules <Proposed id="BR-15" /></>} sub="Vendor + category + dates beats vendor + category beats category + dates beats category default" />
          <Table head={["Scope", "Category", "Vendor", "Dates", "Rate", "Priority"]}>
            {rules.data?.map((r) => (
              <tr key={r.id}>
                <td className="text-sm font-semibold">{r.scope}</td>
                <td>{r.category && CATEGORY_LABEL[r.category]}</td>
                <td className="text-sm">{r.vendor ?? "Any"}</td>
                <td className="whitespace-nowrap text-sm">{r.from ? `${fmtDate(r.from, { day: "numeric", month: "short" })} – ${fmtDate(r.to!, { day: "numeric", month: "short" })}` : "Always"}</td>
                <td className="font-display font-bold">{r.rateBps / 100}%</td>
                <td>{r.priority}</td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card>
          <CardHeader title="Categories" />
          <Table head={["Category", "Malayalam", "Instant booking"]}>
            {cats.data?.map((c) => (
              <tr key={c.code}><td className="font-semibold">{c.name}</td><td className="font-ml">{c.nameMl}</td><td><Badge tone={c.instantBookable ? "ok" : "warn"}>{c.instantBookable ? "Yes" : "Enquiry only"}</Badge></td></tr>
            ))}
            <tr><td className="font-semibold">Stays (houseboat overnight, homestay)</td><td className="font-ml">താമസം</td><td><Badge tone="warn">Enquiry only · A-14</Badge></td></tr>
          </Table>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title="Published listings" sub={`${listings.data?.data.length} live across 2 hubs`} />
        <Table head={["Listing", "Vendor", "Hub", "Category", "Private", "Shared / seat", "Rating"]}>
          {listings.data?.data.map((l) => (
            <tr key={l.id}>
              <td className="font-semibold">{l.title}</td>
              <td className="text-sm">{l.vendorName}</td>
              <td>{l.hubId === "hub_alp" ? "Alappuzha" : "Kochi"}</td>
              <td>{CATEGORY_LABEL[l.category]}</td>
              <td className="tabular">{l.privatePrice ? inr(l.privatePrice) : "—"}</td>
              <td className="tabular">{l.sharedPricePerSeat ? inr(l.sharedPricePerSeat) : "—"}</td>
              <td>{l.rating}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
