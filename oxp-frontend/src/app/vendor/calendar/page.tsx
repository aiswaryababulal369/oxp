"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ChevronLeft, ChevronRight, Lock, Unlock } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDate, istDate } from "@/lib/format";
import { Badge, Button, Card, CardHeader, PageHeader, Progress, Spinner, cx, useToast } from "@/components/ui";

export default function VendorCalendar() {
  const qc = useQueryClient();
  const toast = useToast();
  const [week, setWeek] = useState(0);
  const from = istDate(week * 7 - 1);
  const to = istDate(week * 7 + 12);
  const q = useQuery({ queryKey: ["vendor-cal", from, to], queryFn: () => api.vendor.calendar(from, to) });
  const [sel, setSel] = useState(istDate(1));
  const block = useMutation({
    mutationFn: ({ id, b }: { id: string; b: boolean }) => api.vendor.blockSlot(id, b),
    onSuccess: (_, v) => { qc.invalidateQueries({ queryKey: ["vendor-cal"] }); toast(v.b ? "Slot blocked. No new bookings" : "Slot reopened for bookings"); },
  });
  const confirm = useMutation({ mutationFn: (d: string) => api.vendor.confirmDay(d), onSuccess: () => { qc.invalidateQueries({ queryKey: ["vendor-cal"] }); toast("Day confirmed"); } });
  const day = q.data?.find((d) => d.date === sel);
  return (
    <div>
      <PageHeader title="Calendar" sub="See bookings per slot, block a slot for maintenance, and confirm days ahead." actions={
        <div className="flex gap-1">
          <Button variant="outline" size="sm" onClick={() => setWeek((w) => w - 1)} aria-label="Earlier"><ChevronLeft className="size-4" /></Button>
          <Button variant="outline" size="sm" onClick={() => setWeek(0)}>Today</Button>
          <Button variant="outline" size="sm" onClick={() => setWeek((w) => w + 1)} aria-label="Later"><ChevronRight className="size-4" /></Button>
        </div>
      } />
      {q.isLoading ? <Spinner /> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
          <div className="grid grid-cols-2 content-start gap-2 sm:grid-cols-4 2xl:grid-cols-7">
            {q.data?.map((d) => {
              const booked = d.slots.reduce((s, x) => s + x.booked, 0);
              const cap = d.slots.reduce((s, x) => s + x.capacity, 0);
              const isToday = d.date === istDate();
              return (
                <button key={d.date} onClick={() => setSel(d.date)} aria-pressed={sel === d.date} className={cx("rounded-2xl border bg-surface p-3 text-left", sel === d.date ? "border-2 border-teal" : "border-line hover:border-teal", d.date < istDate() && "opacity-60")}>
                  <div className="flex items-center justify-between">
                    <span className={cx("text-sm font-semibold", isToday && "text-teal")}>{fmtDate(d.date, { weekday: "short" })}</span>
                    {d.confirmed && <CheckCircle2 className="size-4 text-ok" aria-label="Confirmed" />}
                  </div>
                  <div className="font-display text-2xl font-extrabold">{fmtDate(d.date, { day: "numeric" })}</div>
                  <div className="text-[12px] text-muted">{booked}/{cap} seats</div>
                  <Progress value={booked} max={cap} color="bg-teal" className="mt-1" />
                  {d.slots.some((s) => s.status === "BLOCKED") && <Badge tone="err" className="mt-2">Blocked slot</Badge>}
                </button>
              );
            })}
          </div>
          {day && (
            <Card className="h-fit">
              <CardHeader title={fmtDate(day.date, { weekday: "long", day: "numeric", month: "long" })} sub={day.confirmed ? "Confirmed" : "Not confirmed yet"} action={!day.confirmed && day.date >= istDate() && <Button size="sm" variant="teal" loading={confirm.isPending} onClick={() => confirm.mutate(day.date)}>Confirm day</Button>} />
              <ul className="divide-y divide-line">
                {day.slots.map((s) => (
                  <li key={s.slotId} className="flex items-center gap-3 px-5 py-3">
                    <div className="w-14 font-display font-bold">{s.time}</div>
                    <div className="flex-1">
                      <div className="text-[15px] font-semibold">{s.listingTitle}</div>
                      <div className="text-[13px] text-muted">{s.assetName} · {s.booked}/{s.capacity} booked</div>
                    </div>
                    {s.status === "CLOSED" ? <Badge>Closed</Badge> : (
                      <Button size="sm" variant={s.status === "BLOCKED" ? "secondary" : "outline"} disabled={s.booked > 0 && s.status !== "BLOCKED"} title={s.booked > 0 ? "Slots with bookings must be cancelled, not blocked" : undefined} onClick={() => block.mutate({ id: s.slotId, b: s.status !== "BLOCKED" })}>
                        {s.status === "BLOCKED" ? <><Unlock className="size-4" />Reopen</> : <><Lock className="size-4" />Block</>}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
