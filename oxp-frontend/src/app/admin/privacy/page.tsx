"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { fmtDate, relativeTime } from "@/lib/format";
import { Badge, Button, Card, PageHeader, Spinner, Table, useToast } from "@/components/ui";

export default function AdminPrivacy() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["privacy-requests"], queryFn: () => api.admin.privacyRequests() });
  const m = useMutation({ mutationFn: (id: string) => api.admin.advancePrivacyRequest(id), onSuccess: () => { qc.invalidateQueries({ queryKey: ["privacy-requests"] }); toast("Request updated and logged"); } });
  if (q.isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Privacy requests (DPDP)" sub="Verify identity by OTP to the registered phone, then fulfil within 30 days. Invoice data is anonymised, not deleted." />
      <Card>
        <Table head={["Requester", "Phone", "Type", "Received", "Due", "Status", ""]}>
          {q.data?.map((p) => (
            <tr key={p.id}>
              <td className="font-semibold">{p.requester}</td>
              <td className="text-sm">{p.phoneMasked}</td>
              <td><Badge tone={p.type === "ERASURE" ? "err" : "plum"}>{p.type.toLowerCase()}</Badge></td>
              <td className="text-sm">{fmtDate(p.createdAt)}</td>
              <td className="text-sm">{relativeTime(p.dueAt)}</td>
              <td><Badge tone={p.status === "CLOSED" ? "ok" : "warn"}>{p.status.toLowerCase().replace("_", " ")}</Badge></td>
              <td>{p.status !== "CLOSED" && <Button size="sm" variant="outline" onClick={() => m.mutate(p.id)}>{p.status === "OPEN" ? "Verify identity" : "Fulfil and close"}</Button>}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
