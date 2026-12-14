"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, ShieldCheck, Users } from "lucide-react";
import { api } from "@/lib/api";
import { CATEGORY_LABEL, fmtDate, istDate } from "@/lib/format";
import { Badge, Button, Card, PageHeader, Spinner, useToast } from "@/components/ui";
import { ListingArt } from "@/components/listing-art";

export default function AssetsPage() {
  const toast = useToast();
  const [now] = useState(() => Date.now());
  const q = useQuery({ queryKey: ["vendor-assets"], queryFn: () => api.vendor.assets() });
  if (q.isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Boats and assets" sub="Each boat needs a valid registration and insurance to take bookings." actions={<Button variant="teal" onClick={() => toast("Add-asset form posts to /vendor/assets and goes to verification", "info")}><Plus className="size-4" />Add boat</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {q.data?.map((a, i) => {
          const soon = a.insuranceExpiry < istDate(30);
          return (
            <Card key={a.id} className="overflow-hidden">
              <ListingArt category={a.type} seed={i + 2} className="aspect-[16/8] w-full" />
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{a.name}</h3>
                  <Badge tone={a.status === "ACTIVE" ? "ok" : a.status === "PENDING_REVIEW" ? "warn" : "err"}>{a.status === "PENDING_REVIEW" ? "In review" : a.status.toLowerCase()}</Badge>
                </div>
                <p className="text-sm text-muted">{CATEGORY_LABEL[a.type]} · {a.registrationNo}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-sm">
                  <span className="flex items-center gap-1"><Users className="size-4 text-teal" />{a.seats} seats</span>
                  <span className={`flex items-center gap-1 ${soon ? "font-semibold text-warn" : ""}`}><ShieldCheck className="size-4" />Insurance to {fmtDate(a.insuranceExpiry, { day: "numeric", month: "short", year: "numeric" })}</span>
                </div>
                {soon && <p className="mt-2 rounded-lg bg-warn-tint px-3 py-2 text-[13px] text-warn">Renew within {Math.round((new Date(a.insuranceExpiry).getTime() - now) / 86400000)} days or slots on this boat pause automatically.</p>}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
