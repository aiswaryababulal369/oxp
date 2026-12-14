/**
 * Business rules the mock adapter needs to produce believable server responses.
 * In production these live in the backend only (FRS 9.3: the PWA never re-implements policy).
 */
import type { CancelQuote, Paise } from "../types";

export const GST_BPS = 1800;
export const GATEWAY_BPS = 236;

/** BR-03: amount due now for an Advance plan. */
export function advanceDue(value: Paise, commissionBps: number): Paise {
  const thirty = (value * 3000) / 10000;
  const floor = (value * (commissionBps / 10000) * (1 + GST_BPS / 10000)) / (1 - GATEWAY_BPS / 10000);
  const raw = Math.max(thirty, floor);
  return Math.min(value, Math.ceil(raw / 1000) * 1000);
}

/** BR-05: guest cancellation fee. */
export function cancelQuote(paidOnline: Paise, value: Paise, hours: number): Omit<CancelQuote, "quoteId" | "expiresAt"> {
  let band: CancelQuote["band"];
  let fee: number;
  if (hours > 48) {
    band = "GT_48";
    fee = Math.round(paidOnline * 0.0236);
  } else if (hours > 24) {
    band = "H24_48";
    fee = Math.round(value * 0.25);
  } else {
    band = "LT_24";
    fee = Math.round(value * 0.3);
  }
  const refund = Math.max(0, paidOnline - fee);
  return { band, fee: Math.min(fee, paidOnline), refund, paidOnline, currency: "INR" };
}

/** BR-07 style split used to build ledger lines for a completed booking (simplified). */
export function vendorSplit(value: Paise, paidOnline: Paise, commissionBps: number, hasGstin = true) {
  const commission = Math.round((value * commissionBps) / 10000);
  const gst = Math.round((commission * GST_BPS) / 10000);
  const tcs = hasGstin ? Math.round(value * 0.005) : 0;
  const tds = Math.round(value * 0.001);
  const fromOxp = paidOnline - commission - gst - tcs - tds;
  return { commission, gst, tcs, tds, fromOxp };
}
