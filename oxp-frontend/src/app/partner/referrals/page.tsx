"use client";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDate, inr } from "@/lib/format";
import { Button, Card, Field, Input, Modal, PageHeader, Spinner, Table, Tabs, Textarea, useToast } from "@/components/ui";
import { RefBadge } from "../ref-badge";

export default function ReferralsPage() {
  const toast = useToast();
  const q = useQuery({ queryKey: ["partner-refs"], queryFn: () => api.partner.referrals() });
  const [tab, setTab] = useState<"all" | "PENDING" | "EARNED" | "PAID">("all");
  const [open, setOpen] = useState(false);
  const [ref, setRef] = useState("");
  const [note, setNote] = useState("");
  const dispute = useMutation({ mutationFn: () => api.partner.dispute(ref, note), onSuccess: () => { setOpen(false); toast("Dispute sent. OXP support decides within 5 working days"); } });
  if (q.isLoading || !q.data) return <Spinner />;
  const rows = q.data.data.filter((r) => tab === "all" || r.status === tab);
  return (
    <div>
      <PageHeader title="Referrals" sub="Bookings made within 7 days of a guest scanning your QR. Fees are earned when the guest boards and the trip completes." actions={<Button variant="outline" onClick={() => setOpen(true)}><Flag className="size-4" />Missing a booking?</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "all", label: "All", count: q.data.data.length }, { value: "PENDING", label: "Pending" }, { value: "EARNED", label: "Earned" }, { value: "PAID", label: "Paid" }]} />
      <Card>
        <Table head={["Booking", "Experience", "Trip date", "Standee", "Value", "Your fee", "Status"]}>
          {rows.map((r) => (
            <tr key={r.bookingRef + r.date}>
              <td className="font-semibold">{r.bookingRef}</td>
              <td className="text-sm">{r.listing}</td>
              <td className="whitespace-nowrap text-sm">{fmtDate(r.date)}</td>
              <td className="text-sm">{r.standee}</td>
              <td className="tabular">{inr(r.value)}</td>
              <td className="font-semibold tabular">{inr(r.fee)}</td>
              <td><RefBadge s={r.status} /></td>
            </tr>
          ))}
        </Table>
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Report a missing referral" footer={<Button loading={dispute.isPending} disabled={!ref || note.length < 10} onClick={() => dispute.mutate()}>Send to OXP</Button>}>
        <p className="mb-4 text-sm text-muted">If a guest scanned your QR but the booking isn&apos;t listed, send us the reference within 30 days.</p>
        <div className="space-y-4">
          <Field label="Booking reference">{(id) => <Input id={id} value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="OXP-ALP-…" />}</Field>
          <Field label="What happened?">{(id) => <Textarea id={id} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Guest scanned at reception on Tuesday evening and booked the next morning…" />}</Field>
        </div>
      </Modal>
    </div>
  );
}
