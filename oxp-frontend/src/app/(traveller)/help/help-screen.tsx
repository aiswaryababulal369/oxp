"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, MessageCircle, Phone } from "lucide-react";
import { api } from "@/lib/api";
import type { SupportTicket } from "@/lib/api/types";
import { fmtDateTime } from "@/lib/format";
import { Badge, Button, Card, CardHeader, Field, Input, PageHeader, Select, Textarea, useToast } from "@/components/ui";

const FAQ = [
  ["What if it rains?", "Operators run in light rain with canopies. If IMD issues an orange or red alert, or the hub team stops trips, you get a free swap or 100% refund, including the gateway fee."],
  ["How do I pay the balance?", "Pay the boat host in cash or UPI at the jetty. Your ticket shows the exact amount. The host marks it as collected in their app."],
  ["Can I change my booking?", "Yes, once for free up to 24 hours before start, to another time or date within 90 days. Open your trip and tap “Change date or time”."],
  ["My QR won't scan", "Show the 6-letter booking reference to the host. They can check you in by reference, even offline."],
  ["Are life jackets provided?", "Yes, for every guest including children. Wearing them is mandatory on all OXP boats."],
];

export function HelpScreen() {
  const ref = useSearchParams().get("ref") ?? "";
  const qc = useQueryClient();
  const toast = useToast();
  const tickets = useQuery({ queryKey: ["my-tickets"], queryFn: () => api.support.tickets() });
  const [subject, setSubject] = useState("");
  const [bookingRef, setBookingRef] = useState(ref);
  const [category, setCategory] = useState<SupportTicket["category"]>(ref ? "DISPUTE" : "OTHER");
  const [message, setMessage] = useState("");
  const create = useMutation({
    mutationFn: () => api.support.createTicket({ subject, bookingRef: bookingRef || undefined, category, message }),
    onSuccess: (t) => {
      qc.invalidateQueries({ queryKey: ["my-tickets"] });
      toast(`Ticket ${t.id} created. We reply within 12 hours`);
      setSubject("");
      setMessage("");
    },
  });
  return (
    <div>
      <PageHeader title="Help and support" sub="Most answers are here. For anything else, raise a ticket and the OXP team replies within 12 hours." />
      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Common questions" />
            <div className="divide-y divide-line">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group px-5 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
                    {q}
                    <ChevronDown className="size-5 text-muted transition group-open:rotate-180" />
                  </summary>
                  <p className="mt-2 text-[15px] text-muted">{a}</p>
                </details>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader title="Your tickets" />
            <div className="divide-y divide-line">
              {tickets.data?.data.length === 0 && <p className="px-5 py-4 text-muted">No tickets yet.</p>}
              {tickets.data?.data.map((t) => (
                <div key={t.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <b>{t.subject}</b>
                    <Badge tone={t.status === "RESOLVED" ? "ok" : "warn"}>{t.status.replace("_", " ").toLowerCase()}</Badge>
                    <span className="ml-auto text-[13px] text-muted">{t.id}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{t.messages[t.messages.length - 1].from}: {t.messages[t.messages.length - 1].text}</p>
                  <p className="text-[12px] text-muted">{fmtDateTime(t.createdAt)}{t.bookingRef ? ` · ${t.bookingRef}` : ""}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-lg font-bold">Raise a ticket</h2>
            <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
              <Field label="What is it about?">{(id) => (
                <Select id={id} value={category} onChange={(e) => setCategory(e.target.value as SupportTicket["category"])}>
                  <option value="PAYMENT">Payment or refund</option>
                  <option value="CANCELLATION">Cancellation or change</option>
                  <option value="DISPUTE">Problem with a trip (dispute)</option>
                  <option value="SAFETY">Safety concern</option>
                  <option value="OTHER">Something else</option>
                </Select>
              )}</Field>
              <Field label="Booking reference" hint="Optional, e.g. OXP-ALP-7K2Q9M">{(id) => <Input id={id} value={bookingRef} onChange={(e) => setBookingRef(e.target.value.toUpperCase())} />}</Field>
              <Field label="Subject">{(id) => <Input id={id} value={subject} onChange={(e) => setSubject(e.target.value)} required />}</Field>
              <Field label="Tell us what happened">{(id) => <Textarea id={id} value={message} onChange={(e) => setMessage(e.target.value)} required />}</Field>
              <Button type="submit" className="w-full" loading={create.isPending} disabled={!subject || message.length < 5}>Send to OXP support</Button>
            </form>
          </Card>
          <Card className="space-y-3 p-5 text-[15px]">
            <div className="flex items-center gap-3"><MessageCircle className="size-5 text-ok" /> WhatsApp us: +91 90000 00000</div>
            <div className="flex items-center gap-3"><Phone className="size-5 text-plum" /> Hub desk (7 am – 8 pm): +91 90000 00001</div>
            <p className="text-[13px] text-muted">Numbers shown are placeholders for the demo.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}
