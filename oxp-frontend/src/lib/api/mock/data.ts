/**
 * Kerala demo data for the mock adapter. All dates are relative to "today" (IST) so the demo
 * always looks current. Names, phones and places are illustrative; no real customer data.
 */
import type * as T from "../types";
import { addMinutes, at, istToday } from "./time";
import { advanceDue, vendorSplit } from "./rules";

export interface Vendor extends T.VendorProfile {
  hostPhone: string;
}

export interface MockDb {
  seededOn: string;
  hubs: T.Hub[];
  categories: T.Category[];
  vendors: Vendor[];
  listings: (T.ListingDetail & { slotTimes: string[]; assetIds: string[]; commissionBps: number; status: T.VendorListing["status"] })[];
  assets: (T.Asset & { vendorId: string })[];
  bookings: (T.Booking & { travellerId?: string })[];
  blockedSlots: string[];
  confirmedDays: string[];
  vendorAlerts: T.VendorAlert[];
  vendorDocuments: T.VendorDocument[];
  vendorStaff: T.StaffMember[];
  vendorPayouts: T.VendorLedger["payouts"];
  ledgerExtra: T.LedgerLine[];
  tickets: T.SupportTicket[];
  verification: T.VerificationItem[];
  commissionRules: T.CommissionRule[];
  payoutRuns: T.PayoutRun[];
  refunds: T.RefundRequest[];
  notifications: T.NotificationRow[];
  staffUsers: T.StaffUser[];
  privacyRequests: T.PrivacyRequestRow[];
  incidents: T.Incident[];
  affiliates: T.AffiliateRow[];
  standees: T.Standee[];
  referrals: T.Referral[];
  statements: T.PartnerStatement[];
  consents: T.PrivacyCentre["consents"];
  travellerPrivacyRequests: T.PrivacyCentre["requests"];
  reconClosed: string[];
  taxReports: T.TaxReport[];
}

const POLICY: T.CancellationPolicy = {
  version: "2027-01",
  bands: [
    { from: "48h", label: "More than 48 hours before start", fee: "Only the payment gateway fee" },
    { from: "24h", label: "24 to 48 hours before start", fee: "25% of booking value" },
    { from: "0h", label: "Less than 24 hours, or no-show", fee: "30% of booking value" },
  ],
  freeRescheduleHours: 24,
};

const ALP_JETTY: T.BoardingPoint = { label: "Finishing Point Jetty, Punnamada", lat: 9.5113, lng: 76.3436, directions: "Enter via the Punnamada Lake road; look for the OXP marigold flag at jetty 3." };
const KUTTANAD: T.BoardingPoint = { label: "Kainakary Boat Landing", lat: 9.4794, lng: 76.3681, directions: "15 min by autorickshaw from Alappuzha town. Free parking beside St. Mary's church." };
const FORT_KOCHI: T.BoardingPoint = { label: "Vasco da Gama Square, Fort Kochi", lat: 9.9671, lng: 76.2422, directions: "Meet at the e-bike stand opposite the Chinese fishing nets." };
const MATTANCHERRY: T.BoardingPoint = { label: "Jew Town Road, Mattancherry", lat: 9.9575, lng: 76.2597, directions: "Opposite the Paradesi Synagogue clock tower." };
const MARARI: T.BoardingPoint = { label: "Marari Village Canal Point", lat: 9.6006, lng: 76.2981, directions: "Near Mararikulam railway gate; canoe shed with OXP sign." };
const KUMARAKOM: T.BoardingPoint = { label: "Kumarakom Boat Jetty", lat: 9.6175, lng: 76.4301, directions: "Main jetty beside KTDC; houseboat Kayal Pearl, berth 2." };

const reviews = (seed: number): T.Review[] =>
  [
    { author: "Divya R.", rating: 5, date: istToday(-6 - seed), text: "Our boatman Biju knew every bird by name. Calm water, sunset over the paddy fields. Worth every rupee." },
    { author: "Tom H. (UK)", rating: 5, date: istToday(-14 - seed), text: "Easy booking, the QR ticket worked even with no signal at the jetty. Lovely trip." },
    { author: "Sreejith K.", rating: 4, date: istToday(-22 - seed), text: "Good value for a private boat for the family. Started 10 minutes late, otherwise perfect." },
  ];

export function buildSeed(): MockDb {
  const hubs: T.Hub[] = [
    { id: "hub_alp", code: "ALP", name: "Alappuzha", district: "Alappuzha", active: true },
    { id: "hub_cok", code: "COK", name: "Kochi", district: "Ernakulam", active: true },
  ];
  const categories: T.Category[] = [
    { code: "SHIKARA", name: "Shikara rides", nameMl: "ശിക്കാര", instantBookable: true },
    { code: "KAYAK", name: "Kayaking", nameMl: "കയാക്കിംഗ്", instantBookable: true },
    { code: "EBIKE", name: "E-bike tours", nameMl: "ഇ-ബൈക്ക്", instantBookable: true },
    { code: "CANOE", name: "Country canoe", nameMl: "വള്ളം", instantBookable: true },
    { code: "HOUSEBOAT_DAY", name: "Houseboat day cruise", nameMl: "ഹൗസ്ബോട്ട്", instantBookable: true },
  ];
  const vendors: Vendor[] = [
    { id: "ven_punnamada", tradeName: "Punnamada Heritage Shikara", legalName: "Punnamada Heritage Tourism LLP", hubId: "hub_alp", ownerName: "Rajan Thomas", gstin: "32AAKFP4821L1ZQ", pan: "AAKFP4821L", bank: "South Indian Bank ••4471", rating: 4.8, status: "VERIFIED", hostPhone: "+91 98470 12345" },
    { id: "ven_kuttanad", tradeName: "Kuttanad Kayak Co.", legalName: "Kuttanad Kayak Company", hubId: "hub_alp", ownerName: "Sanju Mathew", gstin: "32BBMPM7712K1Z5", pan: "BBMPM7712K", bank: "Federal Bank ••2093", rating: 4.9, status: "VERIFIED", hostPhone: "+91 94470 66120" },
    { id: "ven_marari", tradeName: "Marari Country Canoes", legalName: "K. Suresh Babu", hubId: "hub_alp", ownerName: "Suresh Babu", pan: "CQRPB3349D", bank: "Canara Bank ••8812", rating: 4.7, status: "VERIFIED", hostPhone: "+91 97456 30021" },
    { id: "ven_fortkochi", tradeName: "Fort Kochi E-Ride", legalName: "Fort Kochi E-Ride Pvt Ltd", hubId: "hub_cok", ownerName: "Ayesha Rahman", gstin: "32AADCF9012M1Z2", pan: "AADCF9012M", bank: "HDFC Bank ••3310", rating: 4.8, status: "VERIFIED", hostPhone: "+91 98950 44110" },
    { id: "ven_mattancherry", tradeName: "Mattancherry Pedal Tours", legalName: "Joseph Varghese", hubId: "hub_cok", ownerName: "Joseph Varghese", pan: "AXJPV5521R", bank: "State Bank of India ••0921", rating: 4.6, status: "VERIFIED", hostPhone: "+91 99610 22331" },
    { id: "ven_vembanad", tradeName: "Vembanad Lake Cruises", legalName: "Vembanad Lake Cruises Pvt Ltd", hubId: "hub_cok", ownerName: "Hari Menon", gstin: "32AAHCV6630P1Z9", pan: "AAHCV6630P", bank: "ICICI Bank ••7724", rating: 4.7, status: "VERIFIED", hostPhone: "+91 94461 88990" },
  ];

  const assets: MockDb["assets"] = [
    { id: "ast_kayalrani", vendorId: "ven_punnamada", name: "Kayal Rani", type: "SHIKARA", seats: 10, registrationNo: "KIV/ALP/SHK/1182", status: "ACTIVE", insuranceExpiry: istToday(210), photoTone: "#5B1A8C" },
    { id: "ast_swanlake", vendorId: "ven_punnamada", name: "Swan Lake", type: "SHIKARA", seats: 8, registrationNo: "KIV/ALP/SHK/1183", status: "ACTIVE", insuranceExpiry: istToday(18), photoTone: "#0B5C6B" },
    { id: "ast_nila", vendorId: "ven_punnamada", name: "Nila", type: "SHIKARA", seats: 6, registrationNo: "KIV/ALP/SHK/1240", status: "PENDING_REVIEW", insuranceExpiry: istToday(340), photoTone: "#F2A900" },
    { id: "ast_kk_fleet", vendorId: "ven_kuttanad", name: "Sit-on-top fleet (8)", type: "KAYAK", seats: 8, registrationNo: "KK/ALP/K-08", status: "ACTIVE", insuranceExpiry: istToday(160), photoTone: "#0B5C6B" },
    { id: "ast_mc_vallam", vendorId: "ven_marari", name: "Chundan Vallam 2", type: "CANOE", seats: 6, registrationNo: "KIV/ALP/CN/0451", status: "ACTIVE", insuranceExpiry: istToday(90), photoTone: "#17663A" },
    { id: "ast_fke_fleet", vendorId: "ven_fortkochi", name: "E-bike fleet A (12)", type: "EBIKE", seats: 12, registrationNo: "FKE/A-12", status: "ACTIVE", insuranceExpiry: istToday(120), photoTone: "#3D0066" },
    { id: "ast_mpt_fleet", vendorId: "ven_mattancherry", name: "Pedal + e-assist (8)", type: "EBIKE", seats: 8, registrationNo: "MPT/08", status: "ACTIVE", insuranceExpiry: istToday(75), photoTone: "#7A4B00" },
    { id: "ast_kayalpearl", vendorId: "ven_vembanad", name: "Kayal Pearl", type: "HOUSEBOAT_DAY", seats: 12, registrationNo: "KIV/KTM/HB/0091", status: "ACTIVE", insuranceExpiry: istToday(200), photoTone: "#24003D" },
  ];

  const L = (o: Omit<MockDb["listings"][number], "cancellationPolicy" | "reviews" | "status"> & { status?: MockDb["listings"][number]["status"] }): MockDb["listings"][number] => ({
    cancellationPolicy: POLICY,
    reviews: reviews(o.rating > 4.75 ? 0 : 3),
    status: "PUBLISHED",
    ...o,
  });

  const listings: MockDb["listings"] = [
    L({
      id: "lst_sunset", slug: "sunset-shikara-cruise", title: "Sunset Shikara Cruise", hubId: "hub_alp", category: "SHIKARA",
      vendorName: "Punnamada Heritage Shikara", durationMin: 120, privatePrice: 240000, sharedPricePerSeat: 65000, rating: 4.8, reviewCount: 412,
      tagline: "Golden hour on Punnamada Lake and the Kuttanad canals", badges: ["Bestseller", "Private or shared"], maxGuests: 10,
      description: "Glide out of Punnamada as the sun drops behind the coconut palms. Your shikara threads through narrow Kuttanad canals past toddy shops, duck farms and paddy fields below sea level, then returns across the open lake for the sunset.",
      highlights: ["Paddy fields below sea level", "Village life on the canal banks", "Sunset over Punnamada Lake", "Cushioned seats and a canopy"],
      included: ["Licensed boatman", "Life jackets for all guests", "Bottled water", "Hot chai and banana fritters on board"],
      notIncluded: ["Meals", "Hotel pick-up"],
      safety: ["Life jackets are mandatory and provided", "Boat registered with the Kerala Inland Vessels authority", "No trips in IMD orange or red alerts"],
      boardingPoint: ALP_JETTY, vendor: { id: "ven_punnamada", tradeName: "Punnamada Heritage Shikara", since: 2011, verified: true },
      slotTimes: ["07:00", "10:00", "14:00", "16:30"], assetIds: ["ast_kayalrani", "ast_swanlake"], commissionBps: 2000, minGuestsShared: 4,
    }),
    L({
      id: "lst_morning", slug: "village-canal-morning-shikara", title: "Village Canal Morning Shikara", hubId: "hub_alp", category: "SHIKARA",
      vendorName: "Punnamada Heritage Shikara", durationMin: 180, privatePrice: 320000, sharedPricePerSeat: 80000, rating: 4.9, reviewCount: 188,
      tagline: "Three slow hours through Kainakary's narrow canals", badges: ["Birdwatching"], maxGuests: 8,
      description: "An early start for kingfishers, purple herons and the morning bustle of the backwaters. Stop at a canal-side home for appam and stew, then drift back through the lotus channels.",
      highlights: ["Early birdwatching", "Breakfast stop at a canal-side home", "Lotus channels of Kainakary"],
      included: ["Licensed boatman", "Life jackets", "Kerala breakfast (appam, stew, chai)"], notIncluded: ["Hotel pick-up"],
      safety: ["Life jackets mandatory", "Registered vessel", "Weather-checked every morning at 05:30"],
      boardingPoint: ALP_JETTY, vendor: { id: "ven_punnamada", tradeName: "Punnamada Heritage Shikara", since: 2011, verified: true },
      slotTimes: ["06:30", "09:30"], assetIds: ["ast_swanlake"], commissionBps: 2000,
    }),
    L({
      id: "lst_kayak", slug: "kuttanad-sunrise-kayak", title: "Kuttanad Sunrise Kayak", hubId: "hub_alp", category: "KAYAK",
      vendorName: "Kuttanad Kayak Co.", durationMin: 150, sharedPricePerSeat: 120000, rating: 4.9, reviewCount: 356,
      tagline: "Paddle the quiet canals before the houseboats wake", badges: ["Small group", "Beginner friendly"], maxGuests: 8,
      description: "A guided sit-on-top kayak trail through canals too narrow for houseboats. No experience needed: a 10-minute safety brief and a guide paddling beside you.",
      highlights: ["Canals too narrow for motor boats", "Guide with every group of 4", "Tea at a village shop"],
      included: ["Kayak, paddle and life jacket", "Certified guide", "Dry bag", "Tea and snacks"], notIncluded: ["Transport to start point"],
      safety: ["Guide is first-aid certified", "Max 8 guests per group", "Children 10+ with an adult"],
      boardingPoint: KUTTANAD, vendor: { id: "ven_kuttanad", tradeName: "Kuttanad Kayak Co.", since: 2016, verified: true },
      slotTimes: ["06:30", "16:00"], assetIds: ["ast_kk_fleet"], commissionBps: 1800, minGuestsShared: 2,
    }),
    L({
      id: "lst_canoe", slug: "country-canoe-village-tour", title: "Country Canoe Village Tour", hubId: "hub_alp", category: "CANOE",
      vendorName: "Marari Country Canoes", durationMin: 120, sharedPricePerSeat: 90000, privatePrice: 450000, rating: 4.7, reviewCount: 97,
      tagline: "Hand-poled canoe past coir makers and toddy tappers", badges: ["Eco friendly", "No engine"], maxGuests: 6,
      description: "A traditional wooden vallam, poled by hand, through Marari's coir villages. Watch coir being spun and meet a toddy tapper at work.",
      highlights: ["Silent, engine-free", "Coir-making demonstration", "Toddy tapper visit"],
      included: ["Boatman", "Life jackets", "Tender coconut"], notIncluded: ["Toddy (sold separately, 18+)"],
      safety: ["Life jackets mandatory", "Shallow canals, max depth 1.5 m"],
      boardingPoint: MARARI, vendor: { id: "ven_marari", tradeName: "Marari Country Canoes", since: 2019, verified: true },
      slotTimes: ["08:00", "15:30"], assetIds: ["ast_mc_vallam"], commissionBps: 1800,
    }),
    L({
      id: "lst_ebike", slug: "fort-kochi-heritage-ebike", title: "Fort Kochi Heritage E-Bike Tour", hubId: "hub_cok", category: "EBIKE",
      vendorName: "Fort Kochi E-Ride", durationMin: 180, sharedPricePerSeat: 180000, rating: 4.8, reviewCount: 274,
      tagline: "Chinese fishing nets, Dutch Palace and spice warehouses", badges: ["Bestseller", "Helmet included"], maxGuests: 12,
      description: "Cover five centuries of Kochi in one morning without breaking a sweat. Pedal-assist e-bikes, a local historian as guide, and stops for filter coffee and fresh fish at the nets.",
      highlights: ["St. Francis Church and Vasco da Gama's first grave", "Chinese fishing nets at work", "Spice warehouses of Bazaar Road", "Dutch Palace murals"],
      included: ["E-bike and helmet", "Historian guide", "Filter coffee stop", "Bottled water"], notIncluded: ["Monument entry fees (about ₹10–₹50)"],
      safety: ["Helmets mandatory", "Riders 14+", "Low-traffic route, 12 km"],
      boardingPoint: FORT_KOCHI, vendor: { id: "ven_fortkochi", tradeName: "Fort Kochi E-Ride", since: 2020, verified: true },
      slotTimes: ["07:00", "15:30"], assetIds: ["ast_fke_fleet"], commissionBps: 1500, minGuestsShared: 2,
    }),
    L({
      id: "lst_spice", slug: "mattancherry-spice-ride", title: "Mattancherry Spice Trail Ride", hubId: "hub_cok", category: "EBIKE",
      vendorName: "Mattancherry Pedal Tours", durationMin: 150, sharedPricePerSeat: 140000, rating: 4.6, reviewCount: 81,
      tagline: "Ginger warehouses, Jew Town and a spice-market tasting", badges: ["Food stop"], maxGuests: 8,
      description: "Ride through Mattancherry's spice district, see ginger being sorted in century-old godowns and taste pepper, cardamom and cloves straight from the traders.",
      highlights: ["Ginger godowns", "Paradesi Synagogue", "Spice tasting"],
      included: ["Bike or e-assist bike", "Helmet", "Spice tasting kit"], notIncluded: ["Synagogue entry"],
      safety: ["Helmets mandatory", "Riders 12+"],
      boardingPoint: MATTANCHERRY, vendor: { id: "ven_mattancherry", tradeName: "Mattancherry Pedal Tours", since: 2018, verified: true },
      slotTimes: ["08:00", "16:00"], assetIds: ["ast_mpt_fleet"], commissionBps: 1500,
    }),
    L({
      id: "lst_houseboat", slug: "vembanad-houseboat-day-cruise", title: "Vembanad Houseboat Day Cruise", hubId: "hub_cok", category: "HOUSEBOAT_DAY",
      vendorName: "Vembanad Lake Cruises", durationMin: 300, privatePrice: 950000, rating: 4.7, reviewCount: 143,
      tagline: "Private kettuvallam with a Kerala sadya lunch on board", badges: ["Private only", "Lunch included"], maxGuests: 12,
      description: "Your own kettuvallam for the day across Vembanad, Kerala's largest lake. The on-board cook serves a full banana-leaf sadya while you cross to Pathiramanal island.",
      highlights: ["Pathiramanal bird island", "Banana-leaf sadya lunch", "Whole boat for your group"],
      included: ["Crew of 3", "Lunch and evening tea", "Life jackets"], notIncluded: ["Alcohol"],
      safety: ["Registered vessel with fire safety certificate", "Life jackets mandatory"],
      boardingPoint: KUMARAKOM, vendor: { id: "ven_vembanad", tradeName: "Vembanad Lake Cruises", since: 2009, verified: true },
      slotTimes: ["10:30"], assetIds: ["ast_kayalpearl"], commissionBps: 1500,
    }),
  ];

  const L_BY = Object.fromEntries(listings.map((l) => [l.id, l]));
  const V_BY = Object.fromEntries(vendors.map((v) => [v.id, v]));

  let seq = 0;
  const mk = (o: {
    ref: string; listingId: string; day: number; time: string; mode: T.SaleMode; adults: number; minors?: number;
    state: T.BookingState; lead: [string, string]; plan?: T.PaymentPlan; travellerId?: string; affiliate?: boolean;
    asset?: string; balanceStatus?: T.BalanceStatus; boarded?: boolean; channel?: T.BookingChannel;
  }): MockDb["bookings"][number] => {
    const l = L_BY[o.listingId];
    const v = V_BY[l.vendor.id];
    const value = o.mode === "PRIVATE" ? l.privatePrice! : l.sharedPricePerSeat! * (o.adults + (o.minors ?? 0));
    const plan = o.plan ?? "ADVANCE";
    const paid = plan === "FULL" ? value : advanceDue(value, l.commissionBps);
    const startsAt = at(o.day, o.time);
    const refunded = o.state === "REFUNDED" ? paid - Math.round(paid * 0.0236) : 0;
    const assetId = o.asset ?? l.assetIds[0];
    seq++;
    return {
      id: `bkg_${seq.toString().padStart(4, "0")}`,
      ref: o.ref,
      state: o.state,
      version: 1,
      channel: o.channel ?? "WEB",
      createdAt: at(Math.min(o.day, 0) - 3 - (seq % 9), "11:2" + (seq % 10)),
      listing: { id: l.id, slug: l.slug, title: l.title, durationMin: l.durationMin, category: l.category },
      hubId: l.hubId,
      mode: o.mode,
      slot: { id: `${l.id}~${istToday(o.day)}~${o.time.replace(":", "")}`, startsAt, endsAt: addMinutes(startsAt, l.durationMin), boardingPoint: l.boardingPoint, assetName: assets.find((a) => a.id === assetId)?.name ?? "" },
      vendor: { id: v.id, tradeName: v.tradeName, hostPhone: v.hostPhone },
      guests: { adults: o.adults, minors: o.minors ?? 0 },
      lead: { name: o.lead[0], phone: o.lead[1] },
      money: {
        value, plan, paidOnline: paid, balanceDue: value - paid,
        balanceStatus: o.balanceStatus ?? (value - paid > 0 ? "DUE" : "NONE"), refunded, commissionBps: l.commissionBps,
      },
      ticket: { version: 1, status: ["CANCELLED", "REFUNDED", "REFUND_PENDING", "EXPIRED"].includes(o.state) ? "VOID" : "ACTIVE", token: `OXP1.${o.ref}.v1.${(seq * 7919).toString(36)}` },
      affiliate: o.affiliate ? { affiliateId: "aff_lakeview", locationLabel: "Reception desk standee" } : undefined,
      boardedAt: o.boarded || ["BOARDED", "COMPLETED", "SETTLED"].includes(o.state) ? addMinutes(startsAt, -8) : undefined,
      rescheduleCount: 0,
      actions: [],
      timeline: [],
      travellerId: o.travellerId,
    };
  };

  const ANAND = "usr_trav_anand";
  const anandLead: [string, string] = ["Anand Krishnan", "+91 98470 11223"];
  const bookings: MockDb["bookings"] = [
    // Anand (oxp.user) trips
    mk({ ref: "OXP-ALP-7K2Q9M", listingId: "lst_sunset", day: 2, time: "16:30", mode: "PRIVATE", adults: 4, state: "CONFIRMED", lead: anandLead, travellerId: ANAND, asset: "ast_kayalrani", affiliate: true }),
    mk({ ref: "OXP-ALP-K4M8TX", listingId: "lst_kayak", day: 3, time: "06:30", mode: "SHARED", adults: 2, state: "CONFIRMED", lead: anandLead, plan: "FULL", travellerId: ANAND }),
    mk({ ref: "OXP-ALP-Q8R2LD", listingId: "lst_canoe", day: 5, time: "15:30", mode: "SHARED", adults: 2, state: "VENDOR_CANCELLED", lead: anandLead, travellerId: ANAND }),
    mk({ ref: "OXP-COK-3HF7PA", listingId: "lst_ebike", day: -12, time: "07:00", mode: "SHARED", adults: 2, state: "COMPLETED", lead: anandLead, plan: "FULL", travellerId: ANAND, balanceStatus: "NONE" }),
    mk({ ref: "OXP-COK-9ZW4NB", listingId: "lst_houseboat", day: -40, time: "10:30", mode: "PRIVATE", adults: 6, state: "REFUNDED", lead: anandLead, travellerId: ANAND }),

    // Punnamada (oxp.vendor) today
    mk({ ref: "OXP-ALP-M3T7WA", listingId: "lst_morning", day: 0, time: "06:30", mode: "PRIVATE", adults: 3, minors: 1, state: "BOARDED", lead: ["Meenakshi Iyer", "+91 99400 21876"], asset: "ast_swanlake", balanceStatus: "COLLECTED_UPI" }),
    mk({ ref: "OXP-ALP-H2N6CE", listingId: "lst_sunset", day: 0, time: "10:00", mode: "SHARED", adults: 2, state: "BOARDED", lead: ["Sophie Laurent", "+33 6 12 34 56 78"], asset: "ast_kayalrani", balanceStatus: "COLLECTED_CASH", affiliate: true }),
    mk({ ref: "OXP-ALP-P9D4KJ", listingId: "lst_sunset", day: 0, time: "10:00", mode: "SHARED", adults: 3, state: "NO_SHOW", lead: ["Vikram Shetty", "+91 98860 44512"], asset: "ast_kayalrani" }),
    mk({ ref: "OXP-ALP-B6Y3RF", listingId: "lst_sunset", day: 0, time: "14:00", mode: "SHARED", adults: 2, minors: 1, state: "CONFIRMED", lead: ["Fathima Beevi", "+91 97440 56781"], asset: "ast_kayalrani", affiliate: true }),
    mk({ ref: "OXP-ALP-T5V8GH", listingId: "lst_sunset", day: 0, time: "14:00", mode: "SHARED", adults: 4, state: "CONFIRMED", lead: ["Arjun Pillai", "+91 90370 88123"], asset: "ast_kayalrani", plan: "FULL" }),
    mk({ ref: "OXP-ALP-W8C2NZ", listingId: "lst_sunset", day: 0, time: "16:30", mode: "PRIVATE", adults: 5, minors: 2, state: "CONFIRMED", lead: ["Lena Fischer", "+49 151 2345 6789"], asset: "ast_kayalrani" }),
    mk({ ref: "OXP-ALP-J4E9QS", listingId: "lst_sunset", day: 0, time: "16:30", mode: "PRIVATE", adults: 2, state: "CONFIRMED", lead: ["Rohan & Aisha", "+91 98200 77345"], asset: "ast_swanlake", channel: "ASSISTED" }),

    // Punnamada upcoming
    mk({ ref: "OXP-ALP-N7F3UB", listingId: "lst_sunset", day: 1, time: "16:30", mode: "PRIVATE", adults: 6, state: "CONFIRMED", lead: ["Karthik Raman", "+91 94450 12098"], asset: "ast_kayalrani", affiliate: true }),
    mk({ ref: "OXP-ALP-C2L8XD", listingId: "lst_morning", day: 1, time: "06:30", mode: "SHARED", adults: 2, state: "CONFIRMED", lead: ["Emma Wilson", "+44 7700 900123"], asset: "ast_swanlake" }),
    mk({ ref: "OXP-ALP-R5K1HV", listingId: "lst_sunset", day: 4, time: "10:00", mode: "SHARED", adults: 4, state: "CONFIRMED", lead: ["Nikhil Varma", "+91 98950 33410"], asset: "ast_kayalrani" }),
    mk({ ref: "OXP-ALP-D9G6PM", listingId: "lst_morning", day: 6, time: "09:30", mode: "PRIVATE", adults: 4, state: "CONFIRMED", lead: ["Ananya Das", "+91 98300 51200"], asset: "ast_swanlake", plan: "FULL" }),

    // Punnamada past (ledger)
    ...[-2, -3, -4, -5, -6, -8, -9, -10, -11].map((d, i) =>
      mk({ ref: `OXP-ALP-${["X3A9", "F7B2", "L1C8", "Z6D4", "Y2E7", "U8F1", "S4G9", "E5H3", "A9J6"][i]}${["QT", "MW", "KR", "PL", "VN", "BC", "HD", "GX", "RY"][i]}`, listingId: i % 3 === 0 ? "lst_morning" : "lst_sunset", day: d, time: i % 2 ? "16:30" : "10:00", mode: i % 2 ? "PRIVATE" : "SHARED", adults: 2 + (i % 4), state: d > -5 ? "COMPLETED" : "SETTLED", lead: [["Deepa Menon", "Rahul Nair", "Joyce Mathew", "Sanjay Gupta", "Kavya Reddy", "Hans Müller", "Ravi Kumar", "Lakshmi Pillai", "Ahmed Khan"][i], "+91 9" + (847000000 + i * 1373).toString()], asset: i % 2 ? "ast_kayalrani" : "ast_swanlake", balanceStatus: i % 2 ? "COLLECTED_UPI" : "COLLECTED_CASH", affiliate: i % 3 === 1 }),
    ),

    // Other vendors (admin views)
    mk({ ref: "OXP-ALP-V2K7NC", listingId: "lst_kayak", day: 0, time: "06:30", mode: "SHARED", adults: 4, state: "BOARDED", lead: ["Gautam Bose", "+91 98310 22019"], plan: "FULL" }),
    mk({ ref: "OXP-ALP-G8M3TD", listingId: "lst_kayak", day: 0, time: "16:00", mode: "SHARED", adults: 3, state: "CONFIRMED", lead: ["Isabel Costa", "+351 912 345 678"], affiliate: true }),
    mk({ ref: "OXP-ALP-K1P5WS", listingId: "lst_canoe", day: 0, time: "08:00", mode: "SHARED", adults: 2, state: "COMPLETED", lead: ["Neha Joshi", "+91 98190 66432"] }),
    mk({ ref: "OXP-ALP-Y7R4BA", listingId: "lst_canoe", day: 0, time: "15:30", mode: "PRIVATE", adults: 5, state: "CONFIRMED", lead: ["Thomas Kurian", "+91 94470 90876"] }),
    mk({ ref: "OXP-COK-F3H8QE", listingId: "lst_ebike", day: 0, time: "07:00", mode: "SHARED", adults: 6, state: "COMPLETED", lead: ["Priyanka Shah", "+91 98250 12345"], plan: "FULL" }),
    mk({ ref: "OXP-COK-M6J2LR", listingId: "lst_ebike", day: 0, time: "15:30", mode: "SHARED", adults: 4, state: "CONFIRMED", lead: ["Daniel Brooks", "+1 415 555 0142"] }),
    mk({ ref: "OXP-COK-T9W5ZK", listingId: "lst_spice", day: 0, time: "16:00", mode: "SHARED", adults: 2, state: "CONFIRMED", lead: ["Aditi Rao", "+91 99000 45678"] }),
    mk({ ref: "OXP-COK-B4X1NP", listingId: "lst_houseboat", day: 0, time: "10:30", mode: "PRIVATE", adults: 10, state: "BOARDED", lead: ["Mohanlal Family", "+91 94460 11223"] }),
    mk({ ref: "OXP-COK-R2D7HU", listingId: "lst_houseboat", day: 2, time: "10:30", mode: "PRIVATE", adults: 8, state: "DISPUTED", lead: ["Sunita Agarwal", "+91 98110 99887"] }),
    mk({ ref: "OXP-ALP-E6N9CF", listingId: "lst_kayak", day: -1, time: "16:00", mode: "SHARED", adults: 2, state: "REFUND_PENDING", lead: ["Harish Iyengar", "+91 98450 32109"] }),
    mk({ ref: "OXP-COK-P8S3VM", listingId: "lst_spice", day: 1, time: "08:00", mode: "SHARED", adults: 3, state: "PAYMENT_PENDING", lead: ["Clara Jensen", "+45 20 12 34 56"] }),
  ];

  // Anand's completed trip and refunded trip details
  const anandCancelled = bookings.find((b) => b.ref === "OXP-ALP-Q8R2LD")!;
  anandCancelled.vendorCancellation = {
    reason: "WEATHER",
    note: "IMD yellow alert for heavy rain over Marari on that afternoon. The canoe trip is stopped for your safety.",
    substitute: { listingTitle: "Sunset Shikara Cruise (shared, covered boat)", startsAt: at(5, "16:30"), vendor: "Punnamada Heritage Shikara" },
  };
  const disputed = bookings.find((b) => b.ref === "OXP-COK-R2D7HU")!;
  disputed.state = "DISPUTED";

  const vendorAlerts: T.VendorAlert[] = [
    { id: "al_1", kind: "NEW_BOOKING", title: "New booking: Sunset Shikara, tomorrow 16:30", body: "Karthik R. · Private · 6 guests · Balance ₹1,680 at jetty", at: at(0, "08:12"), acknowledged: false },
    { id: "al_2", kind: "NEW_BOOKING", title: "Assisted booking by OXP hub desk", body: "Rohan & Aisha · Private · today 16:30 on Swan Lake", at: at(0, "07:41"), acknowledged: false },
    { id: "al_3", kind: "WEATHER", title: "IMD yellow alert for Alappuzha, Thursday", body: "Hub ops will confirm by 06:00 if afternoon slots continue.", at: at(0, "06:05"), acknowledged: true },
    { id: "al_4", kind: "PAYOUT", title: "Payout of ₹18,412 sent", body: "UTR SIBL0000248193 · credited to South Indian Bank ••4471", at: at(-4, "11:30"), acknowledged: true },
  ];

  const vendorDocuments: T.VendorDocument[] = [
    { id: "doc_1", type: "GST", label: "GST registration certificate", status: "VERIFIED" },
    { id: "doc_2", type: "PAN", label: "PAN card (LLP)", status: "VERIFIED" },
    { id: "doc_3", type: "KIV_REG", label: "Kerala Inland Vessels registration, Kayal Rani", status: "VERIFIED", expiresOn: istToday(410) },
    { id: "doc_4", type: "KIV_REG", label: "Kerala Inland Vessels registration, Swan Lake", status: "VERIFIED", expiresOn: istToday(395) },
    { id: "doc_5", type: "INSURANCE", label: "Passenger insurance, Swan Lake", status: "EXPIRING", expiresOn: istToday(18), note: "Upload the renewed policy before it expires or Swan Lake slots will pause." },
    { id: "doc_6", type: "KIV_REG", label: "Kerala Inland Vessels registration, Nila", status: "PENDING", note: "Uploaded 2 days ago. Verification team reviews within 2 working days." },
    { id: "doc_7", type: "LICENCE", label: "Boat driver licence, Biju Kumar", status: "VERIFIED", expiresOn: istToday(800) },
    { id: "doc_8", type: "AGREEMENT", label: "OXP vendor agreement (e-signed)", status: "VERIFIED" },
  ];

  const vendorStaff: T.StaffMember[] = [
    { id: "stf_rajan", name: "Rajan Thomas", phone: "+91 98470 12345", role: "VENDOR_OWNER", assets: ["Kayal Rani", "Swan Lake", "Nila"], lastActive: at(0, "08:15"), devices: [{ id: "dev_7f2", label: "Rajan's Samsung A54", lastSeen: at(0, "08:15"), leadDevice: true }] },
    { id: "stf_biju", name: "Biju Kumar", phone: "+91 94471 22880", role: "VENDOR_STAFF", assets: ["Kayal Rani"], lastActive: at(0, "10:04"), devices: [{ id: "dev_a91", label: "Biju's Redmi Note 12", lastSeen: at(0, "10:04"), leadDevice: false }] },
    { id: "stf_saji", name: "Saji P.", phone: "+91 97455 61203", role: "VENDOR_STAFF", assets: ["Swan Lake"], lastActive: at(-1, "18:40"), devices: [{ id: "dev_c33", label: "Jetty desk tablet", lastSeen: at(-1, "18:40"), leadDevice: false }] },
  ];

  const vendorPayouts: T.VendorLedger["payouts"] = [
    { id: "po_1", date: istToday(-4), amount: 1841200, utr: "SIBL0000248193", status: "PAID" },
    { id: "po_2", date: istToday(-11), amount: 2266500, utr: "SIBL0000239950", status: "PAID" },
    { id: "po_3", date: istToday(-18), amount: 1598000, utr: "SIBL0000231004", status: "PAID" },
    { id: "po_4", date: istToday(-25), amount: 2730400, utr: "SIBL0000222871", status: "PAID" },
  ];

  const ledgerExtra: T.LedgerLine[] = [
    { id: "le_pen", date: istToday(-9), bookingRef: "OXP-ALP-U8F1BC", type: "ADJUSTMENT", description: "Gateway fee refund adjustment (support ticket #T-1182)", amount: -4200, status: "PAID" },
    { id: "le_hold", date: istToday(-2), bookingRef: "OXP-ALP-X3A9QT", type: "BOOKING_SHARE", description: "Held: check-in synced late from offline device", amount: 31200, status: "ON_HOLD", holdReason: "CHECKIN_UNSYNCED" },
  ];

  const tickets: T.SupportTicket[] = [
    { id: "T-1204", subject: "Houseboat lunch not served as described", bookingRef: "OXP-COK-R2D7HU", category: "DISPUTE", priority: "P1", status: "AWAITING_VENDOR", openedBy: "Sunita Agarwal", createdAt: at(0, "09:10"), slaDueAt: at(1, "09:10"), messages: [{ from: "Sunita Agarwal", at: at(0, "09:10"), text: "We paid for a sadya lunch but were given packed sandwiches. Requesting partial refund." }, { from: "OXP Support", at: at(0, "09:40"), text: "Requested evidence from Vembanad Lake Cruises. 24 h timer started." }] },
    { id: "T-1203", subject: "Refund not received after cancellation", bookingRef: "OXP-ALP-E6N9CF", category: "PAYMENT", priority: "P2", status: "OPEN", openedBy: "Harish Iyengar", createdAt: at(0, "07:55"), slaDueAt: at(0, "19:55"), messages: [{ from: "Harish Iyengar", at: at(0, "07:55"), text: "Cancelled yesterday, still showing refund pending." }] },
    { id: "T-1199", subject: "Life jacket size for 6-year-old?", bookingRef: "OXP-ALP-B6Y3RF", category: "SAFETY", priority: "P3", status: "AWAITING_GUEST", openedBy: "Fathima Beevi", createdAt: at(-1, "18:20"), slaDueAt: at(1, "18:20"), messages: [{ from: "Fathima Beevi", at: at(-1, "18:20"), text: "Do you have child-size life jackets?" }, { from: "OXP Support", at: at(-1, "19:02"), text: "Yes, Punnamada carries 4 child jackets on Kayal Rani. Anything else?" }] },
    { id: "T-1195", subject: "Could not scan QR, boatman marked no-show", bookingRef: "OXP-ALP-P9D4KJ", category: "DISPUTE", priority: "P1", status: "OPEN", openedBy: "Vikram Shetty", createdAt: at(0, "11:02"), slaDueAt: at(0, "23:02"), messages: [{ from: "Vikram Shetty", at: at(0, "11:02"), text: "We reached the jetty at 10:12 but the boat had left. Marked no-show." }] },
    { id: "T-1188", subject: "Invoice with GSTIN needed", bookingRef: "OXP-COK-3HF7PA", category: "OTHER", priority: "P3", status: "RESOLVED", openedBy: "Anand Krishnan", createdAt: at(-10, "13:00"), slaDueAt: at(-8, "13:00"), messages: [{ from: "Anand Krishnan", at: at(-10, "13:00"), text: "Please add my company GSTIN to the invoice." }, { from: "OXP Support", at: at(-10, "15:30"), text: "Done. Updated invoice is in your trip page." }] },
  ];

  const verification: T.VerificationItem[] = [
    { id: "ver_1", kind: "VENDOR", name: "Kumarakom Kettuvallam Co.", hubId: "hub_cok", submittedAt: at(-2, "14:22"), status: "SUBMITTED", contact: "Binu George · +91 94470 ••••21", summary: "2 houseboats, day cruises, Kumarakom", documents: [{ label: "GST certificate", status: "OK" }, { label: "PAN", status: "OK" }, { label: "KIV registration ×2", status: "UNCHECKED" }, { label: "Fire safety certificate", status: "EXPIRED", expiresOn: istToday(-12) }, { label: "Bank proof", status: "OK" }] },
    { id: "ver_2", kind: "AFFILIATE", name: "Backwater Bliss Hostel", hubId: "hub_alp", submittedAt: at(-1, "10:05"), status: "SUBMITTED", contact: "Neethu S. · +91 98950 ••••88", summary: "Hostel, 42 beds, near Alappuzha beach", documents: [{ label: "PAN", status: "OK" }, { label: "Trade licence", status: "UNCHECKED" }, { label: "Bank proof", status: "UNCHECKED" }] },
    { id: "ver_3", kind: "LISTING", name: "Punnamada: Moonlight Shikara (new listing)", hubId: "hub_alp", submittedAt: at(-1, "16:40"), status: "IN_REVIEW", contact: "Rajan Thomas", summary: "Private only, 19:00 slot, ₹2,800, asset Nila", documents: [{ label: "Night navigation permit", status: "MISSING" }, { label: "Asset Nila KIV registration", status: "UNCHECKED" }] },
    { id: "ver_4", kind: "VENDOR", name: "Cherai Paddle Club", hubId: "hub_cok", submittedAt: at(-4, "09:12"), status: "RETURNED", contact: "Akhil Raj · +91 97440 ••••90", summary: "Stand-up paddle and kayak, Cherai beach", documents: [{ label: "GST certificate", status: "OK" }, { label: "Instructor certification", status: "MISSING" }] },
    { id: "ver_5", kind: "AFFILIATE", name: "Spice Route Cafe", hubId: "hub_cok", submittedAt: at(0, "08:47"), status: "SUBMITTED", contact: "Fiona D'Souza · +91 99460 ••••12", summary: "Cafe on Princess Street, Fort Kochi", documents: [{ label: "PAN", status: "OK" }, { label: "FSSAI licence", status: "OK" }, { label: "Bank proof", status: "OK" }] },
  ];

  const commissionRules: T.CommissionRule[] = [
    { id: "cr_1", scope: "Category default", category: "SHIKARA", rateBps: 2000, priority: 1, active: true },
    { id: "cr_2", scope: "Category default", category: "KAYAK", rateBps: 1800, priority: 1, active: true },
    { id: "cr_3", scope: "Category default", category: "CANOE", rateBps: 1800, priority: 1, active: true },
    { id: "cr_4", scope: "Category default", category: "EBIKE", rateBps: 1500, priority: 1, active: true },
    { id: "cr_5", scope: "Category default", category: "HOUSEBOAT_DAY", rateBps: 1500, priority: 1, active: true },
    { id: "cr_6", scope: "Vendor + category", category: "SHIKARA", vendor: "Punnamada Heritage Shikara", rateBps: 1800, priority: 3, active: true },
    { id: "cr_7", scope: "Category + dates (launch offer)", category: "KAYAK", from: istToday(-30), to: istToday(45), rateBps: 1200, priority: 2, active: true },
  ];

  const payoutRuns: T.PayoutRun[] = [
    {
      id: "run_49", periodStart: istToday(-15), periodEnd: istToday(-9), status: "PAID", vendors: 6, total: 11284000, maker: "Joseph (Finance)", checker: "Meera Nair", createdAt: at(-4, "10:00"),
      lines: [
        { vendor: "Punnamada Heritage Shikara", bookings: 21, gross: 3120000, deductions: 1278800, net: 1841200, status: "PAID" },
        { vendor: "Kuttanad Kayak Co.", bookings: 34, gross: 4080000, deductions: 1102000, net: 2978000, status: "PAID" },
        { vendor: "Fort Kochi E-Ride", bookings: 29, gross: 3890000, deductions: 934000, net: 2956000, status: "PAID" },
        { vendor: "Vembanad Lake Cruises", bookings: 4, gross: 3800000, deductions: 1146000, net: 2654000, status: "PAID" },
        { vendor: "Marari Country Canoes", bookings: 9, gross: 810000, deductions: 211000, net: 599000, status: "PAID" },
        { vendor: "Mattancherry Pedal Tours", bookings: 6, gross: 840000, deductions: 584200, net: 255800, status: "PAID" },
      ],
    },
  ];

  const refunds: T.RefundRequest[] = [
    { id: "rf_1", bookingRef: "OXP-COK-R2D7HU", guest: "Sunita Agarwal", amount: 300000, reason: "Lunch not served as listed; partial refund outside policy", requestedBy: "Support · Anjali", bearer: "VENDOR", status: "PENDING_APPROVAL", createdAt: at(0, "10:15") },
    { id: "rf_2", bookingRef: "OXP-ALP-P9D4KJ", guest: "Vikram Shetty", amount: 58500, reason: "Boat left 4 min early per jetty CCTV; waive no-show fee", requestedBy: "Hub ops · Arun", bearer: "VENDOR", status: "PENDING_APPROVAL", createdAt: at(0, "12:30") },
    { id: "rf_3", bookingRef: "OXP-ALP-U8F1BC", guest: "Hans Müller", amount: 4200, reason: "Duplicate gateway fee charged", requestedBy: "Support · Anjali", bearer: "OXP", status: "PROCESSED", createdAt: at(-9, "15:00") },
  ];

  const notifications: T.NotificationRow[] = [
    { id: "nt_1", event: "NTF-04 Ticket issued", channel: "WHATSAPP", recipient: "+91 98470 ••223", bookingRef: "OXP-ALP-7K2Q9M", status: "READ", at: at(-1, "19:02") },
    { id: "nt_2", event: "NTF-10 Vendor booking alert", channel: "WHATSAPP", recipient: "+91 98470 ••345", bookingRef: "OXP-ALP-N7F3UB", status: "DELIVERED", at: at(0, "08:12") },
    { id: "nt_3", event: "NTF-06 Weather cancellation", channel: "WHATSAPP", recipient: "+91 98470 ••223", bookingRef: "OXP-ALP-Q8R2LD", status: "FAILED", at: at(0, "06:20"), error: "131026 Recipient not on WhatsApp" },
    { id: "nt_4", event: "NTF-06 Weather cancellation", channel: "SMS", recipient: "+91 98470 ••223", bookingRef: "OXP-ALP-Q8R2LD", status: "FALLBACK", at: at(0, "06:21") },
    { id: "nt_5", event: "NTF-07 Reminder 2 h", channel: "WHATSAPP", recipient: "+49 151 ••6789", bookingRef: "OXP-ALP-W8C2NZ", status: "SENT", at: at(0, "14:30") },
    { id: "nt_6", event: "NTF-02 OTP", channel: "SMS", recipient: "+45 20 ••3456", status: "DELIVERED", at: at(0, "09:44") },
    { id: "nt_7", event: "NTF-15 Payout sent", channel: "EMAIL", recipient: "accounts@fortkochi-eride.in", status: "DELIVERED", at: at(-4, "11:32") },
    { id: "nt_8", event: "NTF-04 Ticket issued", channel: "WHATSAPP", recipient: "+1 415 ••0142", bookingRef: "OXP-COK-M6J2LR", status: "FAILED", at: at(-1, "21:10"), error: "Template paused by Meta (quality rating low)" },
  ];

  const staffUsers: T.StaffUser[] = [
    { id: "su_1", name: "Meera Nair", email: "oxp.admin@gmail.com", role: "STAFF_SUPER", hubs: ["ALP", "COK"], totp: true, lastLogin: at(0, "08:00"), status: "ACTIVE" },
    { id: "su_2", name: "Arun Prakash", email: "arun.p@oxp.in", role: "STAFF_HUBOPS", hubs: ["ALP"], totp: true, lastLogin: at(0, "05:52"), status: "ACTIVE" },
    { id: "su_3", name: "Anjali Varghese", email: "anjali.v@oxp.in", role: "STAFF_SUPPORT", hubs: ["ALP", "COK"], totp: true, lastLogin: at(0, "08:31"), status: "ACTIVE" },
    { id: "su_4", name: "Joseph Antony", email: "joseph.a@oxp.in", role: "STAFF_FINANCE", hubs: [], totp: true, lastLogin: at(-1, "17:20"), status: "ACTIVE" },
    { id: "su_5", name: "Reshma K.", email: "reshma.k@oxp.in", role: "STAFF_VERIFY", hubs: ["ALP", "COK"], totp: false, lastLogin: at(-3, "12:05"), status: "ACTIVE" },
    { id: "su_6", name: "Nithin Das", email: "nithin.d@oxp.in", role: "STAFF_HUBOPS", hubs: ["COK"], totp: true, lastLogin: at(-40, "09:00"), status: "DISABLED" },
  ];

  const privacyRequests: T.PrivacyRequestRow[] = [
    { id: "pr_1", requester: "Hans Müller", phoneMasked: "+49 160 ••••221", type: "ERASURE", status: "OPEN", createdAt: at(-2, "10:00"), dueAt: at(28, "10:00") },
    { id: "pr_2", requester: "Kavya Reddy", phoneMasked: "+91 98490 ••••77", type: "ACCESS", status: "IN_PROGRESS", createdAt: at(-5, "16:30"), dueAt: at(25, "16:30") },
    { id: "pr_3", requester: "Ravi Kumar", phoneMasked: "+91 94470 ••••12", type: "CORRECTION", status: "CLOSED", createdAt: at(-20, "11:00"), dueAt: at(10, "11:00") },
  ];

  const incidents: T.Incident[] = [
    { id: "inc_1", severity: "S3", title: "Guest slipped boarding, minor bruise, first aid given", asset: "Kayal Rani", at: at(0, "10:06"), status: "CLOSED" },
    { id: "inc_2", severity: "S2", title: "Outboard motor stalled mid-lake, towed back", asset: "Kayal Pearl", at: at(-1, "13:40"), status: "MONITORING" },
  ];

  const affiliates: T.AffiliateRow[] = [
    { id: "aff_lakeview", name: "Lakeview Homestay", type: "Homestay", hubId: "hub_alp", standees: 3, scans30d: 186, bookings30d: 23, feesEarned: 1046000, status: "VERIFIED" },
    { id: "aff_raheem", name: "Raheem Residency", type: "Heritage hotel", hubId: "hub_alp", standees: 4, scans30d: 241, bookings30d: 31, feesEarned: 1388000, status: "VERIFIED" },
    { id: "aff_greenpalm", name: "Green Palm Travel Desk", type: "Travel agency", hubId: "hub_alp", standees: 2, scans30d: 98, bookings30d: 19, feesEarned: 912000, status: "VERIFIED" },
    { id: "aff_kashi", name: "Kashi Art Cafe", type: "Cafe", hubId: "hub_cok", standees: 2, scans30d: 312, bookings30d: 27, feesEarned: 1214000, status: "VERIFIED" },
    { id: "aff_zostel", name: "Fort Kochi Backpackers", type: "Hostel", hubId: "hub_cok", standees: 3, scans30d: 402, bookings30d: 44, feesEarned: 1655000, status: "VERIFIED" },
    { id: "aff_bliss", name: "Backwater Bliss Hostel", type: "Hostel", hubId: "hub_alp", standees: 0, scans30d: 0, bookings30d: 0, feesEarned: 0, status: "SUBMITTED" },
  ];

  const standees: T.Standee[] = [
    { id: "std_1", code: "LKV-RCP", label: "Reception desk", location: "Front desk, ground floor", status: "ACTIVE", scans30d: 104, bookings30d: 14, url: "oxp.in/r/LKV-RCP" },
    { id: "std_2", code: "LKV-BRK", label: "Breakfast area", location: "Lake-facing verandah", status: "ACTIVE", scans30d: 61, bookings30d: 7, url: "oxp.in/r/LKV-BRK" },
    { id: "std_3", code: "LKV-JTY", label: "Private jetty gate", location: "Garden path to the jetty", status: "ACTIVE", scans30d: 21, bookings30d: 2, url: "oxp.in/r/LKV-JTY" },
  ];

  const refStd = ["Reception desk", "Breakfast area", "Reception desk", "Private jetty gate", "Reception desk", "Breakfast area"];
  const referrals: T.Referral[] = [
    ["OXP-ALP-7K", "Sunset Shikara Cruise", 2, 240000, "PENDING"],
    ["OXP-ALP-N7", "Sunset Shikara Cruise", 1, 240000, "PENDING"],
    ["OXP-ALP-B6", "Sunset Shikara Cruise", 0, 195000, "PENDING"],
    ["OXP-ALP-G8", "Kuttanad Sunrise Kayak", 0, 360000, "PENDING"],
    ["OXP-ALP-H2", "Sunset Shikara Cruise", 0, 130000, "EARNED"],
    ["OXP-ALP-F7", "Sunset Shikara Cruise", -3, 240000, "EARNED"],
    ["OXP-ALP-Y2", "Village Canal Morning Shikara", -6, 320000, "EARNED"],
    ["OXP-ALP-S4", "Sunset Shikara Cruise", -9, 240000, "EARNED"],
    ["OXP-ALP-M1", "Kuttanad Sunrise Kayak", -11, 240000, "EARNED"],
    ["OXP-ALP-W4", "Country Canoe Village Tour", -13, 180000, "CANCELLED"],
    ["OXP-ALP-C9", "Sunset Shikara Cruise", -16, 240000, "EARNED"],
    ["OXP-ALP-Z5", "Kuttanad Sunrise Kayak", -35, 480000, "PAID"],
    ["OXP-ALP-Q3", "Sunset Shikara Cruise", -38, 240000, "PAID"],
    ["OXP-ALP-K6", "Village Canal Morning Shikara", -41, 320000, "PAID"],
    ["OXP-ALP-D2", "Sunset Shikara Cruise", -44, 195000, "CLAWED_BACK"],
  ].map(([r, listing, d, v, s], i) => ({
    bookingRef: `${r}****`,
    listing: listing as string,
    date: istToday(d as number),
    standee: refStd[i % refStd.length],
    value: v as number,
    status: s as T.Referral["status"],
    fee: s === "CANCELLED" ? 0 : Math.round((v as number) * 0.05),
  }));

  const statements: T.PartnerStatement[] = [
    { id: "st_cur", month: monthLabel(-1), bookings: 21, gross: 1046000, tds: 52300, net: 993700, status: "INVOICE_NEEDED", invoiceDueBy: firstOfMonth(0, 5) },
    { id: "st_m2", month: monthLabel(-2), bookings: 18, gross: 884000, tds: 44200, net: 839800, status: "PAID", paidOn: firstOfMonth(-1, 9) },
    { id: "st_m3", month: monthLabel(-3), bookings: 12, gross: 571000, tds: 28550, net: 542450, status: "PAID", paidOn: firstOfMonth(-2, 10) },
    { id: "st_m4", month: monthLabel(-4), bookings: 3, gross: 41000, tds: 2050, net: 38950, status: "CARRIED_FORWARD" },
  ];

  const consents: T.PrivacyCentre["consents"] = [
    { purpose: "booking", label: "Booking and ticket messages (required for bookings)", granted: true, grantedAt: at(-40, "10:00") },
    { purpose: "whatsapp", label: "Trip updates on WhatsApp", granted: true, grantedAt: at(-40, "10:00") },
    { purpose: "marketing", label: "Offers and new experiences", granted: true, grantedAt: at(-12, "08:00") },
    { purpose: "reviews", label: "Show my first name with reviews", granted: false },
  ];

  const taxReports: T.TaxReport[] = [
    { type: "GSTR8", label: "GSTR-8 TCS collected", period: monthLabel(-1), status: "READY", amount: 1924000 },
    { type: "GST_9_5", label: "GST 9(5) liability", period: monthLabel(-1), status: "READY", amount: 0 },
    { type: "TDS_194O", label: "TDS 194-O on vendors", period: monthLabel(-1), status: "GENERATED", amount: 384800, generatedAt: at(-2, "11:00") },
    { type: "TDS_AFFILIATE", label: "TDS on affiliate fees (194-H)", period: monthLabel(-1), status: "READY", amount: 311500 },
    { type: "COMMISSION_INVOICES", label: "Commission invoices and credit notes", period: monthLabel(-1), status: "FILED", amount: 7920000, generatedAt: at(-10, "16:00") },
  ];

  return {
    seededOn: istToday(),
    hubs, categories, vendors, listings, assets, bookings,
    blockedSlots: [`lst_morning~${istToday(2)}~0930`],
    confirmedDays: [istToday(-1)],
    vendorAlerts, vendorDocuments, vendorStaff, vendorPayouts, ledgerExtra, tickets, verification, commissionRules,
    payoutRuns, refunds, notifications, staffUsers, privacyRequests, incidents, affiliates, standees, referrals, statements,
    consents,
    travellerPrivacyRequests: [{ id: "tpr_1", type: "ACCESS", status: "CLOSED", createdAt: at(-30, "12:00") }],
    reconClosed: [istToday(-2), istToday(-3), istToday(-4)],
    taxReports,
  };
}

function monthLabel(offset: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return d.toLocaleString("en-IN", { month: "long", year: "numeric" });
}

function firstOfMonth(offset: number, day: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  d.setDate(day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export { vendorSplit };
