"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Compass, Ticket, LifeBuoy, ShieldCheck, Sparkles } from "lucide-react";
import { cx } from "../ui";
import { Logo } from "./logo";
import { DeniedNotice, UserMenu } from "./user-menu";
import { DemoBanner } from "./demo-banner";

const NAV = [
  { href: "/explore/", label: "Explore", icon: Compass },
  { href: "/trips/", label: "My trips", icon: Ticket },
  { href: "/plan-my-trip/", label: "Plan a trip", icon: Sparkles },
  { href: "/help/", label: "Help", icon: LifeBuoy },
  { href: "/privacy-centre/", label: "Privacy", icon: ShieldCheck },
];

export function TravellerShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const active = (h: string) => path.startsWith(h.replace(/\/$/, "")) || (h === "/explore/" && path.startsWith("/x"));
  return (
    <div className="flex min-h-screen flex-col">
      <DemoBanner />
      <DeniedNotice />
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
          <Link href="/explore/" aria-label="OXP home">
            <Logo />
          </Link>
          <nav className="hidden flex-1 gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={cx("flex min-h-11 items-center rounded-xl px-3 text-[15px] font-semibold", active(n.href) ? "bg-plum-tint text-plum" : "text-muted hover:text-ink")}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto">
            <UserMenu roleLabel="Traveller" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 md:pb-12">{children}</main>
      <footer className="hidden border-t border-line py-6 text-center text-[13px] text-muted md:block">OXP · Kerala experiences · Alappuzha and Kochi · Prices include taxes</footer>
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface md:hidden" aria-label="Main">
        {NAV.slice(0, 4).map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={cx("flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold", active(n.href) ? "text-plum" : "text-muted")}>
            <n.icon className="size-5" />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
