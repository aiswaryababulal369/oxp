"use client";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { VENDOR_SECONDARY } from "@/components/shells/vendor-shell";
import { useVendorLocale } from "@/lib/i18n";
import { Card } from "@/components/ui";

export default function VendorMore() {
  const { t } = useVendorLocale();
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold">{t("More")}</h1>
      <Card>
        <ul className="divide-y divide-line">
          {VENDOR_SECONDARY.map((n) => (
            <li key={n.href}>
              <Link href={n.href} className="flex min-h-14 items-center gap-3 px-5 font-semibold"><n.icon className="size-5 text-teal" /><span className="flex-1">{t(n.label)}</span><ChevronRight className="size-5 text-muted" /></Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
