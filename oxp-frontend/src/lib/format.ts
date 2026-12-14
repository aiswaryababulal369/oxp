import type { BookingState, CategoryCode, Paise } from "./api/types";

const TZ = "Asia/Kolkata";

export const inr = (p: Paise, opts: { decimals?: boolean } = {}) =>
  "₹" + (p / 100).toLocaleString("en-IN", { minimumFractionDigits: opts.decimals ? 2 : 0, maximumFractionDigits: opts.decimals ? 2 : 0 });

export const inrCompact = (p: Paise) => {
  const r = p / 100;
  if (Math.abs(r) >= 10000000) return `₹${(r / 10000000).toFixed(2)} Cr`;
  if (Math.abs(r) >= 100000) return `₹${(r / 100000).toFixed(2)} L`;
  if (Math.abs(r) >= 1000) return `₹${(r / 1000).toFixed(1)}k`;
  return `₹${r.toFixed(0)}`;
};

export const fmtDate = (iso: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00+05:30` : iso).toLocaleDateString("en-IN", { timeZone: TZ, ...o });

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();

export const fmtDateTime = (iso: string) => `${fmtDate(iso)}, ${fmtTime(iso)}`;

export const fmtDuration = (min: number) => (min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`);

export function relativeTime(iso: string) {
  const diff = (new Date(iso).getTime() - Date.now()) / 60000;
  const abs = Math.abs(diff);
  const s = abs < 60 ? `${Math.round(abs)} min` : abs < 60 * 24 ? `${Math.round(abs / 60)} h` : `${Math.round(abs / 1440)} d`;
  return diff >= 0 ? `in ${s}` : `${s} ago`;
}

export function istDate(offsetDays = 0) {
  return new Date(Date.now() + 5.5 * 3600000 + offsetDays * 86400000).toISOString().slice(0, 10);
}

export const CATEGORY_LABEL: Record<CategoryCode, string> = {
  SHIKARA: "Shikara",
  KAYAK: "Kayak",
  EBIKE: "E-bike",
  CANOE: "Country canoe",
  HOUSEBOAT_DAY: "Houseboat day cruise",
};

export const STATE_LABEL: Record<BookingState, string> = {
  HELD: "Held",
  PAYMENT_PENDING: "Payment pending",
  EXPIRED: "Expired",
  CONFIRMED: "Confirmed",
  RESCHEDULE_PENDING: "Reschedule pending",
  VENDOR_CANCELLED: "Cancelled by operator",
  CANCELLED: "Cancelled",
  REFUND_PENDING: "Refund in progress",
  REFUNDED: "Refunded",
  BOARDED: "Boarded",
  NO_SHOW: "No-show",
  COMPLETED: "Completed",
  DISPUTED: "Disputed",
  SETTLED: "Settled",
};

export const maskPhone = (p: string) => p.replace(/(\+\d{2}\s?\d{2})[\d\s]+(\d{3})$/, "$1 ••••• $2");
