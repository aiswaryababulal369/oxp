import { RoleGuard } from "@/components/role-guard";
import { TravellerShell } from "@/components/shells/traveller-shell";

export default function TravellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <TravellerShell>
      <RoleGuard area="traveller">{children}</RoleGuard>
    </TravellerShell>
  );
}
