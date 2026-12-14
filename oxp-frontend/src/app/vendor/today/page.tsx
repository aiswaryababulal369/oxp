"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, CheckCircle2, CloudSun, QrCode, Users, Wallet, Ship, AlertTriangle, ChevronRight, UserX, Banknote, Smartphone, Ban } from "lucide-react";
import { api } from "@/lib/api";
import type { ManifestEntry, VendorSlot } from "@/lib/api/types";
import { fmtDate, fmtTime, inr, relativeTime } from "@/lib/format";
import { useVendorLocale } from "@/lib/i18n";
import { useSession } from "@/lib/auth/use-session";
import { Badge, Button, ButtonLink, Callout, Card, Modal, Progress, Spinner, Stat, cx, useToast } from "@/components/ui";

export default function VendorToday() {
  const { t } = useVendorLocale();
  const session = useSession();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["vendor-today"], queryFn: () => api.vendor.today(), refetchInterval: 30_000 });
  const [open, setOpen] = useState<VendorSlot | null>(null);
  const [now] = useState(() => Date.now());
  const confirm = useMutation({
    mutationFn: () => api.vendor.confirmDay(q.data!.date),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vendor-today"] });
      toast("Today's trips confirmed. Guests see “Operator confirmed”");
    },
  });
  const ack = useMutation({ mutationFn: (id: string) => api.vendor.acknowledgeAlert(id), onSuccess: () => qc.invalidateQueries({ queryKey: ["vendor-today"] }) });

  if (q.isLoading || !q.data) return <Spinner label="Loading today" />;
  const d = q.data;
  const unread = d.alerts.filter((a) => !a.acknowledged);
  const first = session?.user.name.split(" ")[0];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-teal">{fmtDate(d.date, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="text-2xl font-extrabold sm:text-3xl">Good morning, {first}</h1>
        </div>
        <ButtonLink href="/vendor/scan/" variant="accent" size="lg"><QrCode className="size-5" />{t("Scan ticket")}</ButtonLink>
      </div>

      {!d.dayConfirmed ? (
        <Card className="mt-5 flex flex-wrap items-center gap-4 border-2 border-marigold bg-marigold-tint p-5">
          <AlertTriangle className="size-7 shrink-0 text-warn" />
          <div className="min-w-0 flex-1 basis-60">
            <div className="font-bold">{t("Confirm today's trips")}</div>
            <div className="text-[15px] text-muted">Check your boats and crew, then confirm. Hub ops calls you if not confirmed by 07:00.</div>
          </div>
          <Button variant="teal" size="lg" loading={confirm.isPending} onClick={() => confirm.mutate()}><CheckCircle2 className="size-5" />Confirm {d.slots.length} trips</Button>
        </Card>
      ) : (
        <div className="mt-5 flex items-center gap-2 rounded-2xl bg-ok-tint px-4 py-3 text-ok"><CheckCircle2 className="size-5" /><b>{t("Day confirmed")}</b><span className="text-sm text-ink/70">Guests see that you confirmed.</span></div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("Bookings")} value={d.stats.bookings} icon={<Ship className="size-4" />} />
        <Stat label={t("Guests")} value={d.stats.guests} icon={<Users className="size-4" />} />
        <Stat label={t("Boarded")} value={`${d.stats.boarded} / ${d.stats.guests}`} icon={<CheckCircle2 className="size-4" />} tone="teal" />
        <Stat label={t("Balance to collect")} value={inr(d.stats.balanceToCollect)} icon={<Wallet className="size-4" />} tone="marigold" hint="cash or UPI at the jetty" />
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
        <CloudSun className="size-6 shrink-0 text-marigold" />
        <div className="text-[15px]">
          <b>{d.weather.summary}</b>
          {d.weather.alert && <div className="text-warn">{d.weather.alert}</div>}
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <section>
          <h2 className="mb-3 text-lg font-bold">Today&apos;s slots</h2>
          <div className="space-y-3">
            {d.slots.map((s) => {
              const past = new Date(s.endsAt).getTime() < now;
              const live = !past && new Date(s.startsAt).getTime() - now < 60 * 60000;
              return (
                <button key={s.slotId} onClick={() => setOpen(s)} className={cx("w-full rounded-2xl border bg-surface p-4 text-left transition hover:shadow-md", live ? "border-2 border-teal" : "border-line", past && "opacity-75")}>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-20">
                      <div className="font-display text-xl font-extrabold">{fmtTime(s.startsAt).replace(" ", "")}</div>
                      <div className="text-[12px] text-muted">{past ? "Done" : relativeTime(s.startsAt)}</div>
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold">{s.listingTitle}</div>
                      <div className="text-sm text-muted">{s.assetName} · {s.saleMode === "PRIVATE" ? "Private" : s.saleMode === "SHARED" ? "Shared" : "Open"}</div>
                    </div>
                    {live && <Badge tone="teal">Boarding now</Badge>}
                    {s.status === "BLOCKED" && <Badge tone="err">Blocked</Badge>}
                    <div className="w-28 text-right text-sm">
                      <div><b>{s.boarded}</b>/{s.booked} boarded</div>
                      <Progress value={s.boarded} max={Math.max(s.booked, 1)} color="bg-teal" className="mt-1" />
                    </div>
                    <ChevronRight className="size-5 text-muted" />
                  </div>
                  {s.entries.length === 0 && <div className="mt-2 text-sm text-muted">No bookings yet · {s.capacity} seats open</div>}
                </button>
              );
            })}
          </div>
        </section>
        <aside>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><BellRing className="size-5 text-teal" />Alerts {unread.length > 0 && <Badge tone="err">{unread.length} new</Badge>}</h2>
          <div className="space-y-2">
            {d.alerts.map((a) => (
              <Card key={a.id} className={cx("p-4", !a.acknowledged && "border-2 border-teal")}>
                <div className="font-semibold">{a.title}</div>
                <div className="text-sm text-muted">{a.body}</div>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[12px] text-muted">{relativeTime(a.at)}</span>
                  {!a.acknowledged && <Button size="sm" variant="teal" onClick={() => ack.mutate(a.id)}>Got it</Button>}
                </div>
              </Card>
            ))}
          </div>
        </aside>
      </div>

      <ManifestModal slot={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function ManifestModal({ slot, onClose }: { slot: VendorSlot | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { t } = useVendorLocale();
  const [cancelOpen, setCancelOpen] = useState(false);
  const m = useQuery({ queryKey: ["manifest", slot?.slotId], queryFn: () => api.vendor.manifest(slot!.slotId), enabled: !!slot });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["manifest"] });
    qc.invalidateQueries({ queryKey: ["vendor-today"] });
  };
  const bal = useMutation({ mutationFn: ({ e, s }: { e: ManifestEntry; s: "COLLECTED_CASH" | "COLLECTED_UPI" | "NOT_COLLECTED" }) => api.vendor.recordBalance(e.bookingId, s), onSuccess: () => { refresh(); toast("Balance status saved"); } });
  const ns = useMutation({ mutationFn: (e: ManifestEntry) => api.vendor.markNoShow(e.bookingId), onSuccess: () => { refresh(); toast("Marked as no-show", "info"); } });
  const cancel = useMutation({
    mutationFn: () => api.vendor.cancelSlot(slot!.slotId, "BREAKDOWN"),
    onSuccess: (r) => { refresh(); setCancelOpen(false); onClose(); toast(`${r.affectedBookings} guests notified. Penalty ${inr(r.penalty)} applies`, "info"); },
  });
  const s = m.data ?? slot;
  if (!slot) return null;
  return (
    <Modal open={!!slot} onClose={onClose} wide title={`${t("Manifest")} · ${fmtTime(slot.startsAt)} ${slot.listingTitle}`}
      footer={<><Button variant="outline" onClick={() => setCancelOpen(true)}><Ban className="size-4" />Cancel this slot</Button><ButtonLink href="/vendor/scan/" variant="teal"><QrCode className="size-4" />{t("Scan ticket")}</ButtonLink></>}>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        <Badge tone="teal">{s?.assetName}</Badge>
        <Badge>{s?.booked} of {s?.capacity} seats</Badge>
        <Badge tone="ok">{s?.boarded} boarded</Badge>
        <Badge tone="neutral">Offline copy saved</Badge>
      </div>
      {s?.entries.length === 0 && <p className="py-6 text-center text-muted">No bookings in this slot yet.</p>}
      <ul className="divide-y divide-line">
        {s?.entries.map((e) => (
          <li key={e.bookingId} className="flex flex-wrap items-center gap-3 py-3">
            <div className={cx("grid size-10 place-items-center rounded-full font-bold", e.checkedInAt ? "bg-teal text-white" : e.state === "NO_SHOW" ? "bg-err-tint text-err" : "bg-plum-tint text-plum")}>{e.leadFirstName[0]}</div>
            <div className="min-w-40 flex-1">
              <div className="font-semibold">{e.leadFirstName} <span className="font-normal text-muted">· {e.adults + e.minors} guests{e.minors ? ` (${e.minors} kids)` : ""}</span></div>
              <div className="text-[13px] text-muted">{e.bookingRef} · {e.mode === "PRIVATE" ? "Private" : "Shared"}{e.channel !== "WEB" ? " · assisted" : ""}</div>
            </div>
            <div className="text-sm">
              {e.checkedInAt ? <Badge tone="teal">{t("Boarded")} {fmtTime(e.checkedInAt)}</Badge> : e.state === "NO_SHOW" ? <Badge tone="err">{t("No-show")}</Badge> : <Badge tone="neutral">Not yet</Badge>}
            </div>
            <div className="w-full sm:w-auto">
              {e.balanceDue > 0 ? (
                e.balanceStatus === "DUE" ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-sm font-semibold text-warn">Collect {inr(e.balanceDue)}</span>
                    <Button size="sm" variant="outline" onClick={() => bal.mutate({ e, s: "COLLECTED_CASH" })}><Banknote className="size-4" />Cash</Button>
                    <Button size="sm" variant="outline" onClick={() => bal.mutate({ e, s: "COLLECTED_UPI" })}><Smartphone className="size-4" />UPI</Button>
                  </div>
                ) : (
                  <Badge tone="ok">{t("Collected")} {inr(e.balanceDue)} · {e.balanceStatus === "COLLECTED_UPI" ? "UPI" : e.balanceStatus === "COLLECTED_CASH" ? "cash" : "not collected"}</Badge>
                )
              ) : (
                <Badge tone="plum">Paid in full</Badge>
              )}
            </div>
            {!e.checkedInAt && e.state === "CONFIRMED" && new Date(slot.startsAt) < new Date() && (
              <Button size="sm" variant="ghost" onClick={() => ns.mutate(e)}><UserX className="size-4" />{t("No-show")}</Button>
            )}
          </li>
        ))}
      </ul>
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this slot?" footer={<><Button variant="outline" onClick={() => setCancelOpen(false)}>Keep it</Button><Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>Cancel slot and notify guests</Button></>}>
        <Callout tone="warn" title="Guests get a full refund or free swap">A vendor cancellation for breakdown or overbooking adds a 10% penalty to your ledger. Weather stops are declared by the hub team and carry no penalty.</Callout>
      </Modal>
    </Modal>
  );
}
