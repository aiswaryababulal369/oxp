"use client";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, ShieldCheck, UserPlus } from "lucide-react";
import { api } from "@/lib/api";
import { relativeTime } from "@/lib/format";
import { Badge, Button, Callout, Card, PageHeader, Spinner, Table } from "@/components/ui";

const ROLE: Record<string, string> = { STAFF_SUPER: "Super admin", STAFF_VERIFY: "Verification", STAFF_HUBOPS: "Hub ops", STAFF_SUPPORT: "Support", STAFF_FINANCE: "Finance" };

export default function UsersPage() {
  const q = useQuery({ queryKey: ["staff-users"], queryFn: () => api.admin.users() });
  if (q.isLoading || !q.data) return <Spinner />;
  const noTotp = q.data.filter((u) => !u.totp && u.status === "ACTIVE");
  return (
    <div>
      <PageHeader title="Staff and access" sub="Five staff sub-roles. Hub ops see only their assigned hubs. Every action is audited." actions={<Button><UserPlus className="size-4" />Add staff user</Button>} />
      {noTotp.length > 0 && <Callout tone="warn" className="mb-4" title="Authenticator not set up">{noTotp.map((u) => u.name).join(", ")} must enrol TOTP at next sign-in before using the console.</Callout>}
      <Card>
        <Table head={["Name", "Email", "Role", "Hubs", "2FA", "Last sign-in", "Status"]}>
          {q.data.map((u) => (
            <tr key={u.id}>
              <td className="font-semibold">{u.name}</td>
              <td className="text-sm">{u.email}</td>
              <td><Badge tone="plum">{ROLE[u.role]}</Badge></td>
              <td className="text-sm">{u.hubs.join(", ") || "All (finance)"}</td>
              <td>{u.totp ? <ShieldCheck className="size-5 text-ok" aria-label="TOTP on" /> : <ShieldAlert className="size-5 text-warn" aria-label="TOTP off" />}</td>
              <td className="text-sm text-muted">{relativeTime(u.lastLogin)}</td>
              <td><Badge tone={u.status === "ACTIVE" ? "ok" : "neutral"}>{u.status.toLowerCase()}</Badge></td>
            </tr>
          ))}
        </Table>
      </Card>
      <p className="mt-3 text-sm text-muted">Quarterly access review report is generated from this list (GET /admin/access-review).</p>
    </div>
  );
}
