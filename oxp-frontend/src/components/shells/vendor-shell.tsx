"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { CalendarDays, Home, QrCode, Wallet, Ship, ListChecks, FileText, Users, LifeBuoy, Languages } from "lucide-react";
import { cx } from "../ui";
import { Logo } from "./logo";
import { DeniedNotice, UserMenu } from "./user-menu";
import { DemoBanner } from "./demo-banner";
import { setVendorLocale, useVendorLocale } from "@/lib/i18n";

const PRIMARY = [
  { href: "/vendor/today/", label: "Today", icon: Home },
  { href: "/vendor/scan/", label: "Scan", icon: QrCode },
  { href: "/vendor/calendar/", label: "Calendar", icon: CalendarDays },
  { href: "/vendor/ledger/", label: "Ledger", icon: Wallet },
];
const SECONDARY = [
  { href: "/vendor/assets/", label: "Assets", icon: Ship },
  { href: "/vendor/listings/", label: "Listings", icon: ListChecks },
  { href: "/vendor/documents/", label: "Documents", icon: FileText },
  { href: "/vendor/staff/", label: "Staff", icon: Users },
  { href: "/vendor/help/", label: "Help", icon: LifeBuoy },
];

export function VendorShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { locale, t } = useVendorLocale();
  const isActive = (h: string) => path.startsWith(h.replace(/\/$/, ""));
  return (
    <div className={cx("flex min-h-screen flex-col", locale === "ml" && "font-ml")}>
      <DemoBanner dark />
      <DeniedNotice />
      <header className="sticky top-0 z-30 bg-teal text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link href="/vendor/today/" className="flex items-center gap-3">
            <Logo light />
            <span className="hidden rounded-full bg-white/15 px-2.5 py-0.5 text-[13px] font-semibold sm:inline">Vendor</span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setVendorLocale(locale === "en" ? "ml" : "en")}
              className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold hover:bg-white/10"
              aria-label="Switch language"
            >
              <Languages className="size-4" />
              {locale === "en" ? "മലയാളം" : "English"}
            </button>
            <UserMenu dark roleLabel="Punnamada Heritage Shikara" />
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 pt-5">
        <nav className="sticky top-20 hidden h-fit w-52 shrink-0 flex-col gap-1 lg:flex" aria-label="Vendor">
          {[...PRIMARY, ...SECONDARY].map((n, i) => (
            <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={cx("flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold", i === PRIMARY.length && "mt-3", isActive(n.href) ? "bg-teal text-white" : "text-muted hover:bg-teal-tint hover:text-teal")}>
              <n.icon className="size-5" />
              {t(n.label)}
            </Link>
          ))}
        </nav>
        <main className="min-w-0 flex-1 pb-28 lg:pb-12">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface lg:hidden" aria-label="Vendor">
        {[...PRIMARY, { href: "/vendor/more/", label: "More", icon: ListChecks }].map((n) => (
          <Link key={n.href} href={n.href} aria-current={isActive(n.href) ? "page" : undefined} className={cx("flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[12px] font-semibold", isActive(n.href) ? "text-teal" : "text-muted")}>
            {n.label === "Scan" ? (
              <span className={cx("-mt-6 grid size-12 place-items-center rounded-full border-4 border-surface", isActive(n.href) ? "bg-teal text-white" : "bg-marigold text-ink")}>
                <n.icon className="size-6" />
              </span>
            ) : (
              <n.icon className="size-5" />
            )}
            {t(n.label)}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export const VENDOR_SECONDARY = SECONDARY;
