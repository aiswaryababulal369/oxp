"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, MapPin, Ticket, Users } from "lucide-react";
import { api } from "@/lib/api";
import type { Booking } from "@/lib/api/types";
import { fmtDateTime, inr, relativeTime } from "@/lib/format";
import { ButtonLink, Card, EmptyState, PageHeader, Skeleton, StateBadge, Tabs, cx } from "@/components/ui";
import { ListingArt } from "@/components/listing-art";

const GROUP = (b: Booking): "upcoming" | "past" | "cancelled" =>
  ["CANCELLED", "REFUND_PENDING", "REFUNDED", "EXPIRED"].includes(b.state) ? "cancelled" : ["COMPLETED", "SETTLED", "NO_SHOW"].includes(b.state) || new Date(b.slot.endsAt) < new Date() ? "past" : "upcoming";

export default function TripsPage() {
  const [tab, setTab] = useState<"upcoming" | "past" | "cancelled">("upcoming");
  const q = useQuery({ queryKey: ["my-bookings"], queryFn: () => api.booking.mine() });
  const all = q.data?.data ?? [];
  const list = all.filter((b) => GROUP(b) === tab);
  if (tab === "past") list.reverse();
  return (
    <div>
      <PageHeader title="My trips" sub="Tickets work offline once opened. Show the QR at the jetty." actions={<ButtonLink href="/explore/" variant="secondary">Book another</ButtonLink>} />
      <Tabs value={tab} onChange={setTab} tabs={(["upcoming", "past", "cancelled"] as const).map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1), count: all.filter((b) => GROUP(b) === t).length }))} />
      <div className="grid gap-4">
        {q.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}
        {!q.isLoading && list.length === 0 && <EmptyState icon={<Ticket className="size-8" />} title={`No ${tab} trips`} body="When you book, your tickets show up here." action={<ButtonLink href="/explore/">Explore experiences</ButtonLink>} />}
        {list.map((b, i) => (
          <Link key={b.id} href={`/trips/view/?ref=${b.ref}`}>
            <Card as="article" className={cx("flex flex-col overflow-hidden transition hover:shadow-md sm:flex-row", b.state === "VENDOR_CANCELLED" && "border-2 border-err")}>
              <ListingArt category={b.listing.category} seed={i + 3} className="aspect-[16/7] w-full sm:aspect-auto sm:w-56" />
              <div className="flex flex-1 flex-col gap-1 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StateBadge state={b.state} />
                  {tab === "upcoming" && <span className="text-[13px] text-muted">{relativeTime(b.slot.startsAt)}</span>}
                  <span className="ml-auto text-[13px] text-muted">{b.ref}</span>
                </div>
                <h3 className="text-lg font-bold">{b.listing.title}</h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                  <span className="flex items-center gap-1"><CalendarDays className="size-4" />{fmtDateTime(b.slot.startsAt)}</span>
                  <span className="flex items-center gap-1"><Users className="size-4" />{b.guests.adults + b.guests.minors} guests · {b.mode === "PRIVATE" ? "Private" : "Shared"}</span>
                  <span className="flex items-center gap-1"><MapPin className="size-4" />{b.slot.boardingPoint.label}</span>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 text-sm">
                  <span>
                    {b.state === "VENDOR_CANCELLED" ? <b className="text-err">Choose refund or free swap</b> : b.actions.includes("REVIEW") ? <b className="text-plum">Rate your trip</b> : b.money.balanceDue > 0 && b.state === "CONFIRMED" ? <>Balance at jetty <b>{inr(b.money.balanceDue)}</b></> : b.money.refunded ? <>Refund {inr(b.money.refunded)}</> : <>Paid {inr(b.money.paidOnline)}</>}
                  </span>
                  <span className="font-semibold text-plum">{tab === "upcoming" ? "View ticket →" : "Details →"}</span>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
