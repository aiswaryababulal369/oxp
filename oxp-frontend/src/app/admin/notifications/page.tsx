"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, MessageCircle, MessageSquare, Send } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { Badge, Button, Card, CardHeader, PageHeader, Spinner, Stat, Table, useToast } from "@/components/ui";

const ICON = { WHATSAPP: MessageCircle, SMS: MessageSquare, EMAIL: Mail };

export default function NotificationsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["notifications"], queryFn: () => api.admin.notifications() });
  const resend = useMutation({ mutationFn: ({ id, c }: { id: string; c: "WHATSAPP" | "SMS" | "EMAIL" }) => api.admin.resendNotification(id, c), onSuccess: () => { qc.invalidateQueries({ queryKey: ["notifications"] }); toast("Resent. Logged in the audit trail"); } });
  if (q.isLoading || !q.data) return <Spinner />;
  const failed = q.data.filter((n) => n.status === "FAILED").length;
  return (
    <div>
      <PageHeader title="Notifications" sub="WhatsApp first, SMS fallback for urgent messages, email for receipts. Failed deliveries can be resent on another channel." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="WhatsApp templates" value="14 approved" hint="1 paused by Meta" />
        <Stat label="Delivered (24 h)" value="96.8%" tone="teal" />
        <Stat label="Fell back to SMS" value="3" />
        <Stat label="Failed, need action" value={failed} tone={failed ? "marigold" : "plain"} />
      </div>
      <Card className="mt-6">
        <CardHeader title="Recent deliveries" />
        <Table head={["Event", "Channel", "Recipient", "Booking", "Status", "Time", ""]}>
          {q.data.map((n) => {
            const Icon = ICON[n.channel];
            return (
              <tr key={n.id}>
                <td className="text-sm font-semibold">{n.event}{n.error && <div className="text-[12px] font-normal text-err">{n.error}</div>}</td>
                <td><span className="flex items-center gap-1.5 text-sm"><Icon className="size-4" />{n.channel.toLowerCase()}</span></td>
                <td className="text-sm">{n.recipient}</td>
                <td className="whitespace-nowrap text-sm">{n.bookingRef}</td>
                <td><Badge tone={n.status === "FAILED" ? "err" : n.status === "FALLBACK" ? "warn" : "ok"}>{n.status.toLowerCase()}</Badge></td>
                <td className="whitespace-nowrap text-sm text-muted">{fmtDateTime(n.at)}</td>
                <td>{n.status === "FAILED" && <Button size="sm" variant="outline" onClick={() => resend.mutate({ id: n.id, c: "SMS" })}><Send className="size-4" />Resend SMS</Button>}</td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
