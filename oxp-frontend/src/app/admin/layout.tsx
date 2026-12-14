import { RoleGuard } from "@/components/role-guard";
import { AdminShell } from "@/components/shells/admin-shell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell>
      <RoleGuard area="admin">{children}</RoleGuard>
    </AdminShell>
  );
}
