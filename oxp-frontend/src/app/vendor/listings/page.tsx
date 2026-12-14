"use client";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Star } from "lucide-react";
import { api } from "@/lib/api";
import type { VendorListing } from "@/lib/api/types";
import { inr } from "@/lib/format";
import { Badge, Button, Callout, Card, Field, Input, Modal, PageHeader, Spinner, useToast } from "@/components/ui";

export default function VendorListings() {
  const toast = useToast();
  const q = useQuery({ queryKey: ["vendor-listings"], queryFn: () => api.vendor.listings() });
  const [edit, setEdit] = useState<VendorListing | null>(null);
  const [priv, setPriv] = useState("");
  const [shared, setShared] = useState("");
  const m = useMutation({
    mutationFn: () => api.vendor.requestPriceChange(edit!.id, priv ? Number(priv) * 100 : undefined, shared ? Number(shared) * 100 : undefined),
    onSuccess: () => { toast("Price change sent to OXP for approval. Existing bookings keep their price"); setEdit(null); },
  });
  if (q.isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Listings" sub="What travellers see. New listings and price changes are approved by OXP before going live." actions={<Button variant="teal" onClick={() => toast("New listing wizard: details, photos, boat, slot rules, then submit for review", "info")}><Plus className="size-4" />New listing</Button>} />
      <div className="space-y-3">
        {q.data?.map((l) => (
          <Card key={l.id} className="flex flex-wrap items-center gap-4 p-4">
            <div className="min-w-48 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold">{l.title}</h3>
                <Badge tone={l.status === "PUBLISHED" ? "ok" : l.status === "PENDING_REVIEW" ? "warn" : "neutral"}>{l.status === "PENDING_REVIEW" ? "Waiting for OXP review" : l.status.toLowerCase()}</Badge>
              </div>
              <div className="mt-1 text-sm text-muted">Slots {l.slotTimes.join(", ")} · {l.assetIds.length} boat{l.assetIds.length > 1 ? "s" : ""}</div>
            </div>
            <div className="text-sm">
              {l.privatePrice && <div>Private <b>{inr(l.privatePrice)}</b></div>}
              {l.sharedPricePerSeat && <div>Shared <b>{inr(l.sharedPricePerSeat)}</b>/seat</div>}
            </div>
            <div className="w-28 text-sm">
              {l.rating > 0 && <div className="flex items-center gap-1"><Star className="size-4 fill-marigold text-marigold" />{l.rating}</div>}
              <div className="text-muted">{l.bookings30d} bookings / 30 d</div>
            </div>
            <Button size="sm" variant="outline" onClick={() => { setEdit(l); setPriv(l.privatePrice ? String(l.privatePrice / 100) : ""); setShared(l.sharedPricePerSeat ? String(l.sharedPricePerSeat / 100) : ""); }}><Pencil className="size-4" />Change price</Button>
          </Card>
        ))}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={`Change price · ${edit?.title ?? ""}`} footer={<Button variant="teal" loading={m.isPending} onClick={() => m.mutate()}>Send for approval</Button>}>
        <div className="grid gap-4 sm:grid-cols-2">
          {edit?.privatePrice && <Field label="Private boat (₹)">{(id) => <Input id={id} inputMode="numeric" value={priv} onChange={(e) => setPriv(e.target.value.replace(/\D/g, ""))} />}</Field>}
          {edit?.sharedPricePerSeat && <Field label="Shared, per seat (₹)">{(id) => <Input id={id} inputMode="numeric" value={shared} onChange={(e) => setShared(e.target.value.replace(/\D/g, ""))} />}</Field>}
        </div>
        <Callout tone="info" className="mt-4">Prices include all taxes. OXP approves within one working day. Bookings already made keep the old price.</Callout>
      </Modal>
    </div>
  );
}
