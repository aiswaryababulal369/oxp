"use client";
import { useQuery } from "@tanstack/react-query";
import { FileCheck2, FileClock, FileWarning, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/format";
import { Badge, Button, Card, PageHeader, Spinner, useToast } from "@/components/ui";

export default function DocumentsPage() {
  const toast = useToast();
  const q = useQuery({ queryKey: ["vendor-docs"], queryFn: () => api.vendor.documents() });
  if (q.isLoading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Documents" sub="We remind you 30 days before anything expires. Files are stored encrypted and only OXP verification staff can open them." />
      <Card>
        <ul className="divide-y divide-line">
          {q.data?.map((d) => {
            const Icon = d.status === "VERIFIED" ? FileCheck2 : d.status === "PENDING" ? FileClock : FileWarning;
            const tone = d.status === "VERIFIED" ? "ok" : d.status === "PENDING" ? "neutral" : d.status === "EXPIRING" ? "warn" : "err";
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <Icon className={`size-6 ${tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : tone === "err" ? "text-err" : "text-muted"}`} />
                <div className="min-w-48 flex-1">
                  <div className="font-semibold">{d.label}</div>
                  {d.expiresOn && <div className="text-sm text-muted">Valid to {fmtDate(d.expiresOn, { day: "numeric", month: "short", year: "numeric" })}</div>}
                  {d.note && <div className="text-sm text-warn">{d.note}</div>}
                </div>
                <Badge tone={tone}>{d.status.toLowerCase()}</Badge>
                {(d.status === "EXPIRING" || d.status === "RETURNED" || d.status === "EXPIRED") && <Button size="sm" variant="teal" onClick={() => toast("Uploaded. Verification team will review within 2 working days")}><Upload className="size-4" />Upload new</Button>}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
