import { RoleGuard } from "@/components/role-guard";
import { PartnerShell } from "@/components/shells/partner-shell";

export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <PartnerShell>
      <RoleGuard area="partner">{children}</RoleGuard>
    </PartnerShell>
  );
}
