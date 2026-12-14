"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LayoutDashboard, QrCode, ListOrdered, FileText, UserRound, PhoneCall } from "lucide-react";
import { cx } from "../ui";
import { Logo } from "./logo";
import { DeniedNotice, UserMenu } from "./user-menu";
import { DemoBanner } from "./demo-banner";

const NAV = [
  { href: "/partner/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/partner/referrals/", label: "Referrals", icon: ListOrdered },
  { href: "/partner/standees/", label: "Standees", icon: QrCode },
  { href: "/partner/statements/", label: "Statements", icon: FileText },
  { href: "/partner/assist/", label: "Assist a guest", icon: PhoneCall },
  { href: "/partner/profile/", label: "Profile", icon: UserRound },
];

export function PartnerShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const active = (n: (typeof NAV)[number]) => (n.exact ? path === "/partner" || path === "/partner/" : path.startsWith(n.href.replace(/\/$/, "")));
  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner />
      <DeniedNotice />
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link href="/partner/" className="flex items-center gap-2">
            <Logo />
            <span className="rounded-full bg-marigold px-2.5 py-0.5 text-[13px] font-bold text-ink">Partner</span>
          </Link>
          <div className="ml-auto">
            <UserMenu roleLabel="Lakeview Homestay" />
          </div>
        </div>
        <nav className="scroll-x mx-auto flex max-w-6xl gap-1 px-4" aria-label="Partner">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n) ? "page" : undefined} className={cx("-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-[3px] px-3 text-[15px] font-semibold", active(n) ? "border-marigold text-plum" : "border-transparent text-muted hover:text-ink")}>
              <n.icon className="size-4" />
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-12 pt-6">{children}</main>
    </div>
  );
}
