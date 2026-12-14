"use client";
/**
 * Minimal translation catalogue (en, ml) for the vendor portal (architecture §3: i18n).
 * Malayalam strings are a draft and need native review before launch.
 */
import { useSyncExternalStore } from "react";

const ml: Record<string, string> = {
  Today: "ഇന്ന്",
  Scan: "സ്കാൻ",
  Calendar: "കലണ്ടർ",
  Ledger: "കണക്ക്",
  More: "കൂടുതൽ",
  Assets: "ബോട്ടുകൾ",
  Listings: "ലിസ്റ്റിംഗുകൾ",
  Documents: "രേഖകൾ",
  Staff: "ജീവനക്കാർ",
  Help: "സഹായം",
  "Confirm today's trips": "ഇന്നത്തെ യാത്രകൾ ഉറപ്പാക്കുക",
  "Day confirmed": "ദിവസം ഉറപ്പാക്കി",
  Bookings: "ബുക്കിംഗുകൾ",
  Guests: "അതിഥികൾ",
  "Balance to collect": "പിരിക്കാനുള്ള ബാക്കി",
  Boarded: "കയറിയവർ",
  "Scan ticket": "ടിക്കറ്റ് സ്കാൻ ചെയ്യുക",
  Manifest: "യാത്രക്കാരുടെ പട്ടിക",
  "No-show": "വന്നില്ല",
  Collected: "പിരിച്ചു",
};

const KEY = "oxp.vendor.locale";
const subs = new Set<() => void>();

export function setVendorLocale(l: "en" | "ml") {
  try {
    localStorage.setItem(KEY, l);
  } catch {}
  subs.forEach((s) => s());
}

function read(): "en" | "ml" {
  try {
    return (localStorage.getItem(KEY) as "en" | "ml") || "en";
  } catch {
    return "en";
  }
}

export function useVendorLocale() {
  const locale = useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    read,
    () => "en" as const,
  );
  const t = (s: string) => (locale === "ml" ? ml[s] ?? s : s);
  return { locale, t };
}
