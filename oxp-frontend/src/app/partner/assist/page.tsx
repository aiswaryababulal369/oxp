"use client";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Send } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { SaleMode } from "@/lib/api/types";
import { fmtDate, fmtTime, inr, istDate } from "@/lib/format";
import { Button, Callout, Card, Field, Input, PageHeader, Segmented, Select, cx, useToast } from "@/components/ui";

export default function AssistPage() {
  const toast = useToast();
  const listings = useQuery({ queryKey: ["listings", "assist"], queryFn: () => api.catalogue.listings({ hubId: "hub_alp" }) });
  const [listingChoice, setListingId] = useState("");
  const [date, setDate] = useState(istDate(1));
  const [slotId, setSlotId] = useState("");
  const [modeChoice, setMode] = useState<SaleMode>("SHARED");
  const [adults, setAdults] = useState(2);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91 ");
  const listingId = listingChoice || listings.data?.data[0]?.id || "";
  const l = listings.data?.data.find((x) => x.id === listingId);
  const mode: SaleMode = l && !l.sharedPricePerSeat ? "PRIVATE" : modeChoice;
  const slots = useQuery({ queryKey: ["slots", listingId, date], queryFn: () => api.catalogue.slots(listingId, date), enabled: !!listingId });
  const m = useMutation({
    mutationFn: () => api.partner.assistedBooking({ slotId, mode, adults, minors: 0, guestName: name, guestPhone: phone }),
    onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", "err"),
  });
  const value = l ? (mode === "PRIVATE" ? l.privatePrice ?? 0 : (l.sharedPricePerSeat ?? 0) * adults) : 0;
  if (m.isSuccess)
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <CheckCircle2 className="mx-auto size-14 text-ok" />
        <h1 className="mt-3 text-2xl font-extrabold">Payment link sent to {m.data.paymentLinkSentTo}</h1>
        <p className="mt-2 text-muted">Booking {m.data.ref} is held for 10 minutes. Once your guest pays, it shows in your referrals.</p>
        <Button className="mt-6" onClick={() => m.reset()}>Book for another guest</Button>
      </div>
    );
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Book for a guest" sub="For guests at your desk. We hold the slot and send the payment link to the guest's phone; you never handle money." />
      <Card className="space-y-5 p-6">
        <Field label="Experience">{(id) => <Select id={id} value={listingId} onChange={(e) => { setListingId(e.target.value); setSlotId(""); }}>{listings.data?.data.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</Select>}</Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date">{(id) => <Select id={id} value={date} onChange={(e) => { setDate(e.target.value); setSlotId(""); }}>{Array.from({ length: 10 }, (_, i) => istDate(i + 1)).map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}</Select>}</Field>
          <Field label="Guests">{(id) => <Input id={id} type="number" min={1} max={l?.maxGuests ?? 10} value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value)))} />}</Field>
          {l?.privatePrice && l.sharedPricePerSeat ? <div><div className="mb-1.5 text-[15px] font-semibold">Type</div><Segmented value={mode} onChange={setMode} options={[{ value: "SHARED", label: "Shared" }, { value: "PRIVATE", label: "Private" }]} /></div> : null}
        </div>
        <div>
          <div className="text-[15px] font-semibold">Time</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {slots.data?.slots.map((s) => {
              const ok = mode === "PRIVATE" ? s.private.available : s.shared.available && s.shared.seatsLeft >= adults;
              return <button key={s.slotId} disabled={!ok} onClick={() => setSlotId(s.slotId)} aria-pressed={slotId === s.slotId} className={cx("min-h-11 rounded-xl border px-4 text-sm font-semibold disabled:opacity-40", slotId === s.slotId ? "border-plum bg-plum text-white" : "border-line")}>{fmtTime(s.startsAt)}</button>;
            })}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Guest name">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Guest mobile" hint="Payment link goes here by WhatsApp and SMS">{(id) => <Input id={id} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />}</Field>
        </div>
        <Callout tone="info">Booking value {inr(value)}. Your 5% fee ({inr(Math.round(value * 0.05))}) is earned when the guest boards.</Callout>
        <Button size="lg" loading={m.isPending} disabled={!slotId || name.length < 2 || phone.replace(/\D/g, "").length < 12} onClick={() => m.mutate()}><Send className="size-4" />Hold slot and send payment link</Button>
      </Card>
    </div>
  );
}
