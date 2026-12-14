"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Radio, Star } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth/use-session";
import { CATEGORY_LABEL, fmtDate, inrCompact } from "@/lib/format";
import { Badge, Bars, Card, CardHeader, PageHeader, Progress, Spinner, cx } from "@/components/ui";

const MIX_COLORS = ["bg-plum", "bg-teal", "bg-marigold", "bg-plum-hover", "bg-ok"];

export default function AdminDashboard() {
  const session = useSession();
  const q = useQuery({ queryKey: ["admin-dash"], queryFn: () => api.admin.dashboard() });
  if (q.isLoading || !q.data) return <Spinner label="Loading dashboard" />;
  const d = q.data;
  return (
    <div>
      <PageHeader eyebrow={fmtDate(new Date().toISOString(), { weekday: "long", day: "numeric", month: "long" })} title={`Good morning, ${session?.user.name.split(" ")[0]}`} sub={`${d.period} across Alappuzha and Kochi.`} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {d.kpis.map((k, i) => (
          <div key={k.label} className={cx("rounded-2xl border p-4", i === 0 ? "border-transparent bg-plum text-white" : "border-line bg-surface")}>
            <div className={cx("text-[13px] font-medium", i === 0 ? "text-white/80" : "text-muted")}>{k.label}</div>
            <div className="mt-1 font-display text-2xl font-extrabold tabular">{k.value}</div>
            <div className={cx("mt-1 flex items-center gap-1 text-[12px] font-semibold", i === 0 ? "text-marigold" : k.change >= 0 === !k.label.includes("Refund") ? "text-ok" : "text-err")}>
              {k.change >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {Math.abs(k.change)}% <span className={cx("font-normal", i === 0 ? "text-white/70" : "text-muted")}>{k.hint}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader title="Bookings per day" sub="Confirmed bookings, last 14 days" />
          <div className="px-5 py-5">
            <Bars data={d.bookingsByDay.map((x) => ({ label: fmtDate(x.date, { day: "numeric" }), value: x.bookings }))} format={(v) => `${v}`} height={180} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Needs attention" />
          <ul className="divide-y divide-line">
            {d.queues.map((q) => (
              <li key={q.label}>
                <Link href={q.href} className="flex min-h-14 items-center gap-3 px-5 hover:bg-canvas">
                  <span className="flex-1 font-semibold">{q.label}</span>
                  {q.urgent ? <Badge tone="err">{q.urgent} urgent</Badge> : null}
                  <span className="font-display text-xl font-extrabold">{q.count}</span>
                  <ChevronRight className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Hubs today" action={<Link href="/admin/hubs/hub_alp/live/" className="flex items-center gap-1 text-sm font-semibold text-plum"><Radio className="size-4" />Live board</Link>} />
          <div className="space-y-4 px-5 py-4">
            {d.hubs.map((h) => (
              <Link key={h.hubId} href={`/admin/hubs/${h.hubId}/live/`} className="block rounded-xl border border-line p-4 hover:border-plum">
                <div className="flex items-center justify-between">
                  <b>{h.name}</b>
                  {h.exceptions > 0 && <Badge tone="warn">{h.exceptions} exceptions</Badge>}
                </div>
                <div className="mt-1 text-sm text-muted">{h.slotsToday} slots · {h.boarded} of {h.booked} guests boarded</div>
                <Progress value={h.boarded} max={h.booked} color="bg-teal" className="mt-2" />
              </Link>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Category mix" sub="Share of bookings" />
          <div className="px-5 py-4">
            <div className="flex h-4 overflow-hidden rounded-full">
              {d.categoryMix.map((c, i) => <div key={c.category} className={MIX_COLORS[i]} style={{ width: `${c.share}%` }} title={`${CATEGORY_LABEL[c.category]} ${c.share}%`} />)}
            </div>
            <ul className="mt-4 space-y-2 text-[15px]">
              {d.categoryMix.map((c, i) => (
                <li key={c.category} className="flex items-center gap-2"><span className={cx("size-3 rounded-sm", MIX_COLORS[i])} /><span className="flex-1">{CATEGORY_LABEL[c.category]}</span><b className="tabular">{c.share}%</b></li>
              ))}
            </ul>
          </div>
        </Card>
        <Card>
          <CardHeader title="Top experiences" sub="Bookings, last 30 days" />
          <ol className="divide-y divide-line">
            {d.topListings.map((t, i) => (
              <li key={t.title} className="flex items-center gap-3 px-5 py-3">
                <span className="font-display text-lg font-extrabold text-muted">{i + 1}</span>
                <div className="flex-1">
                  <div className="text-[15px] font-semibold leading-tight">{t.title}</div>
                  <div className="text-[12px] text-muted">{t.vendor}</div>
                </div>
                <div className="text-right text-sm">
                  <b>{t.bookings}</b>
                  <div className="flex items-center gap-0.5 text-[12px] text-muted"><Star className="size-3 fill-marigold text-marigold" />{t.rating}</div>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
      <p className="mt-4 text-[13px] text-muted">GMV per day: {d.bookingsByDay.slice(-3).map((x) => `${fmtDate(x.date, { day: "numeric", month: "short" })} ${inrCompact(x.gmv)}`).join(" · ")}</p>
    </div>
  );
}
