/**
 * Mock adapter: implements OxpApi entirely in the browser with Kerala demo data.
 * State is kept in localStorage so demo actions (book, cancel, scan, approve) persist across pages.
 * Role checks are repeated here, as the real service layer will (architecture §4.5).
 */
import { ApiError, type OxpApi } from "../client";
import type * as T from "../types";
import { getSession } from "../../auth/session";
import { buildSeed, type MockDb } from "./data";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "./demo-accounts";
import { advanceDue, cancelQuote as quoteRule, vendorSplit } from "./rules";
import { addMinutes, at, hash, hoursUntil, istToday, nowIso } from "./time";

const DB_KEY = "oxp.mockdb.v1";
const LATENCY = Number(process.env.NEXT_PUBLIC_MOCK_LATENCY_MS ?? 250);

let db: MockDb | null = null;

function load(): MockDb {
  if (db) return db;
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(DB_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as MockDb;
      if (parsed.seededOn === istToday()) db = parsed;
    }
  } catch {
    /* ignore */
  }
  if (!db) {
    db = buildSeed();
    save();
  }
  return db;
}

function save() {
  try {
    if (db && typeof window !== "undefined") window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    /* storage may be unavailable; demo still works in memory */
  }
}

export function resetMockData() {
  db = buildSeed();
  save();
}

const wait = <R>(v: R, ms = LATENCY): Promise<R> => new Promise((r) => setTimeout(() => r(structuredClone(v)), ms));
const fail = (status: number, code: string, message: string): never => {
  throw new ApiError(status, code, message, false, `req_${Math.random().toString(36).slice(2, 10)}`);
};

function requireRole(...prefixes: string[]): T.SessionUser {
  const s = getSession();
  if (!s) fail(401, "ERR-AUTH-UNAUTHENTICATED", "Please sign in again.");
  const ok = s!.user.roles.some((r) => prefixes.some((p) => r.startsWith(p)));
  if (!ok) fail(403, "ERR-AUTH-FORBIDDEN", "You do not have access to this area.");
  return s!.user;
}

/* ---------- Slots ---------- */

function parseSlotId(slotId: string) {
  const [listingId, date, hhmm] = slotId.split("~");
  return { listingId, date, time: `${hhmm.slice(0, 2)}:${hhmm.slice(2)}` };
}

function slotFor(l: MockDb["listings"][number], date: string, time: string): T.Slot {
  const d = load();
  const slotId = `${l.id}~${date}~${time.replace(":", "")}`;
  const startsAt = `${date}T${time}:00+05:30`;
  const cap = l.maxGuests;
  const live = d.bookings.filter((b) => b.slot.id === slotId && !["CANCELLED", "REFUNDED", "EXPIRED", "REFUND_PENDING"].includes(b.state));
  const h = hash(slotId);
  const isPast = hoursUntil(startsAt) < 0.5;
  // Baseline demand from "other" guests so the calendar looks lived-in
  let baseline = h % 5 === 0 ? cap : h % 3 === 0 ? 0 : h % cap;
  if (live.length) baseline = 0;
  const privateBooked = live.some((b) => b.mode === "PRIVATE") || (baseline === cap && !!l.privatePrice && h % 2 === 0);
  const sharedSeats = live.filter((b) => b.mode === "SHARED").reduce((s, b) => s + b.guests.adults + b.guests.minors, 0) + (privateBooked ? 0 : baseline);
  const blocked = d.blockedSlots.includes(slotId);
  const status: T.SlotStatus = blocked ? "BLOCKED" : isPast ? "CLOSED" : "OPEN";
  const seatsLeft = privateBooked ? 0 : Math.max(0, cap - sharedSeats);
  return {
    slotId,
    listingId: l.id,
    startsAt,
    endsAt: addMinutes(startsAt, l.durationMin),
    status,
    private: {
      available: status === "OPEN" && !!l.privatePrice && !privateBooked && sharedSeats === 0,
      price: l.privatePrice ?? 0,
      reason: !l.privatePrice ? "NOT_OFFERED" : privateBooked ? "PRIVATE_BOOKED" : sharedSeats > 0 ? "SHARED_IN_PROGRESS" : undefined,
    },
    shared: {
      available: status === "OPEN" && !!l.sharedPricePerSeat && seatsLeft > 0,
      seatsLeft,
      pricePerSeat: l.sharedPricePerSeat ?? 0,
      reason: !l.sharedPricePerSeat ? "NOT_OFFERED" : privateBooked ? "PRIVATE_BOOKED" : seatsLeft === 0 ? "SOLD_OUT" : undefined,
    },
  };
}

/* ---------- Booking helpers ---------- */

function computeActions(b: T.Booking): T.BookingAction[] {
  const h = hoursUntil(b.slot.startsAt);
  const a: T.BookingAction[] = [];
  if (b.state === "CONFIRMED") {
    if (h > 0) a.push("CANCEL");
    if (h >= 24 && b.rescheduleCount === 0) a.push("RESCHEDULE");
    if (b.money.balanceDue > 0) a.push("PAY_BALANCE");
  }
  if (b.state === "VENDOR_CANCELLED") a.push("DECIDE_VENDOR_CANCELLATION");
  if (b.state === "COMPLETED" && !b.review) a.push("REVIEW");
  a.push("HELP");
  return a;
}

function timeline(b: T.Booking): T.Booking["timeline"] {
  const t: T.Booking["timeline"] = [{ at: b.createdAt, label: "Booking created and slot held for 10 minutes" }];
  if (!["HELD", "EXPIRED"].includes(b.state)) t.push({ at: addMinutes(b.createdAt, 3), label: `Paid ₹${(b.money.paidOnline / 100).toLocaleString("en-IN")} online (${b.money.plan === "FULL" ? "full" : "advance"})` });
  if (!["HELD", "EXPIRED", "PAYMENT_PENDING"].includes(b.state)) t.push({ at: addMinutes(b.createdAt, 4), label: "Confirmed. Ticket sent on WhatsApp" });
  if (b.state === "VENDOR_CANCELLED") t.push({ at: at(0, "06:20"), label: "Operator stopped the trip for weather. Choose refund or swap" });
  if (b.boardedAt) t.push({ at: b.boardedAt, label: "Checked in at the jetty" });
  if (b.state === "COMPLETED" || b.state === "SETTLED") t.push({ at: b.slot.endsAt, label: "Trip completed" });
  if (["CANCELLED", "REFUND_PENDING", "REFUNDED"].includes(b.state)) t.push({ at: addMinutes(b.createdAt, 60 * 24), label: "Cancelled by you" });
  if (b.state === "REFUNDED") t.push({ at: addMinutes(b.createdAt, 60 * 24 * 4), label: `Refund of ₹${(b.money.refunded / 100).toLocaleString("en-IN")} credited` });
  return t;
}

function present(b: MockDb["bookings"][number]): T.Booking {
  const { travellerId: _t, ...rest } = b;
  void _t;
  return { ...rest, actions: computeActions(b), timeline: timeline(b) };
}

function findBooking(idOrRef: string) {
  const b = load().bookings.find((x) => x.id === idOrRef || x.ref === idOrRef);
  if (!b) fail(404, "ERR-BKG-NOT_FOUND", "We could not find that booking.");
  return b!;
}

function newRef(hubCode: string) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `OXP-${hubCode}-${s}`;
}

function vendorSlotsForDay(vendorId: string, date: string): T.VendorSlot[] {
  const d = load();
  const out: T.VendorSlot[] = [];
  for (const l of d.listings.filter((x) => x.vendor.id === vendorId)) {
    for (const time of l.slotTimes) {
      const slotId = `${l.id}~${date}~${time.replace(":", "")}`;
      const bk = d.bookings.filter((b) => b.slot.id === slotId && !["HELD", "EXPIRED", "PAYMENT_PENDING"].includes(b.state));
      const assetName = bk[0]?.slot.assetName ?? d.assets.find((a) => a.id === l.assetIds[0])?.name ?? "";
      const startsAt = `${date}T${time}:00+05:30`;
      const active = bk.filter((b) => !["CANCELLED", "REFUNDED", "REFUND_PENDING"].includes(b.state));
      out.push({
        slotId,
        listingTitle: l.title,
        assetName,
        startsAt,
        endsAt: addMinutes(startsAt, l.durationMin),
        capacity: l.maxGuests,
        booked: active.reduce((s, b) => s + b.guests.adults + b.guests.minors, 0),
        boarded: active.filter((b) => b.boardedAt).reduce((s, b) => s + b.guests.adults + b.guests.minors, 0),
        status: d.blockedSlots.includes(slotId) ? "BLOCKED" : "OPEN",
        saleMode: active.some((b) => b.mode === "PRIVATE") ? "PRIVATE" : active.length ? "SHARED" : "OPEN",
        entries: active.map((b) => ({
          bookingId: b.id,
          bookingRef: b.ref,
          leadFirstName: b.lead.name.split(" ")[0],
          adults: b.guests.adults,
          minors: b.guests.minors,
          mode: b.mode,
          balanceDue: b.money.balanceDue,
          balanceStatus: b.money.balanceStatus,
          state: b.state,
          ticketVersion: b.ticket?.version ?? 1,
          checkedInAt: b.boardedAt,
          channel: b.channel,
        })),
      });
    }
  }
  return out.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/* ---------- The adapter ---------- */

export const mockApi: OxpApi = {
  mode: "mock",

  auth: {
    async passwordLogin(email, password) {
      const acct = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
      if (!acct || password !== DEMO_PASSWORD) {
        await wait(null, 500);
        return fail(401, "ERR-AUTH-INVALID_CREDENTIALS", "That email and password do not match a demo account.");
      }
      load();
      return wait<T.Session>({
        accessToken: `mock.${acct.user.roles[0].toLowerCase()}.${acct.user.id}`,
        expiresAt: new Date(Date.now() + 12 * 3600000).toISOString(),
        user: acct.user,
      }, 600);
    },
    async requestOtp(phone) {
      return wait({ sentTo: phone.replace(/\d(?=\d{3})/g, "•"), resendInSec: 30 });
    },
    async verifyOtp(phone, code) {
      if (code !== "123456") return fail(422, "ERR-AUTH-OTP_INVALID", "That code is not right. Demo code is 123456.");
      const trav = DEMO_ACCOUNTS.find((a) => a.user.roles.includes("TRAVELLER"))!;
      return wait<T.Session>({ accessToken: "mock.traveller.otp", expiresAt: new Date(Date.now() + 3600000).toISOString(), user: { ...trav.user, phone } });
    },
    async logout() {
      return wait(undefined, 100);
    },
  },

  catalogue: {
    async hubs() {
      const d = load();
      return wait({ hubs: d.hubs, categories: d.categories });
    },
    async listings(q = {}) {
      const d = load();
      const text = q.text?.toLowerCase().trim();
      const data = d.listings
        .filter((l) => l.status === "PUBLISHED")
        .filter((l) => !q.hubId || l.hubId === q.hubId)
        .filter((l) => !q.category || l.category === q.category)
        .filter((l) => !text || `${l.title} ${l.tagline} ${l.vendorName}`.toLowerCase().includes(text))
        .map(({ id, slug, title, hubId, category, vendorName, durationMin, privatePrice, sharedPricePerSeat, rating, reviewCount, tagline, badges, maxGuests }) => ({ id, slug, title, hubId, category, vendorName, durationMin, privatePrice, sharedPricePerSeat, rating, reviewCount, tagline, badges, maxGuests }));
      return wait({ data, nextCursor: null });
    },
    async listing(slug) {
      const l = load().listings.find((x) => x.slug === slug);
      if (!l) return fail(404, "ERR-CAT-NOT_FOUND", "This experience is not available.");
      return wait<T.ListingDetail>(l);
    },
    async slots(listingId, date) {
      const l = load().listings.find((x) => x.id === listingId);
      if (!l) return fail(404, "ERR-CAT-NOT_FOUND", "Listing not found");
      return wait<T.SlotsResponse>({ listingId, date, timezone: "Asia/Kolkata", slots: l.slotTimes.map((t) => slotFor(l, date, t)) });
    },
  },

  booking: {
    async createHold(req) {
      const d = load();
      const { listingId, date, time } = parseSlotId(req.slotId);
      const l = d.listings.find((x) => x.id === listingId)!;
      const slot = slotFor(l, date, time);
      const guests = req.adults + req.minors;
      if (guests < 1 || guests > l.maxGuests) return fail(422, "ERR-VAL-GUESTS", `Choose between 1 and ${l.maxGuests} guests.`);
      if (req.mode === "PRIVATE" && !slot.private.available) return fail(409, "ERR-INV-SOLD_OUT", "This slot just sold out for private bookings.");
      if (req.mode === "SHARED" && (!slot.shared.available || slot.shared.seatsLeft < guests)) return fail(409, "ERR-INV-SOLD_OUT", `Only ${slot.shared.seatsLeft} seats are left in this slot.`);
      const value = req.mode === "PRIVATE" ? l.privatePrice! : l.sharedPricePerSeat! * guests;
      const hub = d.hubs.find((h) => h.id === l.hubId)!;
      const user = getSession()?.user;
      const v = d.vendors.find((x) => x.id === l.vendor.id)!;
      const ref = newRef(hub.code);
      const id = `bkg_${Date.now().toString(36)}`;
      const holdExpiresAt = new Date(Date.now() + 10 * 60000).toISOString();
      const asset = d.assets.find((a) => a.id === l.assetIds[0])!;
      d.bookings.push({
        id, ref, state: "HELD", version: 1, channel: "WEB", createdAt: nowIso(), holdExpiresAt,
        listing: { id: l.id, slug: l.slug, title: l.title, durationMin: l.durationMin, category: l.category },
        hubId: l.hubId, mode: req.mode,
        slot: { id: req.slotId, startsAt: slot.startsAt, endsAt: slot.endsAt, boardingPoint: l.boardingPoint, assetName: asset.name },
        vendor: { id: v.id, tradeName: v.tradeName, hostPhone: v.hostPhone },
        guests: { adults: req.adults, minors: req.minors },
        lead: { name: user?.name ?? "", phone: user?.phone ?? "" },
        money: { value, plan: "ADVANCE", paidOnline: 0, balanceDue: value, balanceStatus: "DUE", refunded: 0, commissionBps: l.commissionBps },
        rescheduleCount: 0, actions: [], timeline: [], travellerId: user?.id,
      });
      save();
      const adv = advanceDue(value, l.commissionBps);
      return wait<T.HoldResponse>({
        bookingId: id, ref, state: "HELD", holdExpiresAt, value,
        plans: [
          { plan: "ADVANCE", dueNow: adv, balanceAtVenue: value - adv },
          { plan: "FULL", dueNow: value, balanceAtVenue: 0 },
        ],
        cancellationPolicy: l.cancellationPolicy,
      }, 700);
    },
    async releaseHold(id) {
      const b = findBooking(id);
      b.state = "EXPIRED";
      save();
      return wait(undefined);
    },
    async checkout(id, req) {
      const b = findBooking(id);
      if (b.state !== "HELD" && b.state !== "PAYMENT_PENDING") return fail(409, "ERR-BKG-STATE", "This hold has expired. Please pick the slot again.");
      if (!req.waiverAccepted) return fail(422, "ERR-VAL-WAIVER", "Please accept the safety terms.");
      const l = load().listings.find((x) => x.id === b.listing.id)!;
      const dueNow = req.plan === "FULL" ? b.money.value : advanceDue(b.money.value, l.commissionBps);
      b.state = "PAYMENT_PENDING";
      b.lead = { name: req.lead.name, phone: req.lead.phone, email: req.lead.email };
      b.money.plan = req.plan;
      save();
      return wait<T.CheckoutResponse>({
        bookingId: id, state: "PAYMENT_PENDING", holdExpiresAt: b.holdExpiresAt!,
        payment: { provider: "RAZORPAY", keyId: "rzp_test_mock", orderId: `order_${id}`, amount: dueNow, currency: "INR", prefill: { contact: req.lead.phone, email: req.lead.email, name: req.lead.name } },
      });
    },
    async verifyPayment(req) {
      const id = req.orderId.replace("order_", "");
      const b = findBooking(id);
      const l = load().listings.find((x) => x.id === b.listing.id)!;
      const paid = b.money.plan === "FULL" ? b.money.value : advanceDue(b.money.value, l.commissionBps);
      b.state = "CONFIRMED";
      b.money.paidOnline = paid;
      b.money.balanceDue = b.money.value - paid;
      b.money.balanceStatus = b.money.balanceDue > 0 ? "DUE" : "NONE";
      b.ticket = { version: 1, status: "ACTIVE", token: `OXP1.${b.ref}.v1.${Date.now().toString(36)}` };
      b.holdExpiresAt = undefined;
      load().vendorAlerts.unshift({ id: `al_${Date.now()}`, kind: "NEW_BOOKING", title: `New booking: ${b.listing.title}`, body: `${b.lead.name.split(" ")[0]} · ${b.mode === "PRIVATE" ? "Private" : "Shared"} · ${b.guests.adults + b.guests.minors} guests`, at: nowIso(), acknowledged: false });
      save();
      return wait({ verified: true, bookingState: "CONFIRMED" as T.BookingState }, 1200);
    },
    async get(idOrRef) {
      return wait(present(findBooking(idOrRef)));
    },
    async mine() {
      const u = requireRole("TRAVELLER");
      const data = load().bookings.filter((b) => b.travellerId === u.id && !["HELD", "EXPIRED", "PAYMENT_PENDING"].includes(b.state)).map(present);
      data.sort((a, b) => a.slot.startsAt.localeCompare(b.slot.startsAt));
      return wait({ data, nextCursor: null });
    },
    async cancelQuote(id) {
      const b = findBooking(id);
      const q = quoteRule(b.money.paidOnline, b.money.value, hoursUntil(b.slot.startsAt));
      return wait<T.CancelQuote>({ ...q, quoteId: `cq_${b.id}`, expiresAt: new Date(Date.now() + 10 * 60000).toISOString() });
    },
    async cancel(id, _quoteId, _reason) {
      void _quoteId; void _reason;
      const b = findBooking(id);
      const q = quoteRule(b.money.paidOnline, b.money.value, hoursUntil(b.slot.startsAt));
      b.state = "REFUND_PENDING";
      b.money.refunded = q.refund;
      b.money.balanceDue = 0;
      b.money.balanceStatus = "NONE";
      if (b.ticket) b.ticket.status = "VOID";
      b.version++;
      save();
      return wait({ state: b.state, refund: { amount: q.refund, status: "CREATED" } }, 800);
    },
    async rescheduleQuote(id, newSlotId) {
      const b = findBooking(id);
      const { listingId, date, time } = parseSlotId(newSlotId);
      const l = load().listings.find((x) => x.id === listingId)!;
      const slot = slotFor(l, date, time);
      const newValue = b.mode === "PRIVATE" ? slot.private.price : slot.shared.pricePerSeat * (b.guests.adults + b.guests.minors);
      const diff = newValue - b.money.value;
      return wait<T.RescheduleQuote>({ quoteId: `rq_${newSlotId}`, newSlotId, newValue, difference: diff, effect: diff > 0 ? "PAY_DIFFERENCE" : diff < 0 ? "BALANCE_REDUCED" : "NO_CHANGE", refund: 0 });
    },
    async reschedule(id, quoteId) {
      const b = findBooking(id);
      const newSlotId = quoteId.replace("rq_", "");
      const { listingId, date, time } = parseSlotId(newSlotId);
      const l = load().listings.find((x) => x.id === listingId)!;
      const slot = slotFor(l, date, time);
      b.slot = { ...b.slot, id: newSlotId, startsAt: slot.startsAt, endsAt: slot.endsAt };
      b.rescheduleCount++;
      b.version++;
      if (b.ticket) b.ticket = { version: b.ticket.version + 1, status: "ACTIVE", token: `OXP1.${b.ref}.v${b.ticket.version + 1}.${Date.now().toString(36)}` };
      save();
      return wait(present(b), 800);
    },
    async vendorCancellationDecision(id, decision) {
      const b = findBooking(id);
      if (decision === "REFUND") {
        b.state = "REFUND_PENDING";
        b.money.refunded = b.money.paidOnline;
        if (b.ticket) b.ticket.status = "VOID";
      } else {
        const sub = b.vendorCancellation?.substitute;
        const l = load().listings.find((x) => x.id === "lst_sunset")!;
        b.state = "CONFIRMED";
        b.listing = { id: l.id, slug: l.slug, title: l.title, durationMin: l.durationMin, category: l.category };
        b.vendor = { id: "ven_punnamada", tradeName: "Punnamada Heritage Shikara", hostPhone: "+91 98470 12345" };
        if (sub) b.slot = { ...b.slot, id: `lst_sunset~${sub.startsAt.slice(0, 10)}~1630`, startsAt: sub.startsAt, endsAt: addMinutes(sub.startsAt, 120), boardingPoint: l.boardingPoint, assetName: "Kayal Rani" };
        b.vendorCancellation = undefined;
        if (b.ticket) b.ticket = { version: b.ticket.version + 1, status: "ACTIVE", token: `OXP1.${b.ref}.v${b.ticket.version + 1}.sub` };
      }
      b.version++;
      save();
      return wait(present(b), 700);
    },
    async review(id, rating, text) {
      const b = findBooking(id);
      b.review = { rating, text };
      save();
      return wait(undefined);
    },
  },

  support: {
    async tickets() {
      const u = getSession()?.user;
      return wait({ data: load().tickets.filter((t) => t.openedBy === u?.name), nextCursor: null });
    },
    async createTicket(req) {
      const u = getSession()?.user;
      const t: T.SupportTicket = { id: `T-${1205 + load().tickets.length}`, subject: req.subject, bookingRef: req.bookingRef, category: req.category, priority: req.category === "SAFETY" ? "P1" : "P2", status: "OPEN", openedBy: u?.name ?? "Guest", createdAt: nowIso(), slaDueAt: addMinutes(nowIso(), 12 * 60), messages: [{ from: u?.name ?? "Guest", at: nowIso(), text: req.message }] };
      load().tickets.unshift(t);
      save();
      return wait(t);
    },
    async enquiry() {
      return wait({ id: `enq_${Date.now().toString(36)}` }, 700);
    },
    async privacy() {
      const d = load();
      const u = getSession()?.user;
      return wait<T.PrivacyCentre>({
        noticeVersion: "pn-2027-01",
        consents: d.consents,
        requests: d.travellerPrivacyRequests,
        dataHeld: [
          { label: "Name", value: u?.name ?? "" },
          { label: "Phone", value: u?.phone ?? "" },
          { label: "Email", value: u?.email ?? "" },
          { label: "Bookings", value: `${d.bookings.filter((b) => b.travellerId === u?.id).length} bookings since ${istToday(-40)}` },
          { label: "Payment data", value: "Held by Razorpay. OXP stores only the payment reference." },
        ],
      });
    },
    async withdrawConsent(purpose) {
      const c = load().consents.find((x) => x.purpose === purpose);
      if (c) c.granted = !c.granted;
      save();
      return wait(undefined);
    },
    async privacyRequest(type) {
      load().travellerPrivacyRequests.unshift({ id: `tpr_${Date.now()}`, type, status: "OPEN", createdAt: nowIso() });
      save();
      return wait(undefined);
    },
  },

  vendor: {
    async profile() {
      const u = requireRole("VENDOR_");
      const { hostPhone: _h, ...p } = load().vendors.find((v) => v.id === u.vendorId)!;
      void _h;
      return wait<T.VendorProfile>(p);
    },
    async today() {
      const u = requireRole("VENDOR_");
      const d = load();
      const date = istToday();
      const slots = vendorSlotsForDay(u.vendorId!, date);
      const entries = slots.flatMap((s) => s.entries);
      return wait<T.VendorToday>({
        date,
        dayConfirmed: d.confirmedDays.includes(date),
        weather: { summary: "29°C, light breeze, 20% chance of rain after 17:00", alert: "IMD yellow alert for Alappuzha district on Thursday" },
        slots,
        alerts: d.vendorAlerts,
        stats: {
          bookings: entries.length,
          guests: entries.reduce((s, e) => s + e.adults + e.minors, 0),
          balanceToCollect: entries.filter((e) => e.balanceStatus === "DUE").reduce((s, e) => s + e.balanceDue, 0),
          boarded: entries.filter((e) => e.checkedInAt).reduce((s, e) => s + e.adults + e.minors, 0),
        },
      });
    },
    async acknowledgeAlert(id) {
      const a = load().vendorAlerts.find((x) => x.id === id);
      if (a) a.acknowledged = true;
      save();
      return wait(undefined, 100);
    },
    async calendar(from, to) {
      const u = requireRole("VENDOR_");
      const d = load();
      const days: T.CalendarDay[] = [];
      for (let i = 0; i < 60; i++) {
        const date = istToday(i - 3);
        if (date < from || date > to) continue;
        const listings = d.listings.filter((l) => l.vendor.id === u.vendorId);
        const slots = listings.flatMap((l) =>
          l.slotTimes.map((time) => {
            const s = slotFor(l, date, time);
            const booked = l.maxGuests - s.shared.seatsLeft;
            return { slotId: s.slotId, time, listingTitle: l.title, assetName: d.assets.find((a) => a.id === l.assetIds[0])!.name, booked: s.private.reason === "PRIVATE_BOOKED" ? l.maxGuests : booked, capacity: l.maxGuests, status: s.status };
          }),
        );
        days.push({ date, confirmed: d.confirmedDays.includes(date), slots: slots.sort((a, b) => a.time.localeCompare(b.time)) });
      }
      return wait(days);
    },
    async confirmDay(date) {
      requireRole("VENDOR_OWNER");
      const d = load();
      if (!d.confirmedDays.includes(date)) d.confirmedDays.push(date);
      save();
      return wait(undefined);
    },
    async blockSlot(slotId, block) {
      requireRole("VENDOR_OWNER");
      const d = load();
      d.blockedSlots = d.blockedSlots.filter((s) => s !== slotId);
      if (block) d.blockedSlots.push(slotId);
      save();
      return wait(undefined);
    },
    async manifest(slotId) {
      const u = requireRole("VENDOR_");
      const { date } = parseSlotId(slotId);
      const s = vendorSlotsForDay(u.vendorId!, date).find((x) => x.slotId === slotId);
      if (!s) return fail(404, "ERR-VEN-SLOT", "Slot not found");
      return wait(s!);
    },
    async checkin(token) {
      requireRole("VENDOR_");
      const d = load();
      const ref = token.includes("OXP-") ? token.match(/OXP-[A-Z]{3}-[A-Z0-9]{6}/)?.[0] : undefined;
      const b = d.bookings.find((x) => x.ref === ref);
      if (!b) return wait<T.CheckinResult>({ result: "REJECTED", reason: "UNKNOWN_TOKEN" }, 500);
      if (b.boardedAt) return wait<T.CheckinResult>({ result: "DUPLICATE", bookingRef: b.ref, firstScan: { at: b.boardedAt, deviceLabel: "Biju's Redmi Note 12" } }, 500);
      if (["CANCELLED", "REFUNDED", "REFUND_PENDING", "VENDOR_CANCELLED"].includes(b.state)) return wait<T.CheckinResult>({ result: "REJECTED", bookingRef: b.ref, reason: "CANCELLED" }, 500);
      if (b.slot.startsAt.slice(0, 10) !== istToday()) return wait<T.CheckinResult>({ result: "REJECTED", bookingRef: b.ref, reason: "OUTSIDE_WINDOW" }, 500);
      b.state = "BOARDED";
      b.boardedAt = nowIso();
      save();
      return wait<T.CheckinResult>({ result: "ACCEPTED", bookingRef: b.ref, bookingId: b.id, guests: b.guests.adults + b.guests.minors, balanceDue: b.money.balanceDue, leadFirstName: b.lead.name.split(" ")[0], listingTitle: b.listing.title }, 600);
    },
    async recordBalance(bookingId, status) {
      const b = findBooking(bookingId);
      b.money.balanceStatus = status;
      save();
      return wait(undefined);
    },
    async markNoShow(bookingId) {
      const b = findBooking(bookingId);
      b.state = "NO_SHOW";
      save();
      return wait(undefined);
    },
    async cancelSlot(slotId) {
      requireRole("VENDOR_OWNER");
      const d = load();
      const affected = d.bookings.filter((b) => b.slot.id === slotId && b.state === "CONFIRMED");
      affected.forEach((b) => {
        b.state = "VENDOR_CANCELLED";
        b.vendorCancellation = { reason: "BREAKDOWN", note: "The operator cancelled this slot." };
      });
      if (!d.blockedSlots.includes(slotId)) d.blockedSlots.push(slotId);
      save();
      return wait({ affectedBookings: affected.length, penalty: affected.reduce((s, b) => s + Math.round(b.money.value * 0.1), 0) });
    },
    async assets() {
      const u = requireRole("VENDOR_");
      return wait<T.Asset[]>(load().assets.filter((a) => a.vendorId === u.vendorId));
    },
    async listings() {
      const u = requireRole("VENDOR_");
      const d = load();
      const extra: T.VendorListing = { id: "lst_moonlight", slug: "moonlight-shikara", title: "Moonlight Shikara", status: "PENDING_REVIEW", privatePrice: 280000, assetIds: ["ast_nila"], slotTimes: ["19:00"], bookings30d: 0, rating: 0 };
      const rows = d.listings.filter((l) => l.vendor.id === u.vendorId).map<T.VendorListing>((l) => ({
        id: l.id, slug: l.slug, title: l.title, status: l.status, privatePrice: l.privatePrice, sharedPricePerSeat: l.sharedPricePerSeat,
        assetIds: l.assetIds, slotTimes: l.slotTimes, bookings30d: d.bookings.filter((b) => b.listing.id === l.id).length * 3 + 11, rating: l.rating,
      }));
      return wait([...rows, extra]);
    },
    async requestPriceChange() {
      return wait(undefined, 500);
    },
    async ledger() {
      const u = requireRole("VENDOR_OWNER");
      const d = load();
      const vendor = d.vendors.find((v) => v.id === u.vendorId)!;
      const lines: T.LedgerLine[] = [];
      const done = d.bookings.filter((b) => b.vendor.id === u.vendorId && ["COMPLETED", "SETTLED", "BOARDED", "NO_SHOW"].includes(b.state));
      for (const b of done) {
        const s = vendorSplit(b.money.value, b.money.paidOnline, b.money.commissionBps, !!vendor.gstin);
        const status: T.LedgerLine["status"] = b.state === "SETTLED" ? "PAID" : b.state === "COMPLETED" ? "ELIGIBLE" : "PENDING";
        const date = b.slot.startsAt.slice(0, 10);
        lines.push(
          { id: `${b.id}_c`, date, bookingRef: b.ref, type: "BOOKING_SHARE", description: `${b.listing.title}, ${b.guests.adults + b.guests.minors} guests, paid online`, amount: b.money.paidOnline, status },
          { id: `${b.id}_m`, date, bookingRef: b.ref, type: "COMMISSION", description: `OXP commission ${b.money.commissionBps / 100}%`, amount: -s.commission, status },
          { id: `${b.id}_g`, date, bookingRef: b.ref, type: "GST_ON_COMMISSION", description: "GST 18% on commission", amount: -s.gst, status },
          { id: `${b.id}_t`, date, bookingRef: b.ref, type: "TCS", description: "TCS 0.5% (GSTR-8)", amount: -s.tcs, status },
          { id: `${b.id}_d`, date, bookingRef: b.ref, type: "TDS", description: "TDS 0.1% (194-O)", amount: -s.tds, status },
        );
      }
      lines.push(...d.ledgerExtra);
      lines.sort((a, b) => b.date.localeCompare(a.date));
      const sum = (st: T.LedgerLine["status"]) => lines.filter((l) => l.status === st).reduce((s, l) => s + l.amount, 0);
      const collected = done.filter((b) => b.money.balanceStatus.startsWith("COLLECTED")).reduce((s, b) => s + b.money.balanceDue, 0);
      const nextWed = (() => { for (let i = 1; i <= 7; i++) { const dt = new Date(istToday(i)); if (dt.getUTCDay() === 3) return istToday(i); } return istToday(7); })();
      return wait<T.VendorLedger>({
        balance: { pending: sum("PENDING"), eligible: sum("ELIGIBLE"), onHold: sum("ON_HOLD"), paidThisMonth: d.vendorPayouts.slice(0, 2).reduce((s, p) => s + p.amount, 0) },
        nextPayout: { date: nextWed, estimated: sum("ELIGIBLE") },
        lines,
        payouts: d.vendorPayouts,
        collectedAtVenue30d: collected,
      });
    },
    async documents() {
      requireRole("VENDOR_OWNER");
      return wait(load().vendorDocuments);
    },
    async staff() {
      requireRole("VENDOR_OWNER");
      return wait(load().vendorStaff);
    },
    async addStaff(name, phone) {
      load().vendorStaff.push({ id: `stf_${Date.now()}`, name, phone, role: "VENDOR_STAFF", assets: [], lastActive: nowIso(), devices: [] });
      save();
      return wait(undefined);
    },
  },

  admin: {
    async dashboard() {
      requireRole("STAFF_");
      const d = load();
      const days = Array.from({ length: 14 }, (_, i) => {
        const date = istToday(i - 13);
        const h = hash(date);
        const bookings = 38 + (h % 27) + Math.round(i * 1.6);
        return { date, bookings, gmv: bookings * (210000 + (h % 90000)) };
      });
      const today = d.bookings.filter((b) => b.slot.startsAt.startsWith(istToday()));
      const hubBoard = d.hubs.map((h) => {
        const hb = today.filter((b) => b.hubId === h.id);
        return { hubId: h.id, name: h.name, slotsToday: h.id === "hub_alp" ? 34 : 21, booked: hb.reduce((s, b) => s + b.guests.adults + b.guests.minors, 0) + (h.id === "hub_alp" ? 96 : 58), boarded: hb.filter((b) => b.boardedAt).reduce((s, b) => s + b.guests.adults + b.guests.minors, 0) + (h.id === "hub_alp" ? 41 : 22), exceptions: h.id === "hub_alp" ? 2 : 1 };
      });
      const gmv14 = days.reduce((s, x) => s + x.gmv, 0);
      return wait<T.AdminDashboard>({
        period: "Last 14 days",
        kpis: [
          { label: "Gross booking value", value: `₹${(gmv14 / 10000000).toFixed(2)} L`, change: 12.4, hint: "vs previous 14 days" },
          { label: "Bookings", value: days.reduce((s, x) => s + x.bookings, 0).toLocaleString("en-IN"), change: 8.1, hint: "confirmed + completed" },
          { label: "Checkout conversion", value: "61.8%", change: 3.2, hint: "hold to paid" },
          { label: "Boarded on time", value: "93.5%", change: -0.6, hint: "of confirmed guests" },
          { label: "Refund rate", value: "4.1%", change: -1.1, hint: "of bookings" },
          { label: "OXP net revenue", value: `₹${((gmv14 * 0.17) / 10000000).toFixed(2)} L`, change: 10.7, hint: "commission after gateway fees" },
        ],
        bookingsByDay: days,
        categoryMix: [
          { category: "SHIKARA", share: 46 },
          { category: "KAYAK", share: 21 },
          { category: "EBIKE", share: 18 },
          { category: "HOUSEBOAT_DAY", share: 9 },
          { category: "CANOE", share: 6 },
        ],
        hubs: hubBoard,
        queues: [
          { label: "Verification queue", count: d.verification.filter((v) => v.status !== "VERIFIED").length, href: "/admin/verification", urgent: 1 },
          { label: "Open tickets and disputes", count: d.tickets.filter((t) => t.status !== "RESOLVED").length, href: "/admin/tickets", urgent: d.tickets.filter((t) => t.priority === "P1" && t.status !== "RESOLVED").length },
          { label: "Refunds awaiting approval", count: d.refunds.filter((r) => r.status === "PENDING_APPROVAL").length, href: "/admin/finance/refunds" },
          { label: "Failed notifications", count: d.notifications.filter((n) => n.status === "FAILED").length, href: "/admin/notifications" },
          { label: "Privacy requests", count: d.privacyRequests.filter((p) => p.status !== "CLOSED").length, href: "/admin/privacy" },
        ],
        topListings: [
          { title: "Sunset Shikara Cruise", vendor: "Punnamada Heritage Shikara", bookings: 142, rating: 4.8 },
          { title: "Kuttanad Sunrise Kayak", vendor: "Kuttanad Kayak Co.", bookings: 118, rating: 4.9 },
          { title: "Fort Kochi Heritage E-Bike Tour", vendor: "Fort Kochi E-Ride", bookings: 97, rating: 4.8 },
          { title: "Village Canal Morning Shikara", vendor: "Punnamada Heritage Shikara", bookings: 61, rating: 4.9 },
          { title: "Vembanad Houseboat Day Cruise", vendor: "Vembanad Lake Cruises", bookings: 23, rating: 4.7 },
        ],
      });
    },
    async verification() {
      requireRole("STAFF_");
      return wait(load().verification);
    },
    async decideVerification(id, decision) {
      const v = load().verification.find((x) => x.id === id);
      if (v) v.status = decision === "APPROVE" ? "VERIFIED" : "RETURNED";
      save();
      return wait(undefined);
    },
    async categories() {
      return wait(load().categories);
    },
    async commissionRules() {
      requireRole("STAFF_");
      return wait(load().commissionRules);
    },
    async policy() {
      requireRole("STAFF_");
      const l = load().listings[0];
      return wait({ ...l.cancellationPolicy, effectiveFrom: istToday(-30), history: [{ version: "2027-01", from: istToday(-30) }, { version: "2026-10", from: istToday(-120) }] });
    },
    async live(hubId) {
      requireRole("STAFF_");
      const d = load();
      const hub = d.hubs.find((h) => h.id === hubId) ?? d.hubs[0];
      const date = istToday();
      const nowH = new Date(Date.now() + 5.5 * 3600000).getUTCHours() + new Date().getUTCMinutes() / 60;
      const slots: T.LiveBoardSlot[] = [];
      for (const l of d.listings.filter((x) => x.hubId === hub.id)) {
        for (const time of l.slotTimes) {
          const slotId = `${l.id}~${date}~${time.replace(":", "")}`;
          const bk = d.bookings.filter((b) => b.slot.id === slotId && !["CANCELLED", "REFUNDED", "REFUND_PENDING", "HELD", "EXPIRED", "PAYMENT_PENDING"].includes(b.state));
          const h = hash(slotId);
          const extra = bk.length ? 0 : h % 6;
          const booked = bk.reduce((s, b) => s + b.guests.adults + b.guests.minors, 0) + extra;
          const start = Number(time.slice(0, 2)) + Number(time.slice(3)) / 60;
          const end = start + l.durationMin / 60;
          const status: T.LiveBoardSlot["status"] = d.blockedSlots.includes(slotId) ? "STOPPED" : nowH > end ? "DONE" : nowH >= start ? "IN_PROGRESS" : nowH >= start - 1 ? "BOARDING" : "UPCOMING";
          const boarded = bk.filter((b) => b.boardedAt).reduce((s, b) => s + b.guests.adults + b.guests.minors, 0) + (status === "DONE" || status === "IN_PROGRESS" ? extra : 0);
          const noShows = bk.filter((b) => b.state === "NO_SHOW").reduce((s, b) => s + b.guests.adults + b.guests.minors, 0);
          const vendorConfirmed = l.vendor.id === "ven_punnamada" ? d.confirmedDays.includes(date) : h % 4 !== 0;
          slots.push({
            slotId, time, listingTitle: l.title, vendor: l.vendorName, assetName: bk[0]?.slot.assetName ?? d.assets.find((a) => a.id === l.assetIds[0])!.name,
            vendorConfirmed, booked, boarded, noShows, status,
            exception: noShows ? `${noShows} no-show, guest disputing (T-1195)` : !vendorConfirmed && booked ? "Vendor has not confirmed the day" : bk.some((b) => b.money.balanceStatus === "DUE" && b.boardedAt) ? "Balance status missing" : undefined,
          });
        }
      }
      slots.sort((a, b) => a.time.localeCompare(b.time));
      return wait<T.LiveBoard>({
        hubId: hub.id, hubName: hub.name, refreshedAt: nowIso(),
        weather: hub.id === "hub_alp" ? { summary: "Partly cloudy, 29°C", windKmh: 14, rainMm: 0.4, alert: "IMD yellow alert for Thursday" } : { summary: "Humid, 31°C", windKmh: 9, rainMm: 0 },
        totals: {
          slots: slots.length,
          booked: slots.reduce((s, x) => s + x.booked, 0),
          boarded: slots.reduce((s, x) => s + x.boarded, 0),
          noShows: slots.reduce((s, x) => s + x.noShows, 0),
          exceptions: slots.filter((s) => s.exception).length,
          unconfirmedVendors: new Set(slots.filter((s) => !s.vendorConfirmed).map((s) => s.vendor)).size,
        },
        slots,
        incidents: d.incidents,
      });
    },
    async weatherStopPreview(req) {
      const d = load();
      const affected = d.bookings.filter((b) => b.hubId === req.hubId && b.state === "CONFIRMED" && b.slot.startsAt.slice(11, 16) >= req.from && b.slot.startsAt.slice(11, 16) <= req.to && b.slot.startsAt.startsWith(istToday()));
      const boarded = d.bookings.filter((b) => b.hubId === req.hubId && b.state === "BOARDED" && b.slot.startsAt.startsWith(istToday())).length;
      return wait<T.WeatherStopPreview>({
        previewToken: `wsp_${Date.now()}`,
        affectedBookings: affected.length,
        excludedBoarded: boarded,
        startingWithin30Min: affected.filter((b) => hoursUntil(b.slot.startsAt) < 0.5 && hoursUntil(b.slot.startsAt) > 0).length,
        guests: affected.reduce((s, b) => s + b.guests.adults + b.guests.minors, 0),
        refundTotal: affected.reduce((s, b) => s + b.money.paidOnline, 0),
        bookings: affected.map((b) => ({ ref: b.ref, listing: b.listing.title, time: b.slot.startsAt.slice(11, 16), guests: b.guests.adults + b.guests.minors, lead: b.lead.name })),
      }, 600);
    },
    async weatherStop(req) {
      const d = load();
      const p = await mockApi.admin.weatherStopPreview({ hubId: req.hubId, from: "00:00", to: "23:59", assets: "ALL" });
      for (const r of p.bookings) {
        const b = d.bookings.find((x) => x.ref === r.ref)!;
        b.state = "VENDOR_CANCELLED";
        b.vendorCancellation = { reason: req.reason, note: req.note };
        if (!d.blockedSlots.includes(b.slot.id)) d.blockedSlots.push(b.slot.id);
      }
      save();
      return wait({ affectedBookings: p.affectedBookings, excludedBoarded: p.excludedBoarded });
    },
    async bookings(query, state) {
      requireRole("STAFF_");
      const qq = query?.toLowerCase().trim();
      const rows = load().bookings
        .filter((b) => !["HELD", "EXPIRED"].includes(b.state))
        .filter((b) => !state || b.state === state)
        .filter((b) => !qq || `${b.ref} ${b.lead.name} ${b.listing.title} ${b.vendor.tradeName} ${b.lead.phone}`.toLowerCase().includes(qq))
        .map<T.AdminBookingRow>((b) => ({
          id: b.id, ref: b.ref, listing: b.listing.title, vendor: b.vendor.tradeName, hubId: b.hubId, startsAt: b.slot.startsAt, lead: b.lead.name,
          phoneMasked: b.lead.phone.replace(/(\d{2})\d+(\d{3})$/, "$1•••••$2"), guests: b.guests.adults + b.guests.minors, value: b.money.value,
          paidOnline: b.money.paidOnline, state: b.state, channel: b.channel,
        }))
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
      return wait({ data: rows, nextCursor: null });
    },
    async tickets() {
      requireRole("STAFF_");
      return wait({ data: load().tickets, nextCursor: null });
    },
    async resolveTicket(id, outcome, note) {
      const t = load().tickets.find((x) => x.id === id);
      if (t) {
        t.status = "RESOLVED";
        t.messages.push({ from: "OXP Support", at: nowIso(), text: `${outcome === "UPHELD" ? "Dispute upheld" : outcome === "REJECTED" ? "Dispute rejected" : "Resolved"}: ${note}` });
      }
      save();
      return wait(undefined);
    },
    async reconciliation(date) {
      requireRole("STAFF_");
      const d = load();
      const h = hash(date);
      const mism: T.ReconciliationDay["mismatches"] = date === istToday(-1)
        ? [
            { id: "mm_1", kind: "AMOUNT", reference: "pay_Q9z8y7Lm", bookingRef: "OXP-COK-R2D7HU", oxpAmount: 285000, gatewayAmount: 283500, note: "Gateway fee higher than estimate (international card)" },
            { id: "mm_2", kind: "MISSING_IN_SETTLEMENT", reference: "pay_R1a2b3Cd", bookingRef: "OXP-ALP-E6N9CF", oxpAmount: 72000, note: "Captured but not in T+1 settlement file. Usually appears next day" },
            { id: "mm_3", kind: "DUPLICATE", reference: "pay_S7t8u9Vw", bookingRef: "OXP-ALP-G8M3TD", gatewayAmount: 108000, note: "Late duplicate payment on an expired hold. Auto-refund queued" },
          ]
        : [];
      return wait<T.ReconciliationDay>({
        date,
        status: d.reconClosed.includes(date) ? "RECONCILED" : "OPEN",
        totals: { payments: 5200000 + (h % 1800000), refunds: 210000 + (h % 90000), settled: 4890000 + (h % 1700000), fees: 118000 + (h % 30000) },
        matched: 64 + (h % 30),
        mismatches: mism,
      });
    },
    async closeReconciliation(date) {
      load().reconClosed.push(date);
      save();
      return wait(undefined);
    },
    async payoutRuns() {
      requireRole("STAFF_");
      return wait(load().payoutRuns);
    },
    async createPayoutRun(periodStart, periodEnd) {
      const run: T.PayoutRun = {
        id: `run_${50 + load().payoutRuns.length - 1}`, periodStart, periodEnd, status: "DRAFT", vendors: 6, total: 10893500, maker: getSession()?.user.name ?? "Finance", createdAt: nowIso(),
        lines: [
          { vendor: "Punnamada Heritage Shikara", bookings: 24, gross: 3480000, deductions: 1421200, net: 2058800, status: "ON_HOLD", holdReasons: ["CHECKIN_UNSYNCED on 1 booking"] },
          { vendor: "Kuttanad Kayak Co.", bookings: 31, gross: 3720000, deductions: 980400, net: 2739600, status: "READY" },
          { vendor: "Fort Kochi E-Ride", bookings: 33, gross: 4410000, deductions: 1046700, net: 3363300, status: "READY" },
          { vendor: "Vembanad Lake Cruises", bookings: 3, gross: 2850000, deductions: 862000, net: 1988000, status: "ON_HOLD", holdReasons: ["DISPUTED: OXP-COK-R2D7HU"] },
          { vendor: "Marari Country Canoes", bookings: 7, gross: 630000, deductions: 165000, net: 465000, status: "READY" },
          { vendor: "Mattancherry Pedal Tours", bookings: 5, gross: 700000, deductions: 421200, net: 278800, status: "READY" },
        ],
      };
      load().payoutRuns.unshift(run);
      save();
      return wait(run, 900);
    },
    async submitPayoutRun(id) {
      const r = load().payoutRuns.find((x) => x.id === id);
      if (r) r.status = "SUBMITTED";
      save();
      return wait(undefined);
    },
    async approvePayoutRun(id) {
      const r = load().payoutRuns.find((x) => x.id === id);
      if (r) {
        r.status = "APPROVED";
        r.checker = "Joseph Antony (Finance)";
      }
      save();
      return wait(undefined);
    },
    async refunds() {
      requireRole("STAFF_");
      return wait(load().refunds);
    },
    async decideRefund(id, approve) {
      const r = load().refunds.find((x) => x.id === id);
      if (r) r.status = approve ? "APPROVED" : "REJECTED";
      save();
      return wait(undefined);
    },
    async taxReports() {
      requireRole("STAFF_");
      return wait(load().taxReports);
    },
    async generateReport(type) {
      const r = load().taxReports.find((x) => x.type === type);
      if (r) {
        r.status = "GENERATED";
        r.generatedAt = nowIso();
      }
      save();
      return wait(undefined, 900);
    },
    async affiliates() {
      requireRole("STAFF_");
      return wait(load().affiliates);
    },
    async notifications() {
      requireRole("STAFF_");
      return wait(load().notifications);
    },
    async resendNotification(id, channel) {
      const d = load();
      const n = d.notifications.find((x) => x.id === id);
      if (n) d.notifications.unshift({ ...n, id: `nt_${Date.now()}`, channel, status: "SENT", at: nowIso(), error: undefined });
      save();
      return wait(undefined);
    },
    async users() {
      requireRole("STAFF_");
      return wait(load().staffUsers);
    },
    async privacyRequests() {
      requireRole("STAFF_");
      return wait(load().privacyRequests);
    },
    async advancePrivacyRequest(id) {
      const p = load().privacyRequests.find((x) => x.id === id);
      if (p) p.status = p.status === "OPEN" ? "IN_PROGRESS" : "CLOSED";
      save();
      return wait(undefined);
    },
    async incidents() {
      return wait(load().incidents);
    },
  },

  partner: {
    async dashboard() {
      requireRole("AFFILIATE");
      const d = load();
      const months = [-5, -4, -3, -2, -1, 0].map((o) => {
        const dt = new Date();
        dt.setDate(1);
        dt.setMonth(dt.getMonth() + o);
        const label = dt.toLocaleString("en-IN", { month: "short" });
        const h = hash(label);
        const scans = o === 0 ? 96 : 60 + (h % 140) + (o + 5) * 12;
        const bookings = Math.round(scans * (0.09 + (h % 5) / 100));
        return { month: label, scans, bookings, earned: bookings * 12000 + (h % 9000) };
      });
      const pending = d.referrals.filter((r) => r.status === "PENDING").reduce((s, r) => s + r.fee, 0);
      const earned = d.referrals.filter((r) => r.status === "EARNED").reduce((s, r) => s + r.fee, 0);
      const paid = d.referrals.filter((r) => r.status === "PAID").reduce((s, r) => s + r.fee, 0);
      const scans = d.standees.reduce((s, x) => s + x.scans30d, 0);
      const bookings = d.standees.reduce((s, x) => s + x.bookings30d, 0);
      return wait<T.PartnerDashboard>({
        affiliateName: "Lakeview Homestay",
        month: months[5].month,
        totals: { scans, bookings, conversion: bookings / scans, pending, earned, paid },
        byMonth: months,
        byStandee: d.standees.map((s) => ({ label: s.label, scans: s.scans30d, bookings: s.bookings30d, earned: s.bookings30d * 12500 })),
        nextPayout: { date: d.statements[0].invoiceDueBy ? istToday(Math.max(1, 10 - new Date().getDate())) : istToday(20), amount: d.statements[0].net, threshold: 50000, invoiceNeeded: d.statements[0].status === "INVOICE_NEEDED" },
      });
    },
    async referrals() {
      requireRole("AFFILIATE");
      return wait({ data: load().referrals, nextCursor: null });
    },
    async standees() {
      requireRole("AFFILIATE");
      return wait(load().standees);
    },
    async toggleStandee(id) {
      const s = load().standees.find((x) => x.id === id);
      if (s) s.status = s.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
      save();
      return wait(undefined);
    },
    async statements() {
      requireRole("AFFILIATE");
      return wait(load().statements);
    },
    async uploadInvoice(id) {
      const s = load().statements.find((x) => x.id === id);
      if (s) s.status = "INVOICE_RECEIVED";
      save();
      return wait(undefined, 800);
    },
    async profile() {
      requireRole("AFFILIATE");
      return wait<T.PartnerProfile>({
        id: "aff_lakeview", businessName: "Lakeview Homestay", type: "Homestay (6 rooms)", contactName: "Priya Joseph", phone: "+91 98950 55667", email: "oxp.affiliate@gmail.com",
        gstin: "32ABCPJ1234K1Z7", pan: "ABCPJ1234K", bank: "Federal Bank ••5521", address: "Near Punnamada Finishing Point, Alappuzha 688006", hubId: "hub_alp",
        staffPhones: ["+91 98950 55667", "+91 97460 12098"],
      });
    },
    async assistedBooking(req) {
      const d = load();
      const { listingId } = parseSlotId(req.slotId);
      const l = d.listings.find((x) => x.id === listingId)!;
      const hub = d.hubs.find((h) => h.id === l.hubId)!;
      const ref = newRef(hub.code);
      d.referrals.unshift({ bookingRef: `${ref.slice(0, 10)}****`, listing: l.title, date: req.slotId.split("~")[1], standee: "Assisted booking", value: req.mode === "PRIVATE" ? l.privatePrice! : l.sharedPricePerSeat! * (req.adults + req.minors), status: "PENDING", fee: 0 });
      save();
      return wait({ ref, paymentLinkSentTo: req.guestPhone.replace(/\d(?=\d{3})/g, "•"), holdExpiresAt: new Date(Date.now() + 10 * 60000).toISOString() }, 800);
    },
    async dispute() {
      return wait(undefined, 600);
    },
  },
};
