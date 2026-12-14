"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Star, Clock, Users, MapPin, CalendarClock, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import type { CategoryCode } from "@/lib/api/types";
import { useSession } from "@/lib/auth/use-session";
import { CATEGORY_LABEL, fmtDateTime, fmtDuration, inr, relativeTime } from "@/lib/format";
import { Badge, Card, Input, Segmented, Skeleton, cx } from "@/components/ui";
import { ListingArt } from "@/components/listing-art";

export default function ExplorePage() {
  const session = useSession();
  const [hub, setHub] = useState<"all" | "hub_alp" | "hub_cok">("all");
  const [cat, setCat] = useState<CategoryCode | null>(null);
  const [text, setText] = useState("");
  const meta = useQuery({ queryKey: ["hubs"], queryFn: () => api.catalogue.hubs() });
  const listings = useQuery({
    queryKey: ["listings", hub, cat, text],
    queryFn: () => api.catalogue.listings({ hubId: hub === "all" ? undefined : hub, category: cat ?? undefined, text: text || undefined }),
  });
  const trips = useQuery({ queryKey: ["my-bookings"], queryFn: () => api.booking.mine() });
  const next = useMemo(() => trips.data?.data.find((b) => b.state === "CONFIRMED"), [trips.data]);
  const attention = trips.data?.data.find((b) => b.state === "VENDOR_CANCELLED");
  const first = session?.user.name.split(" ")[0];

  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl bg-plum px-6 py-8 text-white sm:px-10 sm:py-12">
        <ListingArt category="SHIKARA" seed={1} className="absolute inset-0 h-full w-full opacity-30 mix-blend-luminosity" />
        <div className="relative max-w-2xl">
          <p className="font-semibold text-marigold">Namaskaram{first ? `, ${first}` : ""}</p>
          <h1 className="mt-1 text-3xl font-extrabold leading-tight sm:text-[44px]">What would you like to do on the water?</h1>
          <p className="mt-2 text-white/85">Verified local operators. Instant confirmation. Pay 30% now and the rest at the jetty.</p>
          <div className="relative mt-6">
            <Search className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search shikara, kayak, Fort Kochi…" className="min-h-13 rounded-2xl border-0 pl-11 text-ink shadow-lg" aria-label="Search experiences" />
          </div>
        </div>
      </section>

      {attention && (
        <Link href={`/trips/view/?ref=${attention.ref}`} className="mt-5 flex items-center gap-4 rounded-2xl border-2 border-err bg-err-tint p-4">
          <CalendarClock className="size-6 shrink-0 text-err" />
          <div className="flex-1">
            <div className="font-semibold">Action needed: {attention.listing.title} was stopped for weather</div>
            <div className="text-sm text-muted">Choose a free swap to another boat or a 100% refund.</div>
          </div>
          <ArrowRight className="size-5 text-err" />
        </Link>
      )}
      {next && (
        <Link href={`/trips/view/?ref=${next.ref}`} className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 hover:border-plum">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-marigold font-display text-lg font-extrabold">{new Date(next.slot.startsAt).getDate()}</div>
          <div className="flex-1">
            <div className="text-sm text-muted">Your next trip · {relativeTime(next.slot.startsAt)}</div>
            <div className="font-semibold">{next.listing.title}</div>
            <div className="text-sm text-muted">{fmtDateTime(next.slot.startsAt)} · {next.slot.boardingPoint.label}</div>
          </div>
          <span className="hidden text-sm font-semibold text-plum sm:block">Show ticket</span>
        </Link>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Segmented value={hub} onChange={setHub} className="w-full sm:w-auto" options={[{ value: "all", label: "All Kerala" }, { value: "hub_alp", label: "Alappuzha" }, { value: "hub_cok", label: "Kochi" }]} />
        <div className="scroll-x flex gap-2">
          {(meta.data?.categories ?? []).map((c) => (
            <button key={c.code} onClick={() => setCat(cat === c.code ? null : c.code)} aria-pressed={cat === c.code} className={cx("min-h-10 shrink-0 rounded-full border px-4 text-sm font-semibold", cat === c.code ? "border-plum bg-plum text-white" : "border-line bg-surface hover:border-plum")}>
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <h2 className="mt-8 text-xl font-bold">{listings.data ? `${listings.data.data.length} experiences` : "Experiences"}</h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {listings.isLoading && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-80" />)}
        {listings.data?.data.map((l, i) => (
          <Link key={l.id} href={`/x/${l.slug}/`} className="group">
            <Card as="article" className="overflow-hidden transition group-hover:-translate-y-0.5 group-hover:shadow-lg">
              <div className="relative">
                <ListingArt category={l.category} seed={i} className="aspect-[16/9] w-full" />
                <div className="absolute left-3 top-3 flex gap-1.5">
                  {l.badges.slice(0, 2).map((b) => (
                    <Badge key={b} tone="marigold">{b}</Badge>
                  ))}
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2 text-[13px] text-muted">
                  <MapPin className="size-3.5" /> {l.hubId === "hub_alp" ? "Alappuzha" : "Kochi"} · {CATEGORY_LABEL[l.category]}
                </div>
                <h3 className="mt-1 text-lg font-bold leading-snug group-hover:text-plum">{l.title}</h3>
                <p className="mt-0.5 line-clamp-2 text-sm text-muted">{l.tagline}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
                  <span className="flex items-center gap-1 font-semibold text-ink"><Star className="size-4 fill-marigold text-marigold" /> {l.rating} <span className="font-normal text-muted">({l.reviewCount})</span></span>
                  <span className="flex items-center gap-1"><Clock className="size-3.5" /> {fmtDuration(l.durationMin)}</span>
                  <span className="flex items-center gap-1"><Users className="size-3.5" /> up to {l.maxGuests}</span>
                </div>
                <div className="mt-3 flex items-end justify-between border-t border-line pt-3">
                  <div className="text-[13px] text-muted">{l.sharedPricePerSeat ? "From" : "Private boat"}</div>
                  <div className="text-right">
                    <span className="font-display text-xl font-extrabold text-plum">{inr(l.sharedPricePerSeat ?? l.privatePrice ?? 0)}</span>
                    <span className="text-[13px] text-muted">{l.sharedPricePerSeat ? " / person" : " / boat"}</span>
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
      {listings.data?.data.length === 0 && <p className="mt-6 text-muted">Nothing matches that search yet. Try “shikara” or “Kochi”.</p>}
    </div>
  );
}
