"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Clock, MapPin, Minus, Plus, ShieldCheck, Star, Users, X, BadgeCheck, Info } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { SaleMode, Slot } from "@/lib/api/types";
import { CATEGORY_LABEL, fmtDate, fmtDuration, fmtTime, inr, istDate } from "@/lib/format";
import { Badge, Button, Callout, Card, Proposed, Segmented, Skeleton, Spinner, cx, useToast } from "@/components/ui";
import { ListingArt } from "@/components/listing-art";

export function ListingDetailScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const toast = useToast();
  const listing = useQuery({ queryKey: ["listing", slug], queryFn: () => api.catalogue.listing(slug) });
  const l = listing.data;
  const [date, setDate] = useState(istDate(1));
  const [slotId, setSlotId] = useState<string | null>(null);
  const [modeChoice, setMode] = useState<SaleMode>("SHARED");
  const [adults, setAdults] = useState(2);
  const [minors, setMinors] = useState(0);
  const slots = useQuery({ queryKey: ["slots", l?.id, date], queryFn: () => api.catalogue.slots(l!.id, date), enabled: !!l });
  const slot = slots.data?.slots.find((s) => s.slotId === slotId);

  const mode: SaleMode = l && !l.sharedPricePerSeat ? "PRIVATE" : modeChoice;

  const guests = adults + minors;
  const total = useMemo(() => {
    if (!l) return 0;
    return mode === "PRIVATE" ? l.privatePrice ?? 0 : (l.sharedPricePerSeat ?? 0) * guests;
  }, [l, mode, guests]);
  // BR-02 cheaper mode hint
  const hint = useMemo(() => {
    if (!l?.privatePrice || !l.sharedPricePerSeat || !slot) return null;
    const shared = l.sharedPricePerSeat * guests;
    if (mode === "SHARED" && slot.private.available && l.privatePrice < shared) return `A private boat costs ${inr(l.privatePrice)} for your group, ${inr(shared - l.privatePrice)} less than shared seats.`;
    if (mode === "PRIVATE" && slot.shared.available && shared < l.privatePrice) return `Shared seats cost ${inr(shared)} for ${guests}, ${inr(l.privatePrice - shared)} less than a private boat.`;
    return null;
  }, [l, slot, mode, guests]);

  const hold = useMutation({
    mutationFn: () => api.booking.createHold({ slotId: slotId!, mode, adults, minors }),
    onSuccess: (h) => {
      try {
        sessionStorage.setItem(`oxp.hold.${h.bookingId}`, JSON.stringify(h));
      } catch {}
      router.push(`/checkout/?hold=${h.bookingId}`);
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : "Could not hold the slot", "err"),
  });

  if (listing.isLoading) return <Spinner label="Loading experience" />;
  if (!l) return <Callout tone="err">This experience is not available.</Callout>;

  const days = Array.from({ length: 14 }, (_, i) => istDate(i + 1));
  const avail = (s: Slot) => (mode === "PRIVATE" ? s.private.available : s.shared.available && s.shared.seatsLeft >= guests);
  const canBook = slot && avail(slot) && guests > 0 && guests <= l.maxGuests;

  return (
    <div>
      <Link href="/explore/" className="mb-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-plum">
        <ArrowLeft className="size-4" /> All experiences
      </Link>
      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="min-w-0">
          <div className="grid gap-2 overflow-hidden rounded-3xl sm:grid-cols-[2fr_1fr]">
            <ListingArt category={l.category} seed={2} className="aspect-[16/10] h-full w-full" />
            <div className="hidden grid-rows-2 gap-2 sm:grid">
              <ListingArt category={l.category} seed={5} className="h-full w-full" />
              <ListingArt category={l.category} seed={8} className="h-full w-full" />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge tone="plum">{CATEGORY_LABEL[l.category]}</Badge>
            {l.badges.map((b) => (
              <Badge key={b} tone="marigold">{b}</Badge>
            ))}
          </div>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{l.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-muted">
            <span className="flex items-center gap-1 font-semibold text-ink"><Star className="size-4 fill-marigold text-marigold" /> {l.rating} · {l.reviewCount} reviews</span>
            <span className="flex items-center gap-1"><Clock className="size-4" /> {fmtDuration(l.durationMin)}</span>
            <span className="flex items-center gap-1"><Users className="size-4" /> Up to {l.maxGuests} guests</span>
            <span className="flex items-center gap-1"><MapPin className="size-4" /> {l.boardingPoint.label}</span>
          </div>
          <p className="mt-5 text-[17px] leading-relaxed">{l.description}</p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <h3 className="font-bold">Highlights</h3>
              <ul className="mt-2 space-y-1.5 text-[15px]">
                {l.highlights.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" />{h}</li>)}
              </ul>
            </Card>
            <Card className="p-5">
              <h3 className="font-bold">What&apos;s included</h3>
              <ul className="mt-2 space-y-1.5 text-[15px]">
                {l.included.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" />{h}</li>)}
                {l.notIncluded.map((h) => <li key={h} className="flex gap-2 text-muted"><X className="mt-0.5 size-4 shrink-0" />{h}</li>)}
              </ul>
            </Card>
          </div>

          <Card className="mt-4 p-5">
            <h3 className="flex items-center gap-2 font-bold"><ShieldCheck className="size-5 text-teal" /> Safety</h3>
            <ul className="mt-2 grid gap-1.5 text-[15px] sm:grid-cols-2">
              {l.safety.map((h) => <li key={h} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-teal" />{h}</li>)}
            </ul>
          </Card>

          <Card className="mt-4 overflow-hidden">
            <div className="grid sm:grid-cols-[1fr_220px]">
              <div className="p-5">
                <h3 className="font-bold">Where you board</h3>
                <p className="mt-1 font-semibold">{l.boardingPoint.label}</p>
                <p className="text-[15px] text-muted">{l.boardingPoint.directions}</p>
                <p className="mt-2 text-[13px] text-muted">GPS {l.boardingPoint.lat.toFixed(4)}, {l.boardingPoint.lng.toFixed(4)} · map opens in Google Maps on the live site</p>
              </div>
              <div className="relative min-h-36 bg-teal-tint">
                <svg viewBox="0 0 220 150" className="absolute inset-0 h-full w-full" aria-hidden>
                  <path d="M0 90 Q60 70 110 95 T220 80 V150 H0Z" fill="#0B5C6B" opacity=".25" />
                  <path d="M20 20 L200 130 M40 140 L180 10" stroke="#fff" strokeWidth="6" />
                  <circle cx="112" cy="72" r="10" fill="#3D0066" />
                  <circle cx="112" cy="72" r="4" fill="#F2A900" />
                </svg>
              </div>
            </div>
          </Card>

          <Card className="mt-4 p-5">
            <h3 className="font-bold">Cancellation and changes <Proposed id="A-4, A-5" /></h3>
            <ul className="mt-3 divide-y divide-line text-[15px]">
              {l.cancellationPolicy.bands.map((b) => (
                <li key={b.from} className="flex flex-wrap justify-between gap-2 py-2"><span>{b.label}</span><span className="font-semibold">{b.fee}</span></li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted">One free reschedule up to {l.cancellationPolicy.freeRescheduleHours} hours before start. If the operator or weather cancels, you get 100% back or a free swap.</p>
          </Card>

          <section className="mt-6">
            <h3 className="text-lg font-bold">What guests say</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {l.reviews.map((r) => (
                <Card key={r.author} className="p-4">
                  <div className="flex gap-0.5">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className={cx("size-4", i < r.rating ? "fill-marigold text-marigold" : "text-line")} />)}</div>
                  <p className="mt-2 text-[15px]">“{r.text}”</p>
                  <p className="mt-2 text-[13px] text-muted">{r.author} · {fmtDate(r.date)}</p>
                </Card>
              ))}
            </div>
          </section>

          <p className="mt-6 flex items-center gap-2 text-sm text-muted"><BadgeCheck className="size-4 text-teal" /> Operated by {l.vendor.tradeName}, OXP-verified, running trips since {l.vendor.since}</p>
        </div>

        {/* Booking panel */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5 shadow-sm">
            <div className="flex items-baseline justify-between">
              <div>
                {l.sharedPricePerSeat && <div><span className="font-display text-2xl font-extrabold text-plum">{inr(l.sharedPricePerSeat)}</span> <span className="text-sm text-muted">/ person shared</span></div>}
                {l.privatePrice && <div className="text-sm text-muted">Private boat {inr(l.privatePrice)}</div>}
              </div>
              <span className="text-[13px] text-muted">Taxes included</span>
            </div>

            <h4 className="mt-5 text-sm font-semibold">1. Pick a date</h4>
            <div className="scroll-x -mx-1 mt-2 flex gap-2 px-1 pb-1">
              {days.map((d) => (
                <button key={d} onClick={() => { setDate(d); setSlotId(null); }} aria-pressed={date === d} className={cx("flex min-h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-sm", date === d ? "border-plum bg-plum text-white" : "border-line hover:border-plum")}>
                  <span className="text-[11px] opacity-80">{fmtDate(d, { weekday: "short" })}</span>
                  <span className="font-display text-lg font-bold leading-none">{fmtDate(d, { day: "numeric" })}</span>
                  <span className="text-[11px] opacity-80">{fmtDate(d, { month: "short" })}</span>
                </button>
              ))}
            </div>

            {l.privatePrice && l.sharedPricePerSeat && (
              <>
                <h4 className="mt-5 text-sm font-semibold">2. Shared or private?</h4>
                <Segmented className="mt-2" value={mode} onChange={setMode} options={[{ value: "SHARED", label: "Shared seats" }, { value: "PRIVATE", label: "Private boat" }]} />
              </>
            )}

            <h4 className="mt-5 text-sm font-semibold">{l.privatePrice && l.sharedPricePerSeat ? "3" : "2"}. Guests</h4>
            <div className="mt-2 space-y-2">
              <Stepper label="Adults" sub="13+" value={adults} min={1} max={l.maxGuests - minors} onChange={setAdults} />
              <Stepper label="Children" sub="5–12" value={minors} min={0} max={l.maxGuests - adults} onChange={setMinors} />
            </div>

            <h4 className="mt-5 text-sm font-semibold">{l.privatePrice && l.sharedPricePerSeat ? "4" : "3"}. Choose a time</h4>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {slots.isLoading && [0, 1].map((i) => <Skeleton key={i} className="h-16" />)}
              {slots.data?.slots.map((s) => {
                const ok = avail(s);
                return (
                  <button key={s.slotId} disabled={!ok} onClick={() => setSlotId(s.slotId)} aria-pressed={slotId === s.slotId} className={cx("min-h-16 rounded-xl border px-3 py-2 text-left disabled:cursor-not-allowed disabled:bg-canvas disabled:opacity-60", slotId === s.slotId ? "border-2 border-plum bg-plum-tint" : "border-line hover:border-plum")}>
                    <div className="font-semibold">{fmtTime(s.startsAt)}</div>
                    <div className={cx("text-[12px]", ok ? (mode === "SHARED" && s.shared.seatsLeft <= 3 ? "font-semibold text-warn" : "text-ok") : "text-muted")}>
                      {s.status === "BLOCKED" ? "Not running" : s.status === "CLOSED" ? "Closed" : mode === "PRIVATE" ? (s.private.available ? "Boat available" : s.private.reason === "SHARED_IN_PROGRESS" ? "Shared trip running" : "Booked") : s.shared.available ? (s.shared.seatsLeft < guests ? `Only ${s.shared.seatsLeft} seat${s.shared.seatsLeft === 1 ? "" : "s"}` : `${s.shared.seatsLeft} seats left`) : s.shared.reason === "PRIVATE_BOOKED" ? "Private trip" : "Sold out"}
                    </div>
                  </button>
                );
              })}
            </div>

            {hint && <Callout tone="info" className="mt-4 text-sm">{hint}</Callout>}

            <div className="mt-5 rounded-xl bg-canvas p-4 text-[15px]">
              <div className="flex justify-between"><span className="text-muted">{mode === "PRIVATE" ? "Private boat" : `${inr(l.sharedPricePerSeat ?? 0)} × ${guests}`}</span><span className="font-semibold tabular">{inr(total)}</span></div>
              <div className="mt-1 flex justify-between text-sm text-muted"><span>Pay now from</span><span className="tabular">{inr(Math.ceil((total * 0.3) / 1000) * 1000)}</span></div>
            </div>
            <Button size="lg" className="mt-4 w-full" disabled={!canBook} loading={hold.isPending} onClick={() => hold.mutate()}>
              {slot ? `Hold ${fmtTime(slot.startsAt)} and continue` : "Pick a time to continue"}
            </Button>
            <p className="mt-2 flex items-start gap-1.5 text-[13px] text-muted"><Info className="mt-0.5 size-3.5 shrink-0" /> We hold your seats for 10 minutes while you pay. No charge until you confirm.</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Stepper({ label, sub, value, min, max, onChange }: { label: string; sub: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2">
      <div>
        <div className="font-semibold">{label}</div>
        <div className="text-[12px] text-muted">{sub}</div>
      </div>
      <div className="flex items-center gap-3">
        <button className="grid size-10 place-items-center rounded-full border border-line disabled:opacity-40" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Fewer ${label.toLowerCase()}`}>
          <Minus className="size-4" />
        </button>
        <span className="w-5 text-center font-semibold tabular" aria-live="polite">{value}</span>
        <button className="grid size-10 place-items-center rounded-full border border-line disabled:opacity-40" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`More ${label.toLowerCase()}`}>
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}
