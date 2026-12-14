/**
 * DTOs for the OXP REST API (FRS section 9, `/api/v1`).
 * Conventions: camelCase, money as integer paise (`Paise`), times ISO-8601 with +05:30.
 * When the backend publishes its OpenAPI 3.1 spec, regenerate these from it and keep the names.
 */

export type Paise = number;
export type ISODateTime = string;
export type ISODate = string;

export type Role =
  | "TRAVELLER"
  | "VENDOR_OWNER"
  | "VENDOR_STAFF"
  | "AFFILIATE"
  | "STAFF_SUPER"
  | "STAFF_VERIFY"
  | "STAFF_HUBOPS"
  | "STAFF_SUPPORT"
  | "STAFF_FINANCE";

export type RoleArea = "traveller" | "vendor" | "admin" | "partner";

export interface SessionUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  roles: Role[];
  /** Vendor id for VENDOR_*, affiliate id for AFFILIATE, assigned hubs for staff */
  vendorId?: string;
  affiliateId?: string;
  hubIds?: string[];
  locale: "en" | "ml";
}

export interface Session {
  accessToken: string;
  expiresAt: ISODateTime;
  user: SessionUser;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: { field?: string; issue: string }[];
    requestId: string;
    retryable: boolean;
  };
}

export interface Page<T> {
  data: T[];
  nextCursor: string | null;
}

/* ---------- Catalogue ---------- */

export interface Hub {
  id: string;
  code: string;
  name: string;
  district: string;
  active: boolean;
}

export type CategoryCode = "SHIKARA" | "KAYAK" | "EBIKE" | "CANOE" | "HOUSEBOAT_DAY";

export interface Category {
  code: CategoryCode;
  name: string;
  nameMl: string;
  instantBookable: boolean;
}

export interface BoardingPoint {
  label: string;
  lat: number;
  lng: number;
  directions: string;
}

export interface ListingSummary {
  id: string;
  slug: string;
  title: string;
  hubId: string;
  category: CategoryCode;
  vendorName: string;
  durationMin: number;
  privatePrice?: Paise;
  sharedPricePerSeat?: Paise;
  rating: number;
  reviewCount: number;
  tagline: string;
  badges: string[];
  maxGuests: number;
}

export interface ListingDetail extends ListingSummary {
  description: string;
  highlights: string[];
  included: string[];
  notIncluded: string[];
  safety: string[];
  boardingPoint: BoardingPoint;
  vendor: { id: string; tradeName: string; since: number; verified: boolean };
  cancellationPolicy: CancellationPolicy;
  reviews: Review[];
  minGuestsShared?: number;
}

export interface Review {
  author: string;
  rating: number;
  date: ISODate;
  text: string;
}

export interface CancellationPolicy {
  version: string;
  bands: { from: string; label: string; fee: string }[];
  freeRescheduleHours: number;
}

export type SlotStatus = "OPEN" | "BLOCKED" | "CLOSED" | "VENDOR_CANCELLED";

export interface Slot {
  slotId: string;
  listingId: string;
  startsAt: ISODateTime;
  endsAt: ISODateTime;
  status: SlotStatus;
  private: { available: boolean; price: Paise; reason?: string };
  shared: { available: boolean; seatsLeft: number; pricePerSeat: Paise; reason?: string };
}

export interface SlotsResponse {
  listingId: string;
  date: ISODate;
  timezone: "Asia/Kolkata";
  slots: Slot[];
}

/* ---------- Booking ---------- */

export type BookingState =
  | "HELD"
  | "PAYMENT_PENDING"
  | "EXPIRED"
  | "CONFIRMED"
  | "RESCHEDULE_PENDING"
  | "VENDOR_CANCELLED"
  | "CANCELLED"
  | "REFUND_PENDING"
  | "REFUNDED"
  | "BOARDED"
  | "NO_SHOW"
  | "COMPLETED"
  | "DISPUTED"
  | "SETTLED";

export type SaleMode = "PRIVATE" | "SHARED";
export type PaymentPlan = "ADVANCE" | "FULL";
export type BookingAction = "CANCEL" | "RESCHEDULE" | "PAY_BALANCE" | "HELP" | "REVIEW" | "DECIDE_VENDOR_CANCELLATION";
export type BalanceStatus = "NONE" | "DUE" | "COLLECTED_CASH" | "COLLECTED_UPI" | "NOT_COLLECTED";
export type BookingChannel = "WEB" | "ASSISTED" | "AFFILIATE_ASSISTED";

export interface CreateHoldRequest {
  slotId: string;
  mode: SaleMode;
  adults: number;
  minors: number;
}

export interface HoldResponse {
  bookingId: string;
  ref: string;
  state: "HELD";
  holdExpiresAt: ISODateTime;
  value: Paise;
  plans: { plan: PaymentPlan; dueNow: Paise; balanceAtVenue: Paise }[];
  cancellationPolicy: CancellationPolicy;
}

export interface CheckoutRequest {
  lead: { name: string; email?: string; phone: string };
  leadIsAdult: boolean;
  consents: { booking: { noticeVersion: string }; marketing: boolean };
  plan: PaymentPlan;
  waiverAccepted: boolean;
}

export interface CheckoutResponse {
  bookingId: string;
  state: "PAYMENT_PENDING";
  holdExpiresAt: ISODateTime;
  payment: {
    provider: "RAZORPAY";
    keyId: string;
    orderId: string;
    amount: Paise;
    currency: "INR";
    prefill: { contact: string; email?: string; name: string };
  };
}

export interface VerifyPaymentRequest {
  orderId: string;
  paymentId: string;
  signature: string;
}

export interface Booking {
  id: string;
  ref: string;
  state: BookingState;
  version: number;
  channel: BookingChannel;
  createdAt: ISODateTime;
  holdExpiresAt?: ISODateTime;
  listing: { id: string; slug: string; title: string; durationMin: number; category: CategoryCode };
  hubId: string;
  mode: SaleMode;
  slot: { id: string; startsAt: ISODateTime; endsAt: ISODateTime; boardingPoint: BoardingPoint; assetName: string };
  vendor: { id: string; tradeName: string; hostPhone: string };
  guests: { adults: number; minors: number };
  lead: { name: string; phone: string; email?: string };
  money: {
    value: Paise;
    plan: PaymentPlan;
    paidOnline: Paise;
    balanceDue: Paise;
    balanceStatus: BalanceStatus;
    refunded: Paise;
    commissionBps: number;
  };
  ticket?: { version: number; status: "ACTIVE" | "SUPERSEDED" | "VOID"; token: string };
  affiliate?: { affiliateId: string; locationLabel: string };
  vendorCancellation?: { reason: "WEATHER" | "SAFETY" | "BREAKDOWN" | "OVERBOOKED" | "OTHER"; note: string; substitute?: { listingTitle: string; startsAt: ISODateTime; vendor: string } };
  boardedAt?: ISODateTime;
  review?: { rating: number; text: string };
  rescheduleCount: number;
  actions: BookingAction[];
  timeline: { at: ISODateTime; label: string }[];
}

export interface CancelQuote {
  quoteId: string;
  expiresAt: ISODateTime;
  band: "GT_48" | "H24_48" | "LT_24";
  fee: Paise;
  refund: Paise;
  paidOnline: Paise;
  currency: "INR";
}

export interface RescheduleQuote {
  quoteId: string;
  newSlotId: string;
  newValue: Paise;
  difference: Paise;
  effect: "PAY_DIFFERENCE" | "REFUND" | "BALANCE_REDUCED" | "NO_CHANGE";
  refund: Paise;
}

/* ---------- Support, enquiry, privacy ---------- */

export type TicketStatus = "OPEN" | "AWAITING_VENDOR" | "AWAITING_GUEST" | "RESOLVED";
export interface SupportTicket {
  id: string;
  subject: string;
  bookingRef?: string;
  category: "PAYMENT" | "CANCELLATION" | "DISPUTE" | "SAFETY" | "OTHER";
  priority: "P1" | "P2" | "P3";
  status: TicketStatus;
  openedBy: string;
  createdAt: ISODateTime;
  slaDueAt: ISODateTime;
  messages: { from: string; at: ISODateTime; text: string }[];
}

export interface EnquiryRequest {
  type: "CUSTOM_TRIP" | "STAY";
  name: string;
  phone: string;
  dates: string;
  groupSize: number;
  interests: string[];
  notes: string;
}

export interface PrivacyCentre {
  noticeVersion: string;
  consents: { purpose: string; label: string; granted: boolean; grantedAt?: ISODateTime }[];
  requests: { id: string; type: "ACCESS" | "CORRECTION" | "ERASURE"; status: "OPEN" | "IN_PROGRESS" | "CLOSED"; createdAt: ISODateTime }[];
  dataHeld: { label: string; value: string }[];
}

/* ---------- Vendor ---------- */

export interface Asset {
  id: string;
  name: string;
  type: CategoryCode;
  seats: number;
  registrationNo: string;
  status: "ACTIVE" | "SUSPENDED" | "PENDING_REVIEW";
  insuranceExpiry: ISODate;
  photoTone: string;
}

export interface VendorListing {
  id: string;
  slug: string;
  title: string;
  status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "PAUSED";
  privatePrice?: Paise;
  sharedPricePerSeat?: Paise;
  assetIds: string[];
  slotTimes: string[];
  bookings30d: number;
  rating: number;
}

export interface ManifestEntry {
  bookingId: string;
  bookingRef: string;
  leadFirstName: string;
  adults: number;
  minors: number;
  mode: SaleMode;
  balanceDue: Paise;
  balanceStatus: BalanceStatus;
  state: BookingState;
  ticketVersion: number;
  checkedInAt?: ISODateTime;
  channel: BookingChannel;
}

export interface VendorSlot {
  slotId: string;
  listingTitle: string;
  assetName: string;
  startsAt: ISODateTime;
  endsAt: ISODateTime;
  capacity: number;
  booked: number;
  boarded: number;
  status: SlotStatus;
  saleMode: "OPEN" | SaleMode;
  entries: ManifestEntry[];
}

export interface VendorToday {
  date: ISODate;
  dayConfirmed: boolean;
  weather: { summary: string; alert?: string };
  slots: VendorSlot[];
  alerts: VendorAlert[];
  stats: { bookings: number; guests: number; balanceToCollect: Paise; boarded: number };
}

export interface VendorAlert {
  id: string;
  kind: "NEW_BOOKING" | "CANCELLED" | "RESCHEDULED" | "WEATHER" | "PAYOUT";
  title: string;
  body: string;
  at: ISODateTime;
  acknowledged: boolean;
}

export interface CalendarDay {
  date: ISODate;
  confirmed: boolean;
  slots: { slotId: string; time: string; listingTitle: string; assetName: string; booked: number; capacity: number; status: SlotStatus }[];
}

export type CheckinResult =
  | { result: "ACCEPTED"; bookingRef: string; bookingId: string; guests: number; balanceDue: Paise; leadFirstName: string; listingTitle: string }
  | { result: "DUPLICATE"; bookingRef: string; firstScan: { at: ISODateTime; deviceLabel: string } }
  | { result: "REJECTED"; bookingRef?: string; reason: "SUPERSEDED_VERSION" | "CANCELLED" | "WRONG_SLOT" | "OUTSIDE_WINDOW" | "UNKNOWN_TOKEN" };

export interface LedgerLine {
  id: string;
  date: ISODate;
  bookingRef?: string;
  type: "BOOKING_SHARE" | "COMMISSION" | "GST_ON_COMMISSION" | "TCS" | "TDS" | "PENALTY" | "ADJUSTMENT" | "PAYOUT" | "CANCELLATION_SHARE";
  description: string;
  amount: Paise;
  status: "PENDING" | "ELIGIBLE" | "ON_HOLD" | "PAID";
  holdReason?: string;
}

export interface VendorLedger {
  balance: { pending: Paise; eligible: Paise; onHold: Paise; paidThisMonth: Paise };
  nextPayout: { date: ISODate; estimated: Paise };
  lines: LedgerLine[];
  payouts: { id: string; date: ISODate; amount: Paise; utr: string; status: "PAID" | "FAILED" | "PROCESSING" }[];
  collectedAtVenue30d: Paise;
}

export interface VendorDocument {
  id: string;
  type: string;
  label: string;
  status: "VERIFIED" | "PENDING" | "RETURNED" | "EXPIRING" | "EXPIRED";
  expiresOn?: ISODate;
  note?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  phone: string;
  role: "VENDOR_STAFF" | "VENDOR_OWNER";
  assets: string[];
  lastActive: ISODateTime;
  devices: { id: string; label: string; lastSeen: ISODateTime; leadDevice: boolean }[];
}

export interface VendorProfile {
  id: string;
  tradeName: string;
  legalName: string;
  hubId: string;
  ownerName: string;
  gstin?: string;
  pan: string;
  bank: string;
  rating: number;
  status: "VERIFIED" | "SUSPENDED";
}

/* ---------- Admin ---------- */

export interface AdminDashboard {
  period: string;
  kpis: { label: string; value: string; change: number; hint: string }[];
  bookingsByDay: { date: ISODate; bookings: number; gmv: Paise }[];
  categoryMix: { category: CategoryCode; share: number }[];
  hubs: { hubId: string; name: string; slotsToday: number; booked: number; boarded: number; exceptions: number }[];
  queues: { label: string; count: number; href: string; urgent?: number }[];
  topListings: { title: string; vendor: string; bookings: number; rating: number }[];
}

export interface VerificationItem {
  id: string;
  kind: "VENDOR" | "AFFILIATE" | "LISTING";
  name: string;
  hubId: string;
  submittedAt: ISODateTime;
  status: "SUBMITTED" | "IN_REVIEW" | "RETURNED" | "VERIFIED";
  contact: string;
  summary: string;
  documents: { label: string; status: "OK" | "MISSING" | "EXPIRED" | "UNCHECKED"; expiresOn?: ISODate }[];
}

export interface CommissionRule {
  id: string;
  scope: string;
  category?: CategoryCode;
  vendor?: string;
  from?: ISODate;
  to?: ISODate;
  rateBps: number;
  priority: number;
  active: boolean;
}

export interface LiveBoardSlot {
  slotId: string;
  time: string;
  listingTitle: string;
  vendor: string;
  assetName: string;
  vendorConfirmed: boolean;
  booked: number;
  boarded: number;
  noShows: number;
  status: "UPCOMING" | "BOARDING" | "IN_PROGRESS" | "DONE" | "STOPPED";
  exception?: string;
}

export interface LiveBoard {
  hubId: string;
  hubName: string;
  refreshedAt: ISODateTime;
  weather: { summary: string; windKmh: number; rainMm: number; alert?: string };
  totals: { slots: number; booked: number; boarded: number; noShows: number; exceptions: number; unconfirmedVendors: number };
  slots: LiveBoardSlot[];
  incidents: Incident[];
}

export interface Incident {
  id: string;
  severity: "S1" | "S2" | "S3";
  title: string;
  asset: string;
  at: ISODateTime;
  status: "OPEN" | "MONITORING" | "CLOSED";
}

export interface WeatherStopPreview {
  previewToken: string;
  affectedBookings: number;
  excludedBoarded: number;
  startingWithin30Min: number;
  guests: number;
  refundTotal: Paise;
  bookings: { ref: string; listing: string; time: string; guests: number; lead: string }[];
}

export interface AdminBookingRow {
  id: string;
  ref: string;
  listing: string;
  vendor: string;
  hubId: string;
  startsAt: ISODateTime;
  lead: string;
  phoneMasked: string;
  guests: number;
  value: Paise;
  paidOnline: Paise;
  state: BookingState;
  channel: BookingChannel;
}

export interface ReconciliationDay {
  date: ISODate;
  status: "OPEN" | "RECONCILED";
  totals: { payments: Paise; refunds: Paise; settled: Paise; fees: Paise };
  matched: number;
  mismatches: { id: string; kind: "AMOUNT" | "MISSING_IN_SETTLEMENT" | "MISSING_IN_OXP" | "DUPLICATE"; reference: string; bookingRef?: string; oxpAmount?: Paise; gatewayAmount?: Paise; note: string }[];
}

export interface PayoutRun {
  id: string;
  periodStart: ISODate;
  periodEnd: ISODate;
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "PAID" | "PARTIALLY_FAILED";
  vendors: number;
  total: Paise;
  maker: string;
  checker?: string;
  createdAt: ISODateTime;
  lines: { vendor: string; bookings: number; gross: Paise; deductions: Paise; net: Paise; status: "READY" | "ON_HOLD" | "PAID" | "FAILED"; holdReasons?: string[] }[];
}

export interface RefundRequest {
  id: string;
  bookingRef: string;
  guest: string;
  amount: Paise;
  reason: string;
  requestedBy: string;
  bearer: "OXP" | "VENDOR" | "SPLIT";
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "PROCESSED";
  createdAt: ISODateTime;
}

export interface NotificationRow {
  id: string;
  event: string;
  channel: "WHATSAPP" | "SMS" | "EMAIL";
  recipient: string;
  bookingRef?: string;
  status: "DELIVERED" | "READ" | "FAILED" | "SENT" | "FALLBACK";
  at: ISODateTime;
  error?: string;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  hubs: string[];
  totp: boolean;
  lastLogin: ISODateTime;
  status: "ACTIVE" | "DISABLED";
}

export interface PrivacyRequestRow {
  id: string;
  requester: string;
  phoneMasked: string;
  type: "ACCESS" | "CORRECTION" | "ERASURE";
  status: "OPEN" | "IN_PROGRESS" | "CLOSED";
  createdAt: ISODateTime;
  dueAt: ISODateTime;
}

export interface AffiliateRow {
  id: string;
  name: string;
  type: string;
  hubId: string;
  standees: number;
  scans30d: number;
  bookings30d: number;
  feesEarned: Paise;
  status: "VERIFIED" | "SUBMITTED" | "SUSPENDED";
}

export interface TaxReport {
  type: "GSTR8" | "GST_9_5" | "TDS_194O" | "TDS_AFFILIATE" | "COMMISSION_INVOICES";
  label: string;
  period: string;
  status: "READY" | "GENERATED" | "FILED";
  amount: Paise;
  generatedAt?: ISODateTime;
}

/* ---------- Affiliate (partner) ---------- */

export interface Standee {
  id: string;
  code: string;
  label: string;
  location: string;
  status: "ACTIVE" | "PAUSED";
  scans30d: number;
  bookings30d: number;
  url: string;
}

export interface PartnerDashboard {
  affiliateName: string;
  month: string;
  totals: { scans: number; bookings: number; conversion: number; pending: Paise; earned: Paise; paid: Paise };
  byMonth: { month: string; scans: number; bookings: number; earned: Paise }[];
  byStandee: { label: string; scans: number; bookings: number; earned: Paise }[];
  nextPayout: { date: ISODate; amount: Paise; threshold: Paise; invoiceNeeded: boolean };
}

export interface Referral {
  bookingRef: string;
  listing: string;
  date: ISODate;
  standee: string;
  value: Paise;
  status: "PENDING" | "EARNED" | "PAID" | "CANCELLED" | "CLAWED_BACK";
  fee: Paise;
}

export interface PartnerStatement {
  id: string;
  month: string;
  bookings: number;
  gross: Paise;
  tds: Paise;
  net: Paise;
  status: "GENERATED" | "INVOICE_NEEDED" | "INVOICE_RECEIVED" | "PAID" | "CARRIED_FORWARD";
  invoiceDueBy?: ISODate;
  paidOn?: ISODate;
}

export interface PartnerProfile {
  id: string;
  businessName: string;
  type: string;
  contactName: string;
  phone: string;
  email: string;
  gstin?: string;
  pan: string;
  bank: string;
  address: string;
  hubId: string;
  staffPhones: string[];
}
