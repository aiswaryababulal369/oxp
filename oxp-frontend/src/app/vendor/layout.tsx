import { RoleGuard } from "@/components/role-guard";
import { VendorShell } from "@/components/shells/vendor-shell";

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return (
    <VendorShell>
      <RoleGuard area="vendor">{children}</RoleGuard>
    </VendorShell>
  );
}
