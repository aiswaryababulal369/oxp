"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, CreditCard, Landmark, Lock, Smartphone, Timer, Wallet } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { HoldResponse, PaymentPlan } from "@/lib/api/types";
import { useSession } from "@/lib/auth/use-session";
import { fmtDateTime, inr } from "@/lib/format";
import { Button, Callout, Card, Checkbox, Field, Input, Modal, Proposed, Spinner, cx, useToast } from "@/components/ui";
import { ListingArt } from "@/components/listing-art";

export function CheckoutScreen() {
  const params = useSearchParams();
  const holdId = params.get("hold") ?? "";
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const session = useSession();
  const booking = useQuery({ queryKey: ["booking", holdId], queryFn: () => api.booking.get(holdId), enabled: !!holdId });
  const [hold] = useState<HoldResponse | null>(() => {
    try {
      const raw = typeof window !== "undefined" ? sessionStorage.getItem(`oxp.hold.${holdId}`) : null;
      return raw ? (JSON.parse(raw) as HoldResponse) : null;
    } catch {
      return null;
    }
  });
  const [plan, setPlan] = useState<PaymentPlan>("ADVANCE");
  const [nameInput, setName] = useState<string | null>(null);
  const [emailInput, setEmail] = useState<string | null>(null);
  const name = nameInput ?? session?.user.name ?? "";
  const email = emailInput ?? session?.user.email ?? "";
  const [adult, setAdult] = useState(true);
  const [waiver, setWaiver] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [method, setMethod] = useState<"UPI" | "CARD" | "NB">("UPI");
  const [left, setLeft] = useState(600);

  useEffect(() => {
    const exp = booking.data?.holdExpiresAt ?? hold?.holdExpiresAt;
    if (!exp) return;
    const tick = () => setLeft(Math.max(0, Math.round((new Date(exp).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [booking.data?.holdExpiresAt, hold?.holdExpiresAt]);

  const checkout = useMutation({
    mutationFn: () =>
      api.booking.checkout(holdId, {
        lead: { name, email, phone: session?.user.phone ?? "" },
        leadIsAdult: adult,
        consents: { booking: { noticeVersion: "pn-2027-01" }, marketing },
        plan,
        waiverAccepted: waiver,
      }),
    onSuccess: () => setPayOpen(true),
    onError: (e) => toast(e instanceof ApiError ? e.message : "Checkout failed", "err"),
  });
  const pay = useMutation({
    mutationFn: async () => {
      const order = checkout.data!.payment;
      // Razorpay Standard Checkout would open here; the mock simulates a successful payment.
      return api.booking.verifyPayment({ orderId: order.orderId, paymentId: `pay_${Date.now()}`, signature: "mock" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-bookings"] });
      router.replace(`/trips/view/?ref=${booking.data!.ref}&new=1`);
    },
  });

  if (!holdId) return <Callout tone="err">No hold found. Pick a slot from an experience first.</Callout>;
  if (booking.isLoading) return <Spinner label="Loading your hold" />;
  const b = booking.data;
  if (!b) return <Callout tone="err">This hold could not be found.</Callout>;
  if (b.state === "CONFIRMED") {
    router.replace(`/trips/view/?ref=${b.ref}`);
    return null;
  }
  const value = b.money.value;
  const plans = hold?.plans ?? [
    { plan: "ADVANCE" as const, dueNow: Math.ceil((value * 0.3) / 1000) * 1000, balanceAtVenue: value - Math.ceil((value * 0.3) / 1000) * 1000 },
    { plan: "FULL" as const, dueNow: value, balanceAtVenue: 0 },
  ];
  const chosen = plans.find((p) => p.plan === plan)!;
  const expired = left === 0;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  const ready = name.trim().length > 1 && adult && waiver && !expired;

  return (
    <div className="mx-auto max-w-5xl">
      <Link href={`/x/${b.listing.slug}/`} className="mb-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-plum">
        <ArrowLeft className="size-4" /> Change slot
      </Link>
      <div className={cx("mb-5 flex items-center gap-3 rounded-2xl px-4 py-3", left < 120 ? "bg-err-tint text-err" : "bg-marigold-tint text-warn")} role="timer" aria-live="off">
        <Timer className="size-5" />
        <span className="font-semibold">{expired ? "Your hold has expired. Go back and pick the slot again." : `Seats held for ${mm}:${ss}`}</span>
        <span className="ml-auto text-sm">Ref {b.ref}</span>
      </div>
      <h1 className="text-3xl font-extrabold">Confirm and pay</h1>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-lg font-bold">Lead guest</h2>
            <p className="text-sm text-muted">The ticket goes to this person on WhatsApp.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Full name">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}</Field>
              <Field label="Email (for receipt)" hint="Optional">{(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />}</Field>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-xl bg-ok-tint px-4 py-3 text-[15px]">
              <BadgeCheck className="size-5 text-ok" />
              <span><b>{session?.user.phone?.replace(/(\+91)(\d{5})(\d{5})/, "$1 $2 $3")}</b> verified by OTP</span>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-lg font-bold">How would you like to pay? <Proposed id="A-1" /></h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {plans.map((p) => (
                <button key={p.plan} onClick={() => setPlan(p.plan)} aria-pressed={plan === p.plan} className={cx("rounded-2xl border p-4 text-left", plan === p.plan ? "border-2 border-plum bg-plum-tint" : "border-line hover:border-plum")}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{p.plan === "ADVANCE" ? "Pay advance now" : "Pay in full now"}</span>
                    <span className={cx("size-5 rounded-full border-2", plan === p.plan ? "border-[6px] border-plum" : "border-border")} />
                  </div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-plum">{inr(p.dueNow)}</div>
                  <div className="text-sm text-muted">{p.balanceAtVenue ? `${inr(p.balanceAtVenue)} at the jetty (cash or UPI)` : "Nothing to pay at the jetty"}</div>
                </button>
              ))}
            </div>
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="text-lg font-bold">Before you pay</h2>
            <Checkbox checked={adult} onChange={setAdult}>I am 18 or older and will travel with this group.</Checkbox>
            <Checkbox checked={waiver} onChange={setWaiver}>I accept the safety terms: everyone wears a life jacket, and the operator can stop the trip for weather or safety.</Checkbox>
            <Checkbox checked={marketing} onChange={setMarketing}>Send me offers and new experiences (optional).</Checkbox>
            <p className="text-[13px] text-muted">We use your details only to run this booking, under privacy notice pn-2027-01. Manage this any time in the Privacy centre.</p>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card className="overflow-hidden">
            <ListingArt category={b.listing.category} seed={4} className="aspect-[16/7] w-full" />
            <div className="p-5">
              <h3 className="font-bold">{b.listing.title}</h3>
              <p className="text-sm text-muted">{fmtDateTime(b.slot.startsAt)} · {b.mode === "PRIVATE" ? "Private boat" : "Shared"}</p>
              <p className="text-sm text-muted">{b.guests.adults} adults{b.guests.minors ? `, ${b.guests.minors} children` : ""} · {b.slot.boardingPoint.label}</p>
              <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-[15px]">
                <div className="flex justify-between"><dt className="text-muted">Booking value</dt><dd className="tabular">{inr(value)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">At the jetty</dt><dd className="tabular">{inr(chosen.balanceAtVenue)}</dd></div>
                <div className="flex justify-between border-t border-line pt-2 text-lg font-bold"><dt>Pay now</dt><dd className="tabular text-plum">{inr(chosen.dueNow)}</dd></div>
              </dl>
              <Button size="lg" className="mt-4 w-full" disabled={!ready} loading={checkout.isPending} onClick={() => checkout.mutate()}>
                <Lock className="size-4" /> Pay {inr(chosen.dueNow)}
              </Button>
              <p className="mt-2 text-center text-[12px] text-muted">Secured by Razorpay · UPI, cards, netbanking</p>
            </div>
          </Card>
        </aside>
      </div>

      <Modal open={payOpen} onClose={() => !pay.isPending && setPayOpen(false)} title="Razorpay (demo)">
        <div className="rounded-2xl bg-plum-deep p-4 text-white">
          <div className="text-sm text-white/70">OXP · {b.ref}</div>
          <div className="font-display text-3xl font-extrabold">{inr(chosen.dueNow)}</div>
        </div>
        <div className="mt-4 space-y-2">
          {([["UPI", "UPI · GPay, PhonePe, Paytm", Smartphone], ["CARD", "Card", CreditCard], ["NB", "Netbanking", Landmark]] as const).map(([k, label, Icon]) => (
            <button key={k} onClick={() => setMethod(k)} aria-pressed={method === k} className={cx("flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 text-left font-semibold", method === k ? "border-2 border-plum bg-plum-tint" : "border-line")}>
              <Icon className="size-5 text-plum" /> {label}
            </button>
          ))}
        </div>
        {method === "UPI" && <Input className="mt-3" defaultValue="anand@okhdfcbank" aria-label="UPI ID" />}
        <Button size="lg" className="mt-4 w-full" loading={pay.isPending} onClick={() => pay.mutate()}>
          <Wallet className="size-4" /> {pay.isPending ? "Waiting for your bank…" : `Pay ${inr(chosen.dueNow)}`}
        </Button>
        <p className="mt-2 text-center text-[12px] text-muted">Demo only. No money moves. The real site opens Razorpay Standard Checkout here.</p>
      </Modal>
    </div>
  );
}
