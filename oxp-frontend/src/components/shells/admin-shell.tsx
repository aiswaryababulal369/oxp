"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LayoutDashboard, BadgeCheck, Store, ScrollText, Radio, Search, MessageSquareWarning, Landmark, Banknote, RotateCcw, FileSpreadsheet, Handshake, BellRing, Users, ShieldCheck, Menu, X } from "lucide-react";
import { cx } from "../ui";
import { Logo } from "./logo";
import { DeniedNotice, UserMenu } from "./user-menu";
import { DemoBanner } from "./demo-banner";

const GROUPS: { label: string; items: { href: string; label: string; icon: typeof Menu }[] }[] = [
  { label: "Overview", items: [{ href: "/admin/dashboard/", label: "Dashboard", icon: LayoutDashboard }] },
  {
    label: "Operations",
    items: [
      { href: "/admin/hubs/hub_alp/live/", label: "Live hub board", icon: Radio },
      { href: "/admin/bookings/", label: "Bookings", icon: Search },
      { href: "/admin/tickets/", label: "Tickets and disputes", icon: MessageSquareWarning },
    ],
  },
  {
    label: "Supply",
    items: [
      { href: "/admin/verification/", label: "Verification", icon: BadgeCheck },
      { href: "/admin/catalogue/", label: "Catalogue and commission", icon: Store },
      { href: "/admin/policy/", label: "Policies", icon: ScrollText },
      { href: "/admin/affiliates/", label: "Affiliates", icon: Handshake },
    ],
  },
  {
    label: "Finance",
    items: [
      { href: "/admin/finance/reconciliation/", label: "Reconciliation", icon: Landmark },
      { href: "/admin/finance/payouts/", label: "Payout runs", icon: Banknote },
      { href: "/admin/finance/refunds/", label: "Refunds", icon: RotateCcw },
      { href: "/admin/finance/tax/", label: "Tax reports", icon: FileSpreadsheet },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/admin/notifications/", label: "Notifications", icon: BellRing },
      { href: "/admin/users/", label: "Staff and access", icon: Users },
      { href: "/admin/privacy/", label: "Privacy requests", icon: ShieldCheck },
    ],
  },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (h: string) => path.startsWith(h.replace(/\/$/, "").replace("/hub_alp/live", ""));
  const nav = (
    <nav className="flex flex-col gap-5 px-3 py-4" aria-label="Admin">
      {GROUPS.map((g) => (
        <div key={g.label}>
          <div className="px-3 pb-1 text-[12px] font-semibold text-white/50">{g.label}</div>
          {g.items.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={isActive(n.href) ? "page" : undefined} className={cx("flex min-h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-semibold", isActive(n.href) ? "bg-white text-plum" : "text-white/85 hover:bg-white/10")}>
              <n.icon className="size-[18px]" />
              {n.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto bg-plum-deep lg:block">
        <div className="flex h-16 items-center gap-2 px-6">
          <Logo light />
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[12px] font-semibold text-white">Admin</span>
        </div>
        {nav}
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/50 lg:hidden" onClick={() => setOpen(false)}>
          <aside className="h-full w-72 overflow-y-auto bg-plum-deep" onClick={(e) => e.stopPropagation()}>
            <div className="flex h-16 items-center justify-between px-6">
              <Logo light />
              <button className="text-white" onClick={() => setOpen(false)} aria-label="Close menu">
                <X />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <DemoBanner />
        <DeniedNotice />
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
          <button className="grid size-11 place-items-center rounded-xl text-plum hover:bg-plum-tint lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu />
          </button>
          <div className="text-[15px] text-muted">
            <span className="font-semibold text-ink">OXP Operations</span> · Alappuzha and Kochi
          </div>
          <div className="ml-auto">
            <UserMenu roleLabel="Super admin" />
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
