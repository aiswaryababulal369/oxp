"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, CheckCircle2, Copy, Keyboard, RefreshCw, Wifi, WifiOff, XCircle, Banknote, Smartphone } from "lucide-react";
import { api } from "@/lib/api";
import type { CheckinResult } from "@/lib/api/types";
import { fmtTime, inr } from "@/lib/format";
import { useVendorLocale } from "@/lib/i18n";
import { Badge, Button, Card, Input, cx, useToast } from "@/components/ui";

const REASON: Record<string, string> = {
  SUPERSEDED_VERSION: "This ticket was replaced by a newer one after a change. Ask the guest to open the latest ticket.",
  CANCELLED: "This booking is cancelled. Do not board. Ask the guest to contact OXP support.",
  WRONG_SLOT: "This ticket is for a different slot or boat.",
  OUTSIDE_WINDOW: "This ticket is not for today. Check the date on the guest's ticket.",
  UNKNOWN_TOKEN: "We don't recognise this code. Try the 6-letter reference instead.",
};

export default function ScanPage() {
  const { t } = useVendorLocale();
  const qc = useQueryClient();
  const toast = useToast();
  const [manual, setManual] = useState("");
  const [offline, setOffline] = useState(false);
  const [queue, setQueue] = useState<{ token: string; at: string }[]>([]);
  const [result, setResult] = useState<CheckinResult | null>(null);
  const today = useQuery({ queryKey: ["vendor-today"], queryFn: () => api.vendor.today() });
  const scan = useMutation({
    mutationFn: (token: string) => api.vendor.checkin(token),
    onSuccess: (r) => {
      setResult(r);
      qc.invalidateQueries({ queryKey: ["vendor-today"] });
      qc.invalidateQueries({ queryKey: ["manifest"] });
      try { navigator.vibrate?.(r.result === "ACCEPTED" ? 80 : [60, 40, 60]); } catch {}
    },
  });
  const bal = useMutation({ mutationFn: ({ id, s }: { id: string; s: "COLLECTED_CASH" | "COLLECTED_UPI" }) => api.vendor.recordBalance(id, s), onSuccess: () => { toast("Balance marked collected"); setResult(null); qc.invalidateQueries({ queryKey: ["vendor-today"] }); } });

  function doScan(token: string) {
    if (offline) {
      setQueue((q) => [...q, { token, at: new Date().toISOString() }]);
      toast("Saved offline. Will sync when you're back online", "info");
      return;
    }
    scan.mutate(token);
  }
  async function sync() {
    for (const s of queue) await api.vendor.checkin(s.token);
    toast(`${queue.length} offline scans synced`);
    setQueue([]);
    setOffline(false);
    qc.invalidateQueries({ queryKey: ["vendor-today"] });
  }

  const pending = today.data?.slots.flatMap((s) => s.entries.map((e) => ({ ...e, slot: s }))) ?? [];

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{t("Scan ticket")}</h1>
        <button onClick={() => setOffline((o) => !o)} className={cx("flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold", offline ? "bg-warn-tint text-warn" : "bg-ok-tint text-ok")}>
          {offline ? <WifiOff className="size-4" /> : <Wifi className="size-4" />} {offline ? "Offline mode" : "Online"}
        </button>
      </div>

      {result ? (
        <ResultCard r={result} onNext={() => setResult(null)} onCollect={(id, s) => bal.mutate({ id, s })} />
      ) : (
        <>
          <div className="relative mt-4 grid aspect-square max-h-[420px] w-full place-items-center overflow-hidden rounded-3xl bg-ink text-white sm:aspect-[4/3]">
            <div className="absolute inset-10 rounded-3xl border-4 border-dashed border-marigold/80" />
            <div className="absolute inset-x-10 top-1/2 h-0.5 animate-pulse bg-marigold" />
            <div className="relative text-center">
              <Camera className="mx-auto size-10 text-white/70" />
              <p className="mt-2 font-semibold">Point the camera at the guest&apos;s QR</p>
              <p className="text-sm text-white/60">Camera scanning runs on the phone app. In this demo, tap a guest below.</p>
            </div>
          </div>
          <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (manual) doScan(manual.toUpperCase()); setManual(""); }}>
            <div className="relative flex-1">
              <Keyboard className="absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
              <Input className="pl-10 uppercase" placeholder="Or type reference, e.g. OXP-ALP-B6Y3RF" value={manual} onChange={(e) => setManual(e.target.value)} aria-label="Booking reference" />
            </div>
            <Button type="submit" variant="teal" loading={scan.isPending}>Check</Button>
          </form>
          {queue.length > 0 && (
            <Card className="mt-4 flex items-center gap-3 border-2 border-marigold p-4">
              <WifiOff className="size-5 text-warn" />
              <div className="flex-1 text-[15px]"><b>{queue.length} scans waiting to sync.</b> Guests can board; OXP checks them when you reconnect.</div>
              <Button size="sm" variant="teal" onClick={sync}><RefreshCw className="size-4" />Sync now</Button>
            </Card>
          )}
          <h2 className="mt-6 text-lg font-bold">Simulate a scan</h2>
          <p className="text-sm text-muted">Today&apos;s guests. Tapping one sends the ticket QR as if scanned.</p>
          <div className="mt-3 space-y-2">
            {pending.map((e) => (
              <button key={e.bookingId} onClick={() => doScan(`OXP1.${e.bookingRef}.v${e.ticketVersion}`)} className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left hover:border-teal">
                <span className={cx("grid size-10 place-items-center rounded-full font-bold", e.checkedInAt ? "bg-teal text-white" : "bg-teal-tint text-teal")}>{e.leadFirstName[0]}</span>
                <span className="flex-1">
                  <b>{e.leadFirstName}</b> · {e.adults + e.minors} guests
                  <span className="block text-[13px] text-muted">{fmtTime(e.slot.startsAt)} {e.slot.listingTitle} · {e.bookingRef}</span>
                </span>
                {e.checkedInAt ? <Badge tone="teal">Boarded</Badge> : e.state === "NO_SHOW" ? <Badge tone="err">No-show</Badge> : <Badge>Scan</Badge>}
              </button>
            ))}
            <button onClick={() => doScan("OXP1.OXP-ALP-K4M8TX.v1")} className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line p-3 text-left text-sm text-muted hover:border-err">
              <Copy className="size-4" /> Try a ticket for another day (shows a rejection)
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ResultCard({ r, onNext, onCollect }: { r: CheckinResult; onNext: () => void; onCollect: (id: string, s: "COLLECTED_CASH" | "COLLECTED_UPI") => void }) {
  if (r.result === "ACCEPTED")
    return (
      <div className="mt-4 overflow-hidden rounded-3xl bg-teal text-white">
        <div className="p-6 text-center">
          <CheckCircle2 className="mx-auto size-16" />
          <div className="mt-2 font-display text-3xl font-extrabold">Board {r.guests} guests</div>
          <div className="text-white/85">{r.leadFirstName} · {r.bookingRef}</div>
          <div className="text-white/70">{r.listingTitle}</div>
        </div>
        <div className="bg-white p-5 text-ink">
          {r.balanceDue > 0 ? (
            <>
              <div className="text-center font-display text-2xl font-extrabold text-warn">Collect {inr(r.balanceDue)}</div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button size="lg" variant="outline" onClick={() => onCollect(r.bookingId, "COLLECTED_CASH")}><Banknote className="size-5" />Cash</Button>
                <Button size="lg" variant="outline" onClick={() => onCollect(r.bookingId, "COLLECTED_UPI")}><Smartphone className="size-5" />UPI</Button>
              </div>
            </>
          ) : (
            <div className="text-center font-semibold text-ok">Paid in full. Nothing to collect.</div>
          )}
          <Button size="lg" variant="teal" className="mt-3 w-full" onClick={onNext}>Scan next</Button>
        </div>
      </div>
    );
  const dup = r.result === "DUPLICATE";
  return (
    <div className={cx("mt-4 overflow-hidden rounded-3xl text-white", dup ? "bg-warn" : "bg-err")}>
      <div className="p-6 text-center">
        <XCircle className="mx-auto size-16" />
        <div className="mt-2 font-display text-3xl font-extrabold">{dup ? "Already scanned" : "Do not board"}</div>
        <div className="text-white/85">{r.bookingRef}</div>
        <p className="mx-auto mt-2 max-w-sm text-white/90">{dup ? `First scanned at ${fmtTime(r.firstScan.at)} on ${r.firstScan.deviceLabel}. Check the group size before boarding.` : REASON[r.reason]}</p>
      </div>
      <div className="bg-white p-5">
        <Button size="lg" variant="outline" className="w-full" onClick={onNext}>Scan next</Button>
      </div>
    </div>
  );
}
