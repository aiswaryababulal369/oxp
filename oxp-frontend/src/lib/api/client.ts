/**
 * The typed OXP API client. The UI only ever talks to this interface.
 * Two adapters implement it:
 *   - `http-adapter.ts`  real backend, FRS `/api/v1` endpoints (used when NEXT_PUBLIC_API_MODE=http)
 *   - `mock/adapter.ts`  in-browser mock with Kerala demo data (default)
 * Swapping the backend in is a config change, not a UI rewrite.
 */
import type * as T from "./types";

export interface AuthApi {
  /** Demo email + password sign-in. Mock adapter only: the real backend uses
   * staff email + password + TOTP (`POST /auth/staff/login`, `/auth/staff/totp`)
   * and phone OTP for travellers, vendors and affiliates (`POST /auth/otp`, `/auth/otp/verify`). */
  passwordLogin(email: string, password: string): Promise<T.Session>;
  requestOtp(phone: string): Promise<{ sentTo: string; resendInSec: number }>;
  verifyOtp(phone: string, code: string): Promise<T.Session>;
  logout(): Promise<void>;
}

export interface CatalogueApi {
  hubs(): Promise<{ hubs: T.Hub[]; categories: T.Category[] }>;
  listings(q?: { hubId?: string; category?: T.CategoryCode; text?: string }): Promise<T.Page<T.ListingSummary>>;
  listing(slug: string): Promise<T.ListingDetail>;
  slots(listingId: string, date: T.ISODate): Promise<T.SlotsResponse>;
}

export interface BookingApi {
  createHold(req: T.CreateHoldRequest): Promise<T.HoldResponse>;
  releaseHold(bookingId: string): Promise<void>;
  checkout(bookingId: string, req: T.CheckoutRequest): Promise<T.CheckoutResponse>;
  verifyPayment(req: T.VerifyPaymentRequest): Promise<{ verified: boolean; bookingState: T.BookingState }>;
  get(idOrRef: string): Promise<T.Booking>;
  mine(): Promise<T.Page<T.Booking>>;
  cancelQuote(bookingId: string): Promise<T.CancelQuote>;
  cancel(bookingId: string, quoteId: string, reason: string): Promise<{ state: T.BookingState; refund: { amount: T.Paise; status: string } }>;
  rescheduleQuote(bookingId: string, newSlotId: string): Promise<T.RescheduleQuote>;
  reschedule(bookingId: string, quoteId: string): Promise<T.Booking>;
  vendorCancellationDecision(bookingId: string, decision: "REFUND" | "SUBSTITUTE"): Promise<T.Booking>;
  review(bookingId: string, rating: number, text: string): Promise<void>;
}

export interface SupportApi {
  tickets(): Promise<T.Page<T.SupportTicket>>;
  createTicket(req: { subject: string; bookingRef?: string; category: T.SupportTicket["category"]; message: string }): Promise<T.SupportTicket>;
  enquiry(req: T.EnquiryRequest): Promise<{ id: string }>;
  privacy(): Promise<T.PrivacyCentre>;
  withdrawConsent(purpose: string): Promise<void>;
  privacyRequest(type: "ACCESS" | "CORRECTION" | "ERASURE"): Promise<void>;
}

export interface VendorApi {
  profile(): Promise<T.VendorProfile>;
  today(): Promise<T.VendorToday>;
  acknowledgeAlert(id: string): Promise<void>;
  calendar(from: T.ISODate, to: T.ISODate): Promise<T.CalendarDay[]>;
  confirmDay(date: T.ISODate): Promise<void>;
  blockSlot(slotId: string, block: boolean): Promise<void>;
  manifest(slotId: string): Promise<T.VendorSlot>;
  checkin(token: string): Promise<T.CheckinResult>;
  recordBalance(bookingId: string, status: T.BalanceStatus): Promise<void>;
  markNoShow(bookingId: string): Promise<void>;
  cancelSlot(slotId: string, reason: string): Promise<{ affectedBookings: number; penalty: T.Paise }>;
  assets(): Promise<T.Asset[]>;
  listings(): Promise<T.VendorListing[]>;
  requestPriceChange(listingId: string, privatePrice?: T.Paise, sharedPricePerSeat?: T.Paise): Promise<void>;
  ledger(): Promise<T.VendorLedger>;
  documents(): Promise<T.VendorDocument[]>;
  staff(): Promise<T.StaffMember[]>;
  addStaff(name: string, phone: string): Promise<void>;
}

export interface AdminApi {
  dashboard(): Promise<T.AdminDashboard>;
  verification(): Promise<T.VerificationItem[]>;
  decideVerification(id: string, decision: "APPROVE" | "RETURN", note?: string): Promise<void>;
  categories(): Promise<T.Category[]>;
  commissionRules(): Promise<T.CommissionRule[]>;
  policy(): Promise<T.CancellationPolicy & { effectiveFrom: T.ISODate; history: { version: string; from: T.ISODate }[] }>;
  live(hubId: string): Promise<T.LiveBoard>;
  weatherStopPreview(req: { hubId: string; from: string; to: string; assets: "ALL" | string[] }): Promise<T.WeatherStopPreview>;
  weatherStop(req: { hubId: string; previewToken: string; reason: "WEATHER" | "SAFETY"; note: string }): Promise<{ affectedBookings: number; excludedBoarded: number }>;
  bookings(query?: string, state?: T.BookingState): Promise<T.Page<T.AdminBookingRow>>;
  tickets(): Promise<T.Page<T.SupportTicket>>;
  resolveTicket(id: string, outcome: "UPHELD" | "REJECTED" | "RESOLVED", note: string): Promise<void>;
  reconciliation(date: T.ISODate): Promise<T.ReconciliationDay>;
  closeReconciliation(date: T.ISODate): Promise<void>;
  payoutRuns(): Promise<T.PayoutRun[]>;
  createPayoutRun(periodStart: T.ISODate, periodEnd: T.ISODate): Promise<T.PayoutRun>;
  submitPayoutRun(id: string): Promise<void>;
  approvePayoutRun(id: string): Promise<void>;
  refunds(): Promise<T.RefundRequest[]>;
  decideRefund(id: string, approve: boolean): Promise<void>;
  taxReports(): Promise<T.TaxReport[]>;
  generateReport(type: T.TaxReport["type"]): Promise<void>;
  affiliates(): Promise<T.AffiliateRow[]>;
  notifications(): Promise<T.NotificationRow[]>;
  resendNotification(id: string, channel: T.NotificationRow["channel"]): Promise<void>;
  users(): Promise<T.StaffUser[]>;
  privacyRequests(): Promise<T.PrivacyRequestRow[]>;
  advancePrivacyRequest(id: string): Promise<void>;
  incidents(): Promise<T.Incident[]>;
}

export interface PartnerApi {
  dashboard(): Promise<T.PartnerDashboard>;
  referrals(): Promise<T.Page<T.Referral>>;
  standees(): Promise<T.Standee[]>;
  toggleStandee(id: string): Promise<void>;
  statements(): Promise<T.PartnerStatement[]>;
  uploadInvoice(statementId: string, fileName: string): Promise<void>;
  profile(): Promise<T.PartnerProfile>;
  assistedBooking(req: { slotId: string; mode: T.SaleMode; adults: number; minors: number; guestPhone: string; guestName: string }): Promise<{ ref: string; paymentLinkSentTo: string; holdExpiresAt: T.ISODateTime }>;
  dispute(bookingRef: string, note: string): Promise<void>;
}

export interface OxpApi {
  mode: "mock" | "http";
  auth: AuthApi;
  catalogue: CatalogueApi;
  booking: BookingApi;
  support: SupportApi;
  vendor: VendorApi;
  admin: AdminApi;
  partner: PartnerApi;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public retryable = false,
    public requestId?: string,
  ) {
    super(message);
  }
}
