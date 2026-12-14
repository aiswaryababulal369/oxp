"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { ArrowLeft, CalendarClock, CheckCircle2, CloudRain, LifeBuoy, MapPin, Phone, RefreshCw, Star, WifiOff, XCircle, Ship } from "lucide-react";
import { api } from "@/lib/api";
import type { Booking } from "@/lib/api/types";
import { fmtDate, fmtDateTime, fmtTime, inr, istDate } from "@/lib/format";
import { Badge, Button, ButtonLink, Callout, Card, CardHeader, Modal, Proposed, Spinner, StateBadge, Textarea, cx, useToast } from "@/components/ui";

export function TripDetail() {
  const ref = useSearchParams().get("ref") ?? "";
  const isNew = useSearchParams().get("new") === "1";
  const q = useQuery({ queryKey: ["booking", ref], queryFn: () => api.booking.get(ref), enabled: !!ref });
  const [dialog, setDialog] = useState<null | "cancel" | "reschedule" | "review">(null);
  const toast = useToast();
  if (q.isLoading) return <Spinner label="Loading your trip" />;
  const b = q.data;
  if (!b) return <Callout tone="err">We could not find that trip.</Callout>;
  const ticketLive = b.ticket?.status === "ACTIVE" && ["CONFIRMED", "BOARDED"].includes(b.state);

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/trips/" className="mb-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-plum">
        <ArrowLeft className="size-4" /> My trips
      </Link>
      {isNew && (
        <Callout tone="ok" title="You're booked!" className="mb-5">
          Your ticket is below and on WhatsApp. {b.vendor.tradeName} has been told you&apos;re coming.
        </Callout>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <StateBadge state={b.state} />
        <span className="text-sm text-muted">Ref {b.ref}</span>
      </div>
      <h1 className="mt-1 text-3xl font-extrabold">{b.listing.title}</h1>
      <p className="text-muted">{fmtDateTime(b.slot.startsAt)} to {fmtTime(b.slot.endsAt)} · {b.vendor.tradeName}</p>

      {b.state === "VENDOR_CANCELLED" && <VendorCancelPanel b={b} />}

      <div className="mt-6 grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card className={cx("overflow-hidden", !ticketLive && "opacity-80")}>
          <div className="bg-plum px-5 py-4 text-white">
            <div className="text-sm text-white/75">Boarding pass</div>
            <div className="font-display text-xl font-extrabold">{fmtDate(b.slot.startsAt, { weekday: "long", day: "numeric", month: "long" })}</div>
            <div className="text-marigold">Board by {fmtTime(new Date(new Date(b.slot.startsAt).getTime() - 15 * 60000).toISOString())}</div>
          </div>
          <div className="relative flex flex-col items-center gap-3 p-5">
            <div className={cx("rounded-2xl border-4 bg-white p-3", ticketLive ? "border-marigold" : "border-line")}>
              <QRCodeSVG value={b.ticket?.token ?? b.ref} size={196} fgColor={ticketLive ? "#24003D" : "#B8ADC4"} level="M" />
            </div>
            {!ticketLive && <Badge tone="neutral" className="absolute top-24">{b.state === "BOARDED" ? "Used" : "Not valid"}</Badge>}
            <div className="text-center">
              <div className="font-display text-lg font-bold tracking-wide">{b.ref}</div>
              <div className="text-sm text-muted">Ticket v{b.ticket?.version ?? 1} · {b.guests.adults} adults{b.guests.minors ? ` · ${b.guests.minors} children` : ""} · {b.mode === "PRIVATE" ? "Private boat" : "Shared"}</div>
            </div>
            <div className="flex w-full items-center gap-2 rounded-xl bg-teal-tint px-3 py-2 text-[13px] text-teal">
              <WifiOff className="size-4" /> Saved on this phone. Works without signal at the jetty.
            </div>
          </div>
          <div className="border-t border-dashed border-line p-5 text-[15px]">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-5 text-plum" />
              <div>
                <div className="font-semibold">{b.slot.boardingPoint.label}</div>
                <div className="text-sm text-muted">{b.slot.boardingPoint.directions}</div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <Ship className="size-5 text-plum" />
              <span>Boat <b>{b.slot.assetName}</b></span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <Phone className="size-5 text-plum" />
              <span>Host {b.vendor.hostPhone}</span>
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Payment" sub={b.money.plan === "ADVANCE" ? "Advance paid online, balance at the jetty" : "Paid in full"} />
            <dl className="space-y-2 px-5 py-4 text-[15px]">
              <Row k="Booking value" v={inr(b.money.value)} />
              <Row k="Paid online" v={inr(b.money.paidOnline)} />
              {b.money.balanceDue > 0 && <Row k="Balance at jetty (cash or UPI)" v={inr(b.money.balanceDue)} strong />}
              {b.money.refunded > 0 && <Row k={b.state === "REFUNDED" ? "Refunded to your account" : "Refund on its way (5–7 days)"} v={inr(b.money.refunded)} strong />}
            </dl>
          </Card>

          {b.actions.filter((a) => a !== "HELP").length > 0 && (
            <Card className="p-5">
              <h3 className="font-bold">Manage this booking</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {b.actions.includes("RESCHEDULE") && <Button variant="secondary" onClick={() => setDialog("reschedule")}><RefreshCw className="size-4" />Change date or time</Button>}
                {b.actions.includes("CANCEL") && <Button variant="outline" onClick={() => setDialog("cancel")}><XCircle className="size-4" />Cancel booking</Button>}
                {b.actions.includes("PAY_BALANCE") && <Button variant="ghost" onClick={() => toast("In the live app this opens Razorpay for the balance (UC-T12)", "info")}>Pay balance online</Button>}
                {b.actions.includes("REVIEW") && <Button onClick={() => setDialog("review")}><Star className="size-4" />Rate your trip</Button>}
              </div>
              {b.actions.includes("RESCHEDULE") && <p className="mt-3 text-sm text-muted">One free change up to 24 hours before start. <Proposed id="A-5" /></p>}
            </Card>
          )}
          {b.review && (
            <Callout tone="ok" title={`You rated this ${b.review.rating} of 5`}>“{b.review.text}”</Callout>
          )}

          <Card>
            <CardHeader title="Timeline" />
            <ol className="relative space-y-4 px-5 py-4 before:absolute before:bottom-6 before:left-[29px] before:top-6 before:w-0.5 before:bg-line">
              {b.timeline.map((t, i) => (
                <li key={i} className="relative flex gap-3">
                  <span className={cx("z-10 mt-1 size-3.5 shrink-0 rounded-full border-2 border-surface", i === b.timeline.length - 1 ? "bg-marigold" : "bg-plum")} />
                  <div>
                    <div className="text-[15px]">{t.label}</div>
                    <div className="text-[13px] text-muted">{fmtDateTime(t.at)}</div>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card className="flex flex-wrap items-center gap-3 p-5">
            <LifeBuoy className="size-6 text-plum" />
            <div className="flex-1">
              <div className="font-semibold">Something not right?</div>
              <div className="text-sm text-muted">Raise a ticket or dispute within 48 hours of the trip.</div>
            </div>
            <ButtonLink href={`/help/?ref=${b.ref}`} variant="secondary">Get help</ButtonLink>
          </Card>
        </div>
      </div>

      <CancelDialog b={b} open={dialog === "cancel"} onClose={() => setDialog(null)} />
      <RescheduleDialog b={b} open={dialog === "reschedule"} onClose={() => setDialog(null)} />
      <ReviewDialog b={b} open={dialog === "review"} onClose={() => setDialog(null)} />
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={cx("flex justify-between gap-3", strong && "font-bold")}>
      <dt className={strong ? "" : "text-muted"}>{k}</dt>
      <dd className="tabular">{v}</dd>
    </div>
  );
}

function VendorCancelPanel({ b }: { b: Booking }) {
  const qc = useQueryClient();
  const toast = useToast();
  const m = useMutation({
    mutationFn: (d: "REFUND" | "SUBSTITUTE") => api.booking.vendorCancellationDecision(b.id, d),
    onSuccess: (nb, d) => {
      qc.invalidateQueries();
      toast(d === "REFUND" ? `Full refund of ${inr(nb.money.refunded)} started` : "Swapped. Your new ticket is ready");
    },
  });
  const v = b.vendorCancellation!;
  return (
    <Card className="mt-5 border-2 border-err p-5">
      <div className="flex gap-3">
        <CloudRain className="size-7 shrink-0 text-err" />
        <div>
          <h2 className="text-lg font-bold">Your trip was stopped for {v.reason === "WEATHER" ? "weather" : "safety"}</h2>
          <p className="text-[15px] text-muted">{v.note}</p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {v.substitute && (
          <button onClick={() => m.mutate("SUBSTITUTE")} disabled={m.isPending} className="rounded-2xl border-2 border-plum bg-plum-tint p-4 text-left">
            <Badge tone="marigold">Recommended</Badge>
            <div className="mt-2 font-semibold">Free swap: {v.substitute.listingTitle}</div>
            <div className="text-sm text-muted">{fmtDateTime(v.substitute.startsAt)} · {v.substitute.vendor} · nothing more to pay</div>
          </button>
        )}
        <button onClick={() => m.mutate("REFUND")} disabled={m.isPending} className="rounded-2xl border border-line p-4 text-left hover:border-plum">
          <div className="mt-7 font-semibold">100% refund of {inr(b.money.paidOnline)}</div>
          <div className="text-sm text-muted">Back to your original payment method in 5–7 days</div>
        </button>
      </div>
    </Card>
  );
}

function CancelDialog({ b, open, onClose }: { b: Booking; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState("PLANS_CHANGED");
  const quote = useQuery({ queryKey: ["cancel-quote", b.id], queryFn: () => api.booking.cancelQuote(b.id), enabled: open });
  const m = useMutation({
    mutationFn: () => api.booking.cancel(b.id, quote.data!.quoteId, reason),
    onSuccess: (r) => {
      qc.invalidateQueries();
      toast(`Cancelled. Refund of ${inr(r.refund.amount)} is on its way`);
      onClose();
    },
  });
  const band = quote.data?.band;
  return (
    <Modal open={open} onClose={onClose} title="Cancel this booking?" footer={<><Button variant="outline" onClick={onClose}>Keep booking</Button><Button variant="danger" loading={m.isPending} disabled={!quote.data} onClick={() => m.mutate()}>Cancel and refund {quote.data ? inr(quote.data.refund) : ""}</Button></>}>
      {quote.isLoading ? <Spinner label="Working out your refund" /> : quote.data && (
        <>
          <Callout tone={band === "GT_48" ? "ok" : "warn"} title={band === "GT_48" ? "More than 48 hours to go" : band === "H24_48" ? "24 to 48 hours to go" : "Less than 24 hours to go"}>
            {band === "GT_48" ? "Only the payment gateway fee is kept." : band === "H24_48" ? "25% of the booking value is kept." : "30% of the booking value is kept."} <Proposed id="A-4" />
          </Callout>
          <dl className="mt-4 space-y-2 text-[15px]">
            <Row k="You paid online" v={inr(quote.data.paidOnline)} />
            <Row k="Cancellation fee" v={`− ${inr(quote.data.fee)}`} />
            <Row k="Refund" v={inr(quote.data.refund)} strong />
          </dl>
          <label className="mt-4 block text-sm font-semibold" htmlFor="reason">Reason</label>
          <select id="reason" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-border px-3">
            <option value="PLANS_CHANGED">My plans changed</option>
            <option value="WEATHER_WORRY">Worried about the weather</option>
            <option value="BOOKED_ELSEWHERE">Booked something else</option>
            <option value="OTHER">Other</option>
          </select>
          {b.actions.includes("RESCHEDULE") && <p className="mt-3 text-sm text-muted">Tip: you can change the date for free instead.</p>}
        </>
      )}
    </Modal>
  );
}

function RescheduleDialog({ b, open, onClose }: { b: Booking; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [date, setDate] = useState(istDate(4));
  const [slotId, setSlotId] = useState<string | null>(null);
  const slots = useQuery({ queryKey: ["slots", b.listing.id, date], queryFn: () => api.catalogue.slots(b.listing.id, date), enabled: open });
  const quote = useQuery({ queryKey: ["rq", b.id, slotId], queryFn: () => api.booking.rescheduleQuote(b.id, slotId!), enabled: !!slotId });
  const m = useMutation({
    mutationFn: () => api.booking.reschedule(b.id, quote.data!.quoteId),
    onSuccess: (nb) => {
      qc.invalidateQueries();
      toast(`Moved to ${fmtDateTime(nb.slot.startsAt)}. New ticket issued`);
      onClose();
    },
  });
  const guests = b.guests.adults + b.guests.minors;
  return (
    <Modal open={open} onClose={onClose} title="Change date or time" footer={<><Button variant="outline" onClick={onClose}>Back</Button><Button disabled={!quote.data} loading={m.isPending} onClick={() => m.mutate()}>Confirm change</Button></>}>
      <p className="text-sm text-muted">Same experience and {b.mode === "PRIVATE" ? "private boat" : "shared seats"}. Your old QR stops working once you change.</p>
      <div className="scroll-x mt-3 flex gap-2 pb-1">
        {Array.from({ length: 12 }, (_, i) => istDate(i + 2)).map((d) => (
          <button key={d} onClick={() => { setDate(d); setSlotId(null); }} aria-pressed={d === date} className={cx("flex min-h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-sm", d === date ? "border-plum bg-plum text-white" : "border-line")}>
            <span className="text-[11px]">{fmtDate(d, { weekday: "short" })}</span>
            <b>{fmtDate(d, { day: "numeric" })}</b>
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {slots.data?.slots.map((s) => {
          const ok = b.mode === "PRIVATE" ? s.private.available : s.shared.seatsLeft >= guests && s.shared.available;
          const same = s.slotId === b.slot.id;
          return (
            <button key={s.slotId} disabled={!ok || same} onClick={() => setSlotId(s.slotId)} aria-pressed={slotId === s.slotId} className={cx("min-h-14 rounded-xl border px-3 text-left disabled:opacity-40", slotId === s.slotId ? "border-2 border-plum bg-plum-tint" : "border-line")}>
              <b>{fmtTime(s.startsAt)}</b>
              <div className="text-[12px] text-muted">{same ? "Your current slot" : ok ? "Available" : "Full"}</div>
            </button>
          );
        })}
      </div>
      {quote.data && (
        <Callout tone="info" className="mt-4">
          {quote.data.effect === "NO_CHANGE" ? "Same price. Nothing more to pay." : quote.data.effect === "PAY_DIFFERENCE" ? `This slot costs ${inr(quote.data.difference)} more. You pay the difference online.` : `This slot costs ${inr(-quote.data.difference)} less. Your balance goes down.`}
        </Callout>
      )}
    </Modal>
  );
}

function ReviewDialog({ b, open, onClose }: { b: Booking; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const m = useMutation({
    mutationFn: () => api.booking.review(b.id, rating, text),
    onSuccess: () => {
      qc.invalidateQueries();
      toast("Thanks! Your review helps other travellers");
      onClose();
    },
  });
  return (
    <Modal open={open} onClose={onClose} title={`How was ${b.listing.title}?`} footer={<Button loading={m.isPending} disabled={text.length < 10} onClick={() => m.mutate()}>Post review</Button>}>
      <div className="flex justify-center gap-2" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={rating === n} onClick={() => setRating(n)} className="p-1" aria-label={`${n} stars`}>
            <Star className={cx("size-9", n <= rating ? "fill-marigold text-marigold" : "text-line")} />
          </button>
        ))}
      </div>
      <Textarea className="mt-4" placeholder="What did you enjoy? Anything the operator could do better?" value={text} onChange={(e) => setText(e.target.value)} aria-label="Review" />
      <p className="mt-2 flex items-center gap-1 text-[13px] text-muted"><CheckCircle2 className="size-3.5" /> Verified trip · shown with your first name only if you allow it</p>
      <p className="mt-1 flex items-center gap-1 text-[13px] text-muted"><CalendarClock className="size-3.5" /> Trip on {fmtDate(b.slot.startsAt)}</p>
    </Modal>
  );
}
