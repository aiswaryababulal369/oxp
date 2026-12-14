"use client";
import { API_MODE } from "@/lib/api";

/** Thin strip that makes it obvious the client is looking at mock data. */
export function DemoBanner({ dark = false }: { dark?: boolean }) {
  if (API_MODE !== "mock") return null;
  return (
    <div className={dark ? "bg-black/30 px-4 py-1 text-center text-[12px] text-white/80" : "bg-marigold px-4 py-1 text-center text-[12px] font-semibold text-ink"}>
      Client demo · mock data, no real payments or messages
    </div>
  );
}
