"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDateTime, inr } from "@/lib/format";
import { Badge, Button, Card, PageHeader, Proposed, Spinner, Table, useToast } from "@/components/ui";

export default function TaxPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["tax"], queryFn: () => api.admin.taxReports() });
  const gen = useMutation({ mutationFn: (t: Parameters<typeof api.admin.generateReport>[0]) => api.admin.generateReport(t), onSuccess: () => { qc.invalidateQueries({ queryKey: ["tax"] }); toast("Report generated and stored with checksum"); } });
  if (q.isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Tax reports" sub={<>Monthly exports for the CA: TCS (GSTR-8), GST 9(5), TDS 194-O, affiliate TDS and commission invoices. <Proposed id="A-8" /></>} />
      <Card>
        <Table head={["Report", "Period", "Amount", "Status", ""]}>
          {q.data?.map((r) => (
            <tr key={r.type}>
              <td className="font-semibold"><span className="flex items-center gap-2"><FileSpreadsheet className="size-5 text-plum" />{r.label}</span></td>
              <td>{r.period}</td>
              <td className="tabular">{inr(r.amount)}</td>
              <td><Badge tone={r.status === "FILED" ? "plum" : r.status === "GENERATED" ? "ok" : "neutral"}>{r.status.toLowerCase()}</Badge>{r.generatedAt && <div className="text-[12px] text-muted">{fmtDateTime(r.generatedAt)}</div>}</td>
              <td className="text-right">{r.status === "READY" ? <Button size="sm" loading={gen.isPending && gen.variables === r.type} onClick={() => gen.mutate(r.type)}>Generate</Button> : <Button size="sm" variant="outline" onClick={() => toast("CSV download comes from a signed S3 URL in production", "info")}><Download className="size-4" />CSV</Button>}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
