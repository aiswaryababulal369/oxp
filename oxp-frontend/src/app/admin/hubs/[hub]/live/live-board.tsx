"use client";
import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, CloudLightning, CloudSun, RefreshCw, Siren, Wind, Droplets } from "lucide-react";
import { api } from "@/lib/api";
import { fmtTime, inr, relativeTime } from "@/lib/format";
import { Badge, Button, Callout, Card, CardHeader, Field, Input, Modal, Select, Spinner, Stat, Table, cx, useToast } from "@/components/ui";

const STATUS_TONE = { UPCOMING: "neutral", BOARDING: "marigold", IN_PROGRESS: "teal", DONE: "plum", STOPPED: "err" } as const;

export function LiveBoardScreen({ hubId }: { hubId: string }) {
  const q = useQuery({ queryKey: ["live", hubId], queryFn: () => api.admin.live(hubId), refetchInterval: 30_000 });
  const [stopOpen, setStopOpen] = useState(false);
  if (q.isLoading || !q.data) return <Spinner label="Loading live board" />;
  const d = q.data;
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-ok"><span className="size-2 animate-pulse rounded-full bg-ok" />Live · refreshes every 30 s · {relativeTime(d.refreshedAt)}</div>
          <h1 className="text-2xl font-extrabold sm:text-[28px]">{d.hubName} hub board</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-xl bg-plum-tint p-1">
            {[["hub_alp", "Alappuzha"], ["hub_cok", "Kochi"]].map(([id, n]) => (
              <Link key={id} href={`/admin/hubs/${id}/live/`} aria-current={hubId === id ? "page" : undefined} className={cx("flex min-h-10 items-center rounded-lg px-4 text-sm font-semibold", hubId === id ? "bg-white text-plum shadow-sm" : "text-muted")}>{n}</Link>
            ))}
          </div>
          <Button variant="outline" onClick={() => q.refetch()}><RefreshCw className={cx("size-4", q.isFetching && "animate-spin")} />Refresh</Button>
          <Button variant="danger" onClick={() => setStopOpen(true)}><CloudLightning className="size-4" />Weather or safety stop</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Slots today" value={d.totals.slots} />
        <Stat label="Guests booked" value={d.totals.booked} />
        <Stat label="Boarded" value={d.totals.boarded} tone="teal" />
        <Stat label="No-shows" value={d.totals.noShows} />
        <Stat label="Exceptions" value={d.totals.exceptions} tone={d.totals.exceptions ? "marigold" : "plain"} />
        <Stat label="Vendors not confirmed" value={d.totals.unconfirmedVendors} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-5 rounded-2xl border border-line bg-surface p-4 text-[15px]">
        <CloudSun className="size-6 text-marigold" />
        <b>{d.weather.summary}</b>
        <span className="flex items-center gap-1 text-muted"><Wind className="size-4" />{d.weather.windKmh} km/h</span>
        <span className="flex items-center gap-1 text-muted"><Droplets className="size-4" />{d.weather.rainMm} mm/h</span>
        {d.weather.alert && <Badge tone="warn"><AlertTriangle className="size-3.5" />{d.weather.alert}</Badge>}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Slots" sub="Sorted by start time" />
          <Table head={["Time", "Experience", "Vendor and boat", "Vendor", "Boarded", "Status", "Exception"]}>
            {d.slots.map((s) => (
              <tr key={s.slotId} className={s.exception ? "bg-warn-tint/50" : ""}>
                <td className="font-display font-bold">{s.time}</td>
                <td className="text-sm font-semibold">{s.listingTitle}</td>
                <td className="text-sm">{s.vendor}<div className="text-[12px] text-muted">{s.assetName}</div></td>
                <td>{s.vendorConfirmed ? <CheckCircle2 className="size-5 text-ok" aria-label="Confirmed" /> : <Badge tone="warn">Not confirmed</Badge>}</td>
                <td className="whitespace-nowrap tabular"><b>{s.boarded}</b>/{s.booked}{s.noShows ? <span className="text-err"> · {s.noShows} NS</span> : ""}</td>
                <td><Badge tone={STATUS_TONE[s.status]}>{s.status.replace("_", " ").toLowerCase()}</Badge></td>
                <td className="text-[13px] text-warn">{s.exception}</td>
              </tr>
            ))}
          </Table>
        </Card>
        <Card className="h-fit">
          <CardHeader title="Incidents" action={<Button size="sm" variant="outline" onClick={() => {}}><Siren className="size-4" />Log</Button>} />
          <ul className="divide-y divide-line">
            {d.incidents.map((i) => (
              <li key={i.id} className="px-5 py-3">
                <div className="flex items-center gap-2"><Badge tone={i.severity === "S1" ? "err" : i.severity === "S2" ? "warn" : "neutral"}>{i.severity}</Badge><span className="text-[13px] text-muted">{i.asset} · {relativeTime(i.at)}</span></div>
                <div className="mt-1 text-[15px]">{i.title}</div>
                <div className="text-[12px] text-muted">{i.status.toLowerCase()}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <WeatherStopModal open={stopOpen} onClose={() => setStopOpen(false)} hubId={hubId} />
    </div>
  );
}

function WeatherStopModal({ open, onClose, hubId }: { open: boolean; onClose: () => void; hubId: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [from, setFrom] = useState("14:00");
  const [to, setTo] = useState("19:00");
  const [reason, setReason] = useState<"WEATHER" | "SAFETY">("WEATHER");
  const [note, setNote] = useState("IMD orange alert: thunderstorm and gusts up to 50 km/h");
  const preview = useMutation({ mutationFn: () => api.admin.weatherStopPreview({ hubId, from, to, assets: "ALL" }) });
  const stop = useMutation({
    mutationFn: () => api.admin.weatherStop({ hubId, previewToken: preview.data!.previewToken, reason, note }),
    onSuccess: (r) => { qc.invalidateQueries(); toast(`${r.affectedBookings} bookings stopped. Guests notified with refund or swap options`, "info"); onClose(); preview.reset(); },
  });
  return (
    <Modal wide open={open} onClose={onClose} title="Declare a weather or safety stop" footer={<>{!preview.data ? <Button loading={preview.isPending} onClick={() => preview.mutate()}>Preview affected bookings</Button> : <Button variant="danger" loading={stop.isPending} onClick={() => stop.mutate()}>Stop {preview.data.affectedBookings} bookings and notify guests</Button>}</>}>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="From">{(id) => <Input id={id} type="time" value={from} onChange={(e) => { setFrom(e.target.value); preview.reset(); }} />}</Field>
        <Field label="To">{(id) => <Input id={id} type="time" value={to} onChange={(e) => { setTo(e.target.value); preview.reset(); }} />}</Field>
        <Field label="Reason">{(id) => <Select id={id} value={reason} onChange={(e) => setReason(e.target.value as "WEATHER" | "SAFETY")}><option value="WEATHER">Weather</option><option value="SAFETY">Safety</option></Select>}</Field>
        <Field label="Boats">{(id) => <Select id={id}><option>All boats in hub</option></Select>}</Field>
      </div>
      <Field label="Note to guests and vendors">{(id) => <Input id={id} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      {preview.data && (
        <div className="mt-4 space-y-3">
          <Callout tone="warn" title={`${preview.data.affectedBookings} bookings, ${preview.data.guests} guests affected`}>
            Guests get 100% refund ({inr(preview.data.refundTotal)} total) or a free swap. No vendor penalty. {preview.data.excludedBoarded} already-boarded bookings are excluded. {preview.data.startingWithin30Min > 0 && `${preview.data.startingWithin30Min} start within 30 minutes: call them.`}
          </Callout>
          <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded-xl border border-line text-sm">
            {preview.data.bookings.map((b) => (
              <li key={b.ref} className="flex gap-3 px-3 py-2"><b className="w-12">{b.time}</b><span className="flex-1">{b.listing}</span><span className="text-muted">{b.lead} · {b.guests}</span></li>
            ))}
            {preview.data.bookings.length === 0 && <li className="px-3 py-3 text-muted">No confirmed bookings in that window.</li>}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[13px] text-muted">Times in IST. Window shown: {fmtTime(`2027-01-01T${from}:00+05:30`)} to {fmtTime(`2027-01-01T${to}:00+05:30`)}.</p>
    </Modal>
  );
}
