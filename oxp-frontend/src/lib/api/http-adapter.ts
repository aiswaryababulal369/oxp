/**
 * Real backend adapter: maps every OxpApi call to the FRS `/api/v1` endpoint (FRS section 9.2).
 * Enabled with NEXT_PUBLIC_API_MODE=http and NEXT_PUBLIC_API_BASE_URL.
 * Not exercised in the client demo; it is the seam the Spring Boot API plugs into.
 */
import { ApiError, type OxpApi } from "./client";
import type * as T from "./types";
import { getAccessToken, getDeviceId } from "../auth/session";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1";

type Method = "GET" | "POST" | "PUT" | "DELETE";

async function call<R>(method: Method, path: string, body?: unknown, opts: { idempotent?: boolean; ifMatch?: number } = {}): Promise<R> {
  const headers: Record<string, string> = { Accept: "application/json", "X-Device-Id": getDeviceId() };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  // FRS 9.1: POSTs that change money or state carry an Idempotency-Key
  if (method === "POST" && opts.idempotent !== false) headers["Idempotency-Key"] = crypto.randomUUID();
  if (opts.ifMatch !== undefined) headers["If-Match"] = String(opts.ifMatch);

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "include", // refresh token lives in an httpOnly cookie
  });
  if (res.status === 204) return undefined as R;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (json as T.ApiErrorBody).error;
    throw new ApiError(res.status, e?.code ?? `HTTP_${res.status}`, e?.message ?? res.statusText, e?.retryable ?? false, e?.requestId);
  }
  return json as R;
}

const q = (params: Record<string, string | undefined>) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]).toString();
  return s ? `?${s}` : "";
};

export const httpApi: OxpApi = {
  mode: "http",
  auth: {
    passwordLogin: (email, password) => call("POST", "/auth/staff/login", { email, password }, { idempotent: false }),
    requestOtp: (phone) => call("POST", "/auth/otp", { phone }, { idempotent: false }),
    verifyOtp: (phone, code) => call("POST", "/auth/otp/verify", { phone, code }, { idempotent: false }),
    logout: () => call("POST", "/auth/logout", undefined, { idempotent: false }),
  },
  catalogue: {
    hubs: () => call("GET", "/hubs"),
    listings: (f = {}) => call("GET", `/listings${q({ hubId: f.hubId, category: f.category, q: f.text })}`),
    listing: (slug) => call("GET", `/listings/${encodeURIComponent(slug)}`),
    slots: (listingId, date) => call("GET", `/listings/${listingId}/slots${q({ date })}`),
  },
  booking: {
    createHold: (req) => call("POST", "/holds", req),
    releaseHold: (id) => call("DELETE", `/holds/${id}`),
    checkout: (id, req) => call("POST", `/bookings/${id}/checkout`, req),
    verifyPayment: (req) => call("POST", "/payments/verify", req),
    get: (id) => call("GET", `/bookings/${encodeURIComponent(id)}`),
    mine: () => call("GET", "/me/bookings"),
    cancelQuote: (id) => call("POST", `/bookings/${id}/cancel/quote`),
    cancel: (id, quoteId, reason) => call("POST", `/bookings/${id}/cancel`, { quoteId, reason }),
    rescheduleQuote: (id, newSlotId) => call("POST", `/bookings/${id}/reschedule/quote`, { newSlotId }),
    reschedule: (id, quoteId) => call("POST", `/bookings/${id}/reschedule`, { quoteId }),
    vendorCancellationDecision: (id, decision) => call("POST", `/bookings/${id}/vendor-cancellation/decision`, { decision }),
    review: (id, rating, text) => call("POST", `/bookings/${id}/review`, { rating, text }),
  },
  support: {
    tickets: () => call("GET", "/support/tickets"),
    createTicket: (req) => call("POST", "/support/tickets", req),
    enquiry: (req) => call("POST", "/enquiries", req),
    privacy: () => call("GET", "/me/privacy"),
    withdrawConsent: (purpose) => call("POST", `/me/consents/${purpose}/withdraw`),
    privacyRequest: (type) => call("POST", "/me/privacy-requests", { type }),
  },
  vendor: {
    profile: () => call("GET", "/vendor/profile"),
    today: () => call("GET", "/vendor/today"),
    acknowledgeAlert: (id) => call("POST", `/vendor/alerts/${id}/ack`),
    calendar: (from, to) => call("GET", `/vendor/calendar${q({ from, to })}`),
    confirmDay: (date) => call("POST", `/vendor/days/${date}/confirm`),
    blockSlot: (id, block) => call("POST", `/vendor/slots/${id}/${block ? "block" : "unblock"}`),
    manifest: (id) => call("GET", `/vendor/slots/${id}/manifest`),
    checkin: (token) => call("POST", "/checkins", { token, deviceId: getDeviceId(), clientScanId: crypto.randomUUID(), scannedAt: new Date().toISOString() }),
    recordBalance: (bookingId, status) => call("POST", `/checkins/${bookingId}/balance`, { status }),
    markNoShow: (bookingId) => call("POST", `/vendor/bookings/${bookingId}/no-show`),
    cancelSlot: (slotId, reason) => call("POST", "/vendor/cancellations", { slotIds: [slotId], reason }),
    assets: () => call("GET", "/vendor/assets"),
    listings: () => call("GET", "/vendor/listings"),
    requestPriceChange: (listingId, privatePrice, sharedPricePerSeat) => call("POST", "/vendor/price-changes", { listingId, privatePrice, sharedPricePerSeat }),
    ledger: () => call("GET", "/vendor/ledger"),
    documents: () => call("GET", "/vendor/documents"),
    staff: () => call("GET", "/vendor/staff"),
    addStaff: (name, phone) => call("POST", "/vendor/staff", { name, phone }),
  },
  admin: {
    dashboard: () => call("GET", "/admin/dashboard"),
    verification: () => call("GET", "/admin/verification"),
    decideVerification: (id, decision, note) => call("POST", `/admin/verification/${id}/decision`, { decision, note }),
    categories: () => call("GET", "/admin/categories"),
    commissionRules: () => call("GET", "/admin/commission-rules"),
    policy: () => call("GET", "/admin/policies/current"),
    live: (hubId) => call("GET", `/admin/hubs/${hubId}/live`),
    weatherStopPreview: (req) => call("POST", "/admin/weather-stops/preview", req, { idempotent: false }),
    weatherStop: (req) => call("POST", "/admin/weather-stops", req),
    bookings: (query, state) => call("GET", `/admin/bookings${q({ query, state })}`),
    tickets: () => call("GET", "/support/tickets?scope=all"),
    resolveTicket: (id, outcome, note) => call("POST", `/support/tickets/${id}/messages`, { outcome, text: note }),
    reconciliation: (date) => call("GET", `/admin/reconciliation${q({ date })}`),
    closeReconciliation: (date) => call("POST", `/admin/reconciliation/${date}/close`),
    payoutRuns: () => call("GET", "/admin/payout-runs"),
    createPayoutRun: (periodStart, periodEnd) => call("POST", "/admin/payout-runs", { periodStart, periodEnd }),
    submitPayoutRun: (id) => call("POST", `/admin/payout-runs/${id}/submit`),
    approvePayoutRun: (id) => call("POST", `/admin/payout-runs/${id}/approve`),
    refunds: () => call("GET", "/admin/refunds"),
    decideRefund: (id, approve) => call("POST", `/admin/refunds/${id}/${approve ? "approve" : "reject"}`),
    taxReports: () => call("GET", "/admin/reports"),
    generateReport: (type) => call("POST", `/admin/reports/${type}`),
    affiliates: () => call("GET", "/admin/affiliates"),
    notifications: () => call("GET", "/admin/notifications"),
    resendNotification: (id, channel) => call("POST", `/admin/notifications/${id}/resend`, { channel }),
    users: () => call("GET", "/admin/users"),
    privacyRequests: () => call("GET", "/admin/privacy-requests"),
    advancePrivacyRequest: (id) => call("POST", `/admin/privacy-requests/${id}/advance`),
    incidents: () => call("GET", "/admin/incidents"),
  },
  partner: {
    dashboard: () => call("GET", "/partner/dashboard"),
    referrals: () => call("GET", "/partner/referrals"),
    standees: () => call("GET", "/partner/standees"),
    toggleStandee: (id) => call("POST", `/partner/standees/${id}/toggle`),
    statements: () => call("GET", "/partner/statements"),
    uploadInvoice: (id, fileName) => call("POST", `/partner/statements/${id}/invoice`, { fileName }),
    profile: () => call("GET", "/partner/profile"),
    assistedBooking: (req) => call("POST", "/partner/assisted-bookings", req),
    dispute: (bookingRef, note) => call("POST", "/partner/disputes", { bookingRef, note }),
  },
};
