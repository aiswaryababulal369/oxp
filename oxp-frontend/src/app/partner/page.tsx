"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FileWarning, QrCode, ScanLine, Ticket, TrendingUp, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import { RefBadge } from "./ref-badge";
import { useSession } from "@/lib/auth/use-session";
import { fmtDate, inr } from "@/lib/format";
import { Bars, ButtonLink, Card, CardHeader, Progress, Proposed, Spinner, Stat, Table } from "@/components/ui";

export default function PartnerDashboard() {
  const session = useSession();
  const q = useQuery({ queryKey: ["partner-dash"], queryFn: () => api.partner.dashboard() });
  const refs = useQuery({ queryKey: ["partner-refs"], queryFn: () => api.partner.referrals() });
  if (q.isLoading || !q.data) return <Spinner label="Loading dashboard" />;
  const d = q.data;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted">{d.affiliateName} · Alappuzha</p>
          <h1 className="text-2xl font-extrabold sm:text-3xl">Hello {session?.user.name.split(" ")[0]}, your guests booked {d.totals.bookings} trips this month</h1>
        </div>
        <ButtonLink href="/partner/assist/" variant="accent">Book for a guest <ArrowRight className="size-4" /></ButtonLink>
      </div>

      {d.nextPayout.invoiceNeeded && (
        <Link href="/partner/statements/" className="mt-5 flex items-center gap-3 rounded-2xl border-2 border-marigold bg-marigold-tint p-4">
          <FileWarning className="size-6 text-warn" />
          <div className="flex-1"><b>Upload your GST invoice by the 5th</b><div className="text-sm text-muted">Your {inr(d.nextPayout.amount)} payout is held until we receive it.</div></div>
          <ArrowRight className="size-5 text-warn" />
        </Link>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="QR scans (30 d)" value={d.totals.scans} icon={<ScanLine className="size-4" />} />
        <Stat label="Bookings (30 d)" value={d.totals.bookings} icon={<Ticket className="size-4" />} hint={`${(d.totals.conversion * 100).toFixed(1)}% of scans`} />
        <Stat label="Earned, to be paid" value={inr(d.totals.earned)} icon={<Wallet className="size-4" />} tone="plum" hint="Guests boarded and trips completed" />
        <Stat label="Pending" value={inr(d.totals.pending)} icon={<TrendingUp className="size-4" />} tone="marigold" hint="Upcoming trips, earned when they board" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Fees earned by month" sub={<>5% of booking value, paid by the 10th when above ₹500 <Proposed id="A-6" /></>} />
          <div className="px-5 py-5">
            <Bars data={d.byMonth.map((m) => ({ label: m.month, value: m.earned }))} format={(v) => inr(v)} color="bg-marigold" height={170} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Your standees" action={<Link href="/partner/standees/" className="text-sm font-semibold text-plum">Manage</Link>} />
          <ul className="space-y-4 px-5 py-4">
            {d.byStandee.map((s) => (
              <li key={s.label}>
                <div className="flex items-center justify-between text-[15px]"><span className="flex items-center gap-2 font-semibold"><QrCode className="size-4 text-plum" />{s.label}</span><span className="text-sm text-muted">{s.bookings} / {s.scans} scans</span></div>
                <Progress value={s.bookings} max={Math.max(...d.byStandee.map((x) => x.bookings))} color="bg-plum" className="mt-1.5" />
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3 text-sm text-muted">Tip: the reception desk converts best. Ask staff to mention it at check-in.</p>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Latest referrals" sub="Guest details are hidden to protect privacy" action={<Link href="/partner/referrals/" className="text-sm font-semibold text-plum">See all</Link>} />
        <Table head={["Booking", "Experience", "Trip date", "Value", "Your fee", "Status"]}>
          {refs.data?.data.slice(0, 6).map((r) => (
            <tr key={r.bookingRef + r.date}>
              <td className="font-semibold">{r.bookingRef}</td>
              <td className="text-sm">{r.listing}</td>
              <td className="text-sm">{fmtDate(r.date)}</td>
              <td className="tabular">{inr(r.value)}</td>
              <td className="font-semibold tabular">{inr(r.fee)}</td>
              <td><RefBadge s={r.status} /></td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
