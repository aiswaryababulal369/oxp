# OXP Web Application: Functional and Technical Specification (FRS)

| Item | Value |
| --- | --- |
| Version | 1.0 draft, 13 Dec 2026 |
| Source | [OXP Web Application BRD v2](https://claude.ai/artifact/6YSypTLe9JGWuXtquCyLjm) (four user roles) |
| Scope | Phase 1 web application (PWA) and `/api/v1` |
| Status | Draft. Rules marked **[ASSUMPTION A-n]** come from BRD recommendations that the named owner has not yet signed off (BRD decision log D-1 to D-23). They are configurable so a decision changes data, not code. |

This specification turns BRD v2 into system behaviour: what each screen and service does, which data it reads and writes, which API it calls, and what happens when something fails. Where this document and the BRD differ, the BRD's business intent wins and this document must be corrected.

---

## Contents

1. Conventions
2. System overview and architecture
3. Modules per role
4. Use cases
5. Booking state machine
6. Business rules and calculations
7. Validation rules
8. Data model and ERD
9. API specification (`/api/v1`)
10. Integrations
11. Concurrency and idempotency
12. Notifications
13. Scheduled jobs
14. Error handling
15. Security, roles and privacy
16. Non-functional requirements and observability
17. Traceability matrix
18. Assumptions and open items

---

## 1. Conventions

| Topic | Rule |
| --- | --- |
| IDs in this document | `UC-` use case, `BR-` business rule, `VR-` validation rule, `ERR-` error code, `JOB-` scheduled job, `NTF-` notification, `A-` assumption. BRD IDs (`FR-C`, `FR-V`, `FR-A`, `FR-F`, `BO-`, `D-`) are kept as is. |
| Money | Stored and transmitted as integer **paise** (`amount_paise`), currency `INR`. Display rounds to whole rupees except tax lines (2 decimals). Rounding: half-up at each computed line, never on totals. |
| Percentages | Stored as basis points (`bps`, 1% = 100). Commission 20% = `2000`. |
| Time | Stored in UTC (`timestamptz`); slot times are defined in `Asia/Kolkata` and displayed in IST. Durations in minutes. |
| Identifiers | UUID v7 internally. Public booking reference `OXP-{HUB}-{6 base32 chars}`, e.g. `OXP-ALP-7K2Q9M`. |
| Phone | E.164 (`+919847011223`). |
| Language | English at launch; vendor portal and privacy notice also in Malayalam (`ml`). All user-facing strings are keys in a translation catalogue. |
| "Must / Should" | Same meaning as the BRD: Must for launch, Should may follow within Phase 1. |

---

## 2. System overview and architecture

### 2.1 Components

```mermaid
flowchart LR
  subgraph Clients
    PWA["Next.js PWA<br/>Traveller, Vendor, Admin, Affiliate areas"]
  end
  subgraph OXP["OXP platform (hosted in India)"]
    API["NestJS API /api/v1"]
    WRK["Worker (BullMQ queues)"]
    SCH["Scheduler (repeatable jobs)"]
    PG[("PostgreSQL 16")]
    RD[("Redis 7")]
    OBJ[("Object storage<br/>documents, photos, PDFs")]
  end
  subgraph External
    RZP["Razorpay<br/>Orders, Checkout, Refunds, Route / Payouts"]
    WA["WhatsApp Business Cloud API"]
    SMS["SMS provider (TRAI DLT)"]
    EM["Email provider"]
    MAP["Google Maps Platform"]
  end
  PWA -- HTTPS JSON --> API
  API --> PG
  API --> RD
  API --> OBJ
  API -- enqueue --> WRK
  SCH --> WRK
  WRK --> PG
  WRK --> RZP
  WRK --> WA
  WRK --> SMS
  WRK --> EM
  RZP -- webhooks --> API
  WA -- status webhooks --> API
  SMS -- delivery reports --> API
  PWA --> MAP
```

| Component | Responsibility | Notes |
| --- | --- | --- |
| PWA (Next.js, TypeScript, Tailwind) | All four role areas; SSR for public pages (SEO, JSON-LD); service worker for offline ticket and offline check-in | One codebase, route groups `/(traveller)`, `/vendor`, `/admin`, `/partner` |
| API (NestJS) | All business logic, state machine, pricing, authorisation | Stateless; horizontal scaling |
| Worker | Notifications, payment reconciliation, refunds, payouts, PDF generation, report exports | Every job idempotent (section 11) |
| Scheduler | Time-based jobs (section 13) | Single leader via Redis lock |
| PostgreSQL | Source of truth; capacity guard; audit log | Point-in-time recovery enabled |
| Redis | Queues, rate limits, OTP attempt counters, short caches | Never the final guard for inventory (BRD NFR) |
| Object storage | Vendor documents, listing photos, ticket PDFs, exports | Private buckets; signed URLs valid 10 minutes |

### 2.2 Deployment

- Environments: `dev`, `staging` (Razorpay test mode, WhatsApp test number), `prod`.
- All data stores and backups in an Indian region (BRD NFR, DPDP).
- Release: trunk-based, feature flags for Should items and for configurable assumptions.

---

## 3. Modules per role

| Module | Code | Used by | BRD requirements | Use cases |
| --- | --- | --- | --- | --- |
| Catalogue and search | CAT | Traveller, public | FR-C1, FR-C2, FR-C3 | UC-T01, UC-T02 |
| Inventory and holds | INV | System | FR-C4, FR-C5, BO-2 | UC-T03 |
| Identity and OTP | IAM | All | FR-C12, FR-A9 | UC-T04, UC-A14 |
| Checkout and payments | PAY | Traveller | FR-C6, FR-C7, FR-C18 | UC-T05, UC-T12 |
| Bookings and tickets | BKG | Traveller, Vendor, Admin | FR-C8, FR-C9, FR-C13, FR-C14, FR-C17 | UC-T06 to UC-T10 |
| Support and disputes | SUP | All | FR-C15, FR-A3 | UC-T11, UC-A05 |
| Reviews | REV | Traveller | FR-C11 | UC-T13 |
| Enquiries | ENQ | Traveller, Admin | FR-C10 | UC-T14 |
| Privacy centre | PRV | Traveller, Admin | FR-C16, FR-A17 | UC-T15, UC-A12 |
| Vendor onboarding | VON | Vendor, Admin | FR-V1, FR-A5 | UC-V01, UC-A01 |
| Supply management | SUPY | Vendor, Admin | FR-V2, FR-V7, FR-V8, FR-V12 | UC-V02, UC-V03, UC-V11 |
| Check-in | CHK | Vendor, Hub ops | FR-V4, FR-V9 | UC-V05 to UC-V09 |
| Vendor operations | VOP | Vendor | FR-V3, FR-V6, FR-V10, FR-V13 | UC-V04, UC-V10, UC-V13 |
| Ledger and payouts | LED | Vendor, Affiliate, Finance | FR-V5, FR-V11, FR-A13, FR-F5 | UC-V12, UC-A07, UC-A08, UC-F04 |
| Tax and invoicing | TAX | Finance | FR-A4, FR-A14 | UC-A09 |
| Hub operations | HUB | Hub ops | FR-A10, FR-A11, FR-A12 | UC-A03, UC-A04, UC-A13 |
| Administration | ADM | Super admin | FR-A1, FR-A2, FR-A8, FR-A16 | UC-A02, UC-A11 |
| Notifications | NTF | System, Admin | FR-C8, FR-V3, FR-A15 | UC-A10 |
| Affiliate | AFF | Affiliate, Admin | FR-F1 to FR-F9 | UC-F01 to UC-F06 |

### 3.1 Screens to modules

| Role | Screen (BRD) | Route | Modules |
| --- | --- | --- | --- |
| Traveller | Explore | `/` , `/explore` | CAT |
| Traveller | Listing detail, slot picker | `/x/{listingSlug}` | CAT, INV |
| Traveller | Checkout | `/checkout/{holdId}` | IAM, PAY |
| Traveller | Confirmation and ticket | `/trips/{bookingRef}` | BKG |
| Traveller | My Trips | `/trips` | BKG |
| Traveller | Help and dispute | `/help`, `/trips/{ref}/help` | SUP |
| Traveller | Privacy centre | `/privacy-centre` | PRV |
| Traveller | Custom trip enquiry | `/plan-my-trip` | ENQ |
| Traveller | Review | `/trips/{ref}/review` | REV |
| Vendor | Today, Scan | `/vendor/today`, `/vendor/scan` | CHK |
| Vendor | Calendar | `/vendor/calendar` | SUPY |
| Vendor | Booking alert | overlay on any `/vendor/*` page | VOP |
| Vendor | Assets and listings, Documents | `/vendor/assets`, `/vendor/documents` | SUPY, VON |
| Vendor | Ledger and payouts | `/vendor/ledger` | LED |
| Vendor | Staff, Help | `/vendor/staff`, `/vendor/help` | VOP, SUP |
| Admin | Verification queue | `/admin/verification` | VON, AFF |
| Admin | Catalogue, Commission and policy | `/admin/catalogue`, `/admin/policy` | ADM |
| Admin | Live hub board | `/admin/hubs/{hub}/live` | HUB |
| Admin | Booking search | `/admin/bookings` | BKG |
| Admin | Tickets and disputes | `/admin/tickets` | SUP |
| Admin | Finance | `/admin/finance/*` | LED, TAX |
| Admin | Affiliates | `/admin/affiliates` | AFF |
| Admin | Notifications | `/admin/notifications` | NTF |
| Admin | Dashboard | `/admin/dashboard` | ADM |
| Admin | Users and roles | `/admin/users` | IAM |
| Affiliate | Dashboard, Referrals | `/partner`, `/partner/referrals` | AFF |
| Affiliate | Statements, Standees, Profile | `/partner/statements`, `/partner/standees`, `/partner/profile` | AFF, LED |
| Affiliate | Assisted booking | `/partner/assist` | AFF, PAY |

---

## 4. Use cases

Each use case lists actor, preconditions, main flow, alternate flows (A) and exceptions (E), postconditions and the BRD IDs it satisfies. Step numbers are referenced by alternates (for example "A3a" branches from main step 3).

### 4.1 Traveller

#### UC-T01 Search and browse experiences
- **Actor:** Traveller (anonymous allowed). **BRD:** FR-C1, FR-C3.
- **Preconditions:** At least one listing is `PUBLISHED` in an active hub.
- **Main flow:**
  1. Traveller opens Explore. If the URL carries `?ref={affiliateCode}`, the system stores attribution (UC-F02) and removes the parameter from the address bar.
  2. System shows hub tabs (active hubs only), category pills and a Private / Shared toggle (default: Private).
  3. Traveller sets hub, category, date (default: tomorrow), mode and optional free text.
  4. System calls `GET /api/v1/listings` and shows cards: cover photo, title, hub, duration, "from" price for the selected mode, and "N slots left on {date}".
  5. Traveller opens a card (UC-T02).
- **Alternates:**
  - A4a No results: show "No experiences match" with a Reset filters action and the custom trip link (UC-T14).
  - A4b Listing supports only private: it still appears under Shared with the label "Private only" and its private price.
- **Postconditions:** None stored except analytics event `search_performed` and the attribution cookie if present.

#### UC-T02 View listing and pick a slot
- **Actor:** Traveller. **BRD:** FR-C2, FR-C3, FR-C4, D-7, D-8.
- **Preconditions:** Listing is `PUBLISHED`; vendor is `VERIFIED` and has no expired mandatory document.
- **Main flow:**
  1. System shows gallery, inclusions, single duration, capacity per asset, boarding point (map pin), vendor legal name, address and grievance contact, verification badges, safety notes and the cancellation table.
  2. Traveller picks a date; system calls `GET /api/v1/listings/{id}/slots?date=` and shows slots with remaining capacity per mode.
  3. Traveller picks a slot, mode and guest count (adults, minors as counts).
  4. System shows the live total (BR-01) and, where both modes are open, a hint if the other mode is cheaper for this group (BR-02).
  5. Traveller taps **Book** and UC-T03 starts.
- **Alternates:**
  - A3a Guest count above remaining shared seats: stepper stops at the maximum and shows "Only N seats left".
  - A3b Group larger than one asset can carry in private mode: show "Book two boats" (creates two holds, Should) or "Send an enquiry".
  - A2a Slot closed for sale (cut-off reached or blocked): slot shown greyed with reason "Closed".
- **Postconditions:** None.

#### UC-T03 Create inventory hold
- **Actor:** System on Traveller's Book action. **BRD:** FR-C4, FR-C5, BO-2.
- **Preconditions:** Slot `OPEN`; requested units available (BR-10).
- **Main flow:**
  1. PWA calls `POST /api/v1/holds` with slot, mode, guest counts and an `Idempotency-Key`.
  2. API runs the atomic capacity update (section 11.1). On success it creates a `booking` in state `HELD` with `hold_expires_at = now + 10 min` and frozen price, commission and policy snapshots.
  3. API returns the hold with expiry; PWA opens Checkout with a countdown.
- **Exceptions:**
  - E2a Capacity not available: `409 ERR-INV-SOLD_OUT`; PWA refreshes slots and shows "Just sold out".
  - E2b Same device already holds this slot: the existing hold is returned (idempotent).
  - E2c More than 3 active holds per device or phone: `429 ERR-INV-HOLD_LIMIT`.
- **Postconditions:** Units counted in `slot.units_held`; booking `HELD`.

#### UC-T04 Verify phone by OTP
- **Actor:** Traveller. **BRD:** FR-C12.
- **Preconditions:** Hold exists, or the traveller signs in from My Trips.
- **Main flow:**
  1. Traveller enters phone. PWA calls `POST /api/v1/auth/otp` (`channel: sms` for +91 numbers).
  2. System sends a 6-digit OTP valid 5 minutes. On Android Chrome the PWA uses the WebOTP API to auto-fill.
  3. Traveller submits; PWA calls `POST /api/v1/auth/otp/verify`.
  4. System returns an access token (15 min) and a refresh token (90 days, httpOnly cookie) bound to a `traveller` record found or created by phone.
- **Alternates:**
  - A1a Non-Indian number: `channel: email`; OTP sent to the email entered first.
  - A3a Wrong code: up to 5 attempts per OTP, then `ERR-AUTH-OTP_LOCKED` for 15 minutes.
  - A1b Resend: allowed after 30 seconds, maximum 3 sends per 15 minutes per phone.
- **Postconditions:** Traveller authenticated; returning traveller's name and email prefilled.

#### UC-T05 Checkout and pay
- **Actor:** Traveller. **BRD:** FR-C6, FR-C7, BO-1, D-1, D-9, D-16.
- **Preconditions:** Booking `HELD` and not expired; traveller authenticated (UC-T04).
- **Main flow:**
  1. Checkout shows: hold countdown, lead name, phone (verified), email, adults and minors counts (read-only from UC-T02), 18+ confirmation, booking consent, optional marketing consent, payment plan (Advance or Full), fee preview table.
  2. Traveller completes fields; validation runs inline (section 7).
  3. Traveller taps **Pay**. PWA calls `POST /api/v1/bookings/{id}/checkout` with contact, consents and plan.
  4. API validates, computes `amount_due_now` (BR-03), creates a Razorpay Order (`receipt` = booking ID, `notes.booking_id`), stores a `payment` row (`CREATED`), moves booking to `PAYMENT_PENDING` and extends the hold to `max(hold_expires_at, now + 15 min)`.
  5. PWA opens Razorpay Checkout with `order_id`; on mobile UPI uses intent flow.
  6. On success the PWA receives `razorpay_payment_id`, `razorpay_order_id`, `razorpay_signature` and calls `POST /api/v1/payments/verify`.
  7. API verifies the signature. Confirmation is **not** done here: it waits for the webhook (UC-SYS1) but may confirm earlier if the API fetches the payment and finds it `captured`.
  8. PWA polls `GET /api/v1/bookings/{id}` every 2 s for up to 60 s and shows the ticket when `CONFIRMED`.
- **Alternates:**
  - A6a Payment failed or cancelled in the gateway: booking stays `PAYMENT_PENDING`; traveller may retry with the same order until the hold expires.
  - A8a Still pending after 60 s: show "Payment received, confirming your booking. We'll send your ticket in a few minutes." Booking resolves by webhook or by JOB-03.
- **Exceptions:**
  - E3a Hold expired: `410 ERR-BKG-HOLD_EXPIRED`; PWA offers to re-hold the same slot.
  - E3b Email invalid, consent missing, 18+ not confirmed: `422` with field errors.
- **Postconditions:** On success booking `CONFIRMED` (section 5), ticket issued (UC-T06), vendor alerted (UC-V04), affiliate referral recorded `PENDING`.

#### UC-SYS1 Process payment webhook
- **Actor:** Razorpay. **BRD:** FR-C7, NFR idempotency.
- **Main flow:**
  1. Razorpay posts `payment.captured` or `order.paid` to `POST /api/v1/webhooks/razorpay`.
  2. API verifies `X-Razorpay-Signature` (HMAC-SHA256 of raw body with webhook secret), stores the event in `webhook_event` keyed by event ID; a duplicate returns `200` with no effect.
  3. Worker loads booking by `notes.booking_id`, locks it and applies transition `PAYMENT_PENDING → CONFIRMED` (T-04): moves units from held to confirmed, generates ticket, queues NTF-01.
- **Alternates:**
  - A3a Booking is `EXPIRED` (late payment): try to re-acquire capacity atomically. If successful, confirm (T-05). If not, create a full refund (T-06) and send NTF-12.
  - A3b Booking already `CONFIRMED` for this payment: no-op.
  - A3c Second distinct payment for a confirmed booking (double pay): refund the second payment in full, notify Finance.
  - A1a `payment.failed`: record failure reason on `payment`; booking unchanged.
- **Postconditions:** Exactly one confirmation per booking; every extra payment refunded.

#### UC-T06 Receive ticket
- **Actor:** System. **BRD:** FR-C8, FR-C13.
- **Main flow:**
  1. On confirmation the system creates a `ticket` with a signed QR token (section 15.5), ticket version 1.
  2. Generates the ticket PDF (booking ref, listing, slot, boarding point, map link, host phone, guests, balance due).
  3. Sends NTF-01 by WhatsApp and email; SMS fallback per section 12.2.
  4. The confirmation screen shows the QR immediately and the service worker caches it for offline use.
- **Postconditions:** Ticket `ACTIVE`; notification attempts logged.

#### UC-T07 View My Trips and offline ticket
- **Actor:** Traveller. **BRD:** FR-C9, FR-C13, FR-C17.
- **Main flow:** Authenticated traveller opens My Trips; system lists upcoming and past bookings; each shows status, QR (upcoming), receipt and tax invoice download, and actions allowed by state (Reschedule, Cancel, Pay balance, Help, Review).
- **Alternates:** A1a Offline: service worker serves the last cached list and tickets with a banner "Offline. Showing saved tickets."
- **Postconditions:** None.

#### UC-T08 Reschedule a booking
- **Actor:** Traveller or Support on behalf. **BRD:** FR-C9, D-17. **[ASSUMPTION A-5]**
- **Preconditions:** Booking `CONFIRMED`; `reschedule_count = 0`; now ≤ slot start − 24 h (Support may override with reason); same listing.
- **Main flow:**
  1. Traveller picks Reschedule; system shows slots of the same listing within 90 days of the original date, in the same mode.
  2. Traveller picks a slot; PWA calls `POST /api/v1/bookings/{id}/reschedule/quote`.
  3. System returns new total, difference and the effect (pay more, refund, or balance lowered) per BR-06.
  4. Traveller confirms; PWA calls `POST /api/v1/bookings/{id}/reschedule` with the quote ID.
  5. If difference ≤ 0: system atomically holds the new slot, releases the old, updates booking slot, increments `reschedule_count`, bumps ticket version, refunds any excess (BR-06), sends NTF-04.
  6. If difference > 0: booking moves to `RESCHEDULE_PENDING`, new slot held 10 min, a Razorpay order for the difference is created; on payment the move completes as in step 5; on expiry booking returns to `CONFIRMED` on the old slot.
- **Exceptions:** E1a Inside 24 h or count used: action hidden; API returns `ERR-BKG-RESCHEDULE_NOT_ALLOWED`. E5a New slot sold out at confirm: `409 ERR-INV-SOLD_OUT`, quote invalid.
- **Postconditions:** Booking on new slot with new ticket version; old QR rejected online and absent from the new manifest.

#### UC-T09 Cancel a booking
- **Actor:** Traveller, Support, Super admin. **BRD:** FR-C9, D-17. **[ASSUMPTION A-4]**
- **Preconditions:** Booking `CONFIRMED`.
- **Main flow:**
  1. Traveller taps Cancel; PWA calls `POST /api/v1/bookings/{id}/cancel/quote`.
  2. System returns fee band, fee amount, refund amount (BR-05) and a quote valid 5 minutes.
  3. Traveller confirms with a reason; PWA calls `POST /api/v1/bookings/{id}/cancel`.
  4. System transitions to `CANCELLED` (T-10), releases units, voids the ticket, records retained fee split (BR-07), and if refund > 0 moves to `REFUND_PENDING` and queues the refund (UC-SYS2). Sends NTF-05 to traveller and vendor.
- **Alternates:** A3a Quote expired or band changed (crossed 48 h or 24 h line): `409 ERR-BKG-QUOTE_STALE`, re-quote.
- **Postconditions:** Units released; refund queued if due; booking ends `SETTLED` (fee kept) or `REFUNDED`.

#### UC-SYS2 Process refund
- **Actor:** Worker. **BRD:** FR-A3.
- **Main flow:**
  1. Worker creates a Razorpay refund on the original payment(s) with `Idempotency` via refund `receipt` = refund ID.
  2. On `refund.processed` webhook: refund `PROCESSED`, booking `REFUNDED` (T-13), NTF-08.
- **Alternates:** A2a `refund.failed`: retry once after 1 h; then refund `NEEDS_MANUAL`, Finance queue item, NTF to traveller asking for UPI ID (FR-A3, BRD edge case).
- **Postconditions:** Refund recorded in ledger as negative collection.

#### UC-T10 Respond to vendor or weather cancellation
- **Actor:** Traveller. **BRD:** FR-C14, D-4.
- **Preconditions:** Booking `VENDOR_CANCELLED` with `decision_deadline = min(now + 2 h, slot start − 1 h)`.
- **Main flow:**
  1. Traveller opens the link in NTF-06 and sees: full refund, or up to 3 substitute slots/listings offered by Hub ops or the vendor.
  2. Traveller picks one. Refund: T-11 then `REFUND_PENDING` (100% of amount paid). Substitute: system holds the new slot and moves booking back to `CONFIRMED` on it (T-12); any price difference is absorbed (BR-08).
- **Alternates:** A1a No answer by deadline: JOB-06 applies full refund.
- **Postconditions:** Booking `CONFIRMED` on substitute, or refund queued.

#### UC-T11 Raise a ticket or dispute
- **Actor:** Traveller. **BRD:** FR-C15, D-21.
- **Main flow:** Traveller chooses a topic (Payment, Change, On-trip problem, No-show challenge, Not as described, Other) on a booking or generally; system creates a `support_ticket` with priority from topic (section 12.4), SLA due times, and, for No-show challenge or Not as described within 48 h, a `dispute` that moves the booking to `DISPUTED` (T-17) and puts the payout line on hold.
- **Exceptions:** E1a Dispute window passed: dispute option hidden; general ticket allowed.

#### UC-T12 Pay balance online (Should)
- **BRD:** FR-C18. Booking `CONFIRMED`, `balance_due > 0`, before slot start. System creates a Razorpay order for the balance; on capture sets `balance_status = PAID_ONLINE`, ledger records the amount as OXP-collected (owed to vendor), ticket shows "Balance paid".

#### UC-T13 Review (Should)
- **BRD:** FR-C11. Only for bookings `COMPLETED` or `SETTLED` with `boarded_at` set, within 30 days; one review per booking; 1–5 stars, text 0–1000 chars; published after automated profanity check; vendor may reply once.

#### UC-T14 Custom trip enquiry (Should)
- **BRD:** FR-C10. Traveller selects hubs, duration, cab need, notes, phone; system stores `enquiry` (status `NEW`), then opens `https://wa.me/{oxpNumber}?text={brief}`. Hub ops sees the lead in the admin queue with the support SLA (P3).

#### UC-T15 Privacy request
- **BRD:** FR-C16, FR-A17. Authenticated traveller views consents (booking, marketing), withdraws marketing consent instantly, or files an access, correction or erasure request. System creates `privacy_request`, acknowledges by email, and routes to the Super admin queue. Erasure anonymises the traveller (name, email, phone replaced by tokens) except fields under legal retention (section 15.7).

### 4.2 Vendor

#### UC-V01 Onboard as a vendor
- **Actor:** Vendor owner. **BRD:** FR-V1, J-V1.
- **Main flow:**
  1. Signs up with phone OTP; selects language.
  2. Enters legal name, trade name, address, PAN (mandatory), GSTIN (optional), bank account (verified by penny drop through the payout provider), grievance contact.
  3. Uploads documents per category (section 7, VR-30) with issue and expiry dates.
  4. Reads and e-signs the vendor agreement (OTP-signed acceptance with version, timestamp, IP).
  5. Submits. Vendor status `SUBMITTED`; Verification queue item created with SLA 3 business days.
- **Alternates:** A2a Bank verification fails: vendor can resubmit; submission blocked until verified.
- **Postconditions:** On approval (UC-A01) vendor `VERIFIED`; listings can be published.

#### UC-V02 Manage assets, listings and slots
- **BRD:** FR-V2, D-7, D-8.
- **Main flow:**
  1. Vendor creates an **asset** (type, name, registration number, capacity in seats, safety kit checklist, boarding point with map pin).
  2. Creates a **listing** (category, title, description, inclusions, duration minutes, modes allowed, private price per slot, shared price per seat, min guests for shared, cut-off hours, photos). Listing status `DRAFT` → `IN_REVIEW`.
  3. Defines a **slot rule** (weekdays, start times, valid from/to) per asset; system generates slots 90 days ahead (JOB-10).
  4. Admin approves listing (UC-A02) → `PUBLISHED`.
- **Rules:** A slot is for one asset; one asset cannot be sold private and shared in the same slot (BR-10). Price edits after publication go through UC-V11.

#### UC-V03 Confirm or block the day
- **BRD:** FR-V2, FR-V8.
- **Main flow:** At 07:00 the vendor gets the daily manifest (NTF-20). Vendor opens Today and taps **Confirm day** (sets `slot.vendor_confirmed_at` for all today's slots) or blocks slots (walk-in, maintenance) with a reason. Blocking a slot with confirmed bookings is not allowed; the vendor must use UC-V10.
- **Alternates:** A1a Not confirmed by 08:00: reminder NTF-21; at 09:00 the slot appears on the Hub ops board as "Unconfirmed".

#### UC-V04 Receive booking alert
- **BRD:** FR-V3. On T-04 the system sends NTF-02 (WhatsApp) and pushes a server-sent event to any open vendor session; the PWA shows a full-screen alert with sound (Web Audio, requires one prior user interaction per session; the portal shows "Tap to enable sound" on login). Alert requires acknowledgement; unacknowledged alerts after 15 minutes are listed on the Hub ops board (Should).

#### UC-V05 Download slot manifest
- **BRD:** FR-V4. From 60 minutes before slot start, each logged-in vendor device fetches `GET /api/v1/vendor/slots/{id}/manifest` every 5 minutes while online and stores it in IndexedDB. Manifest contains booking refs, ticket versions, token hashes, guest counts, balance due and the check-in lead device ID.

#### UC-V06 Scan ticket (online)
- **Actor:** Vendor owner or staff. **BRD:** FR-V4.
- **Main flow:**
  1. Scanner reads QR; PWA verifies signature locally, then calls `POST /api/v1/checkins` with token, device ID and scan time.
  2. API in one transaction: verifies token version equals ticket version, ticket `ACTIVE`, slot belongs to vendor, now within [slot start − 60 min, slot end]; sets booking `BOARDED` (T-14); records `checkin`.
  3. PWA shows green result with guest count and balance due; vendor enters guests boarded (≤ booked) and balance status (UC-V08).
- **Exceptions:** E2a Already boarded: `409 ERR-CHK-ALREADY_BOARDED` with first scan time and device. E2b Cancelled, rescheduled (old version) or wrong slot: `422 ERR-CHK-INVALID_TICKET` with reason. E2c Outside time window: `422 ERR-CHK-OUTSIDE_WINDOW`.

#### UC-V07 Scan offline and sync
- **BRD:** FR-V4 offline rules.
- **Preconditions:** Manifest downloaded; device is the slot's check-in lead (`slot.checkin_lead_device_id`), assigned automatically to the first device that downloads the manifest and changeable by the owner while online.
- **Main flow:**
  1. Device is offline; scanner verifies signature with the cached public key and finds the token hash in the manifest with matching version.
  2. Checks local scan log; if not scanned, records a provisional check-in (`client_scan_id` UUID, device time, guests boarded, balance status).
  3. On reconnect, PWA posts `POST /api/v1/checkins/sync` with all provisional records.
  4. API processes each idempotently by `client_scan_id`: first valid scan per booking wins (earliest `scanned_at`); later ones are stored as `DUPLICATE` and create a Hub ops exception.
- **Alternates:** A1a Non-lead device offline: scan button disabled with "Only the check-in phone can scan offline". A3a Not synced by slot end + 6 h: bookings flagged `CHECKIN_UNSYNCED`; payout hold (BR-14).

#### UC-V08 Record balance collected
- **BRD:** FR-V4, FR-V5. After a scan, vendor selects balance status: `COLLECTED_UPI`, `COLLECTED_CASH`, `PAID_ONLINE` (auto if UC-T12), or `WAIVED` (reason required). System sends the guest a receipt (NTF-09). A booking cannot reach `COMPLETED` without a balance status when `balance_due > 0`; JOB-07 flags missing ones.

#### UC-V09 Mark No-show
- **BRD:** FR-V9. Available from slot start + grace (15 min, per listing) until slot end + 2 h. Vendor marks No-show with optional photo. Booking `NO_SHOW` (T-15); NTF-10 to the traveller with a dispute link valid 48 h.

#### UC-V10 Cancel a slot or asset (vendor)
- **BRD:** FR-V6, J-V3.
- **Main flow:** Vendor selects slot(s) or an asset and date range, reason (`WEATHER`, `SAFETY`, `BREAKDOWN`, `OVERBOOKED`, `OTHER`), optional photo, optional alternative slots. System blocks the slots, moves each confirmed booking to `VENDOR_CANCELLED` (T-09) with the decision deadline, and queues NTF-06. If reason is not `WEATHER` or `SAFETY`, a vendor penalty line is created (BR-09). Hub ops can reclassify the reason within 24 h.

#### UC-V11 Request a price change (Should)
- **BRD:** FR-V7. Vendor proposes new prices with an effective date; status `PENDING_APPROVAL`; on admin approval new slots and unsold existing slots use the new price from the effective date; existing bookings keep frozen prices.

#### UC-V12 View ledger, statements and tax certificates
- **BRD:** FR-V5, FR-V11. Ledger lists per booking: booking value, advance collected by OXP, balance collected by vendor, commission, GST on commission, TCS, TDS, penalties, adjustments, net; weekly statements (PDF, CSV); quarterly TDS certificates uploaded by Finance.

#### UC-V13 Manage staff (Should)
- **BRD:** FR-V10. Owner invites staff by phone; staff role `VENDOR_STAFF` sees only Today and Scan for the owner's assets; owner can revoke staff or a device; revocation invalidates refresh tokens and flags pending offline scans from that device.

### 4.3 OXP Admin and hub staff

| ID | Use case | Actor | Preconditions | Main flow | Alternates and exceptions | Postconditions | BRD |
| --- | --- | --- | --- | --- | --- | --- | --- |
| UC-A01 | Verify vendor or affiliate | Verification | Application `SUBMITTED` | Open oldest; check each document; approve or return with reasons per document | Document expired on upload → cannot approve | Status `VERIFIED` or `RETURNED`; expiry tracking starts; NTF-30 | FR-A1, FR-A5, FR-F1 |
| UC-A02 | Manage catalogue, commission and policy | Super admin | — | Create hubs, categories, approve listings; set commission rules (category, vendor, date range, priority); edit policy versions | Overlapping commission rules → highest priority wins; equal priority rejected | New version effective from a date; audit entries | FR-A1, FR-A2 |
| UC-A03 | Watch the live hub board | Hub ops | Hub assigned | Board refreshes every 30 s: slots today, vendor confirmation, booked vs boarded, no-shows, exceptions (duplicate scan, unsynced, missing balance status) | — | Exceptions acknowledged with note | FR-A10 |
| UC-A04 | Declare weather or safety stop | Hub ops | — | Select hub, area or assets, time window, reason; preview affected bookings; confirm | Boarded bookings excluded; bookings starting within 30 min flagged for phone follow-up | Affected bookings `VENDOR_CANCELLED` (reason WEATHER/SAFETY, no penalty); NTF-06 | FR-A11 |
| UC-A05 | Handle ticket or dispute | Support | Ticket open | Pick from queue by priority and SLA; request vendor evidence (24 h timer); decide: uphold (refund via policy) or reject | Refund above policy → UC-A06 | Ticket `RESOLVED`; dispute `UPHELD`/`REJECTED`; booking leaves `DISPUTED` (T-18/T-19) | FR-A3 |
| UC-A06 | Approve exceptional refund | Finance | Support request | Review evidence; approve amount and who bears it (OXP, vendor) | Reject with note | Refund queued; ledger adjustment | FR-A3 |
| UC-A07 | Reconcile gateway daily | Finance (JOB-12 prepares) | Settlement report fetched | Review mismatches between Razorpay settlements and payments/refunds | Unmatched item blocks payout lines of its booking | Day marked reconciled | FR-A13 |
| UC-A08 | Run vendor payouts | Finance maker + checker | Wednesday; previous week reconciled | Maker generates run (BR-13), reviews exceptions, submits; checker approves; worker transfers | Bank failure → line `FAILED`, retried next run | Lines `PAID`; bookings `SETTLED`; NTF-15 | FR-A13, D-20 |
| UC-A09 | Produce tax reports | Finance | Month closed | Generate GSTR-8 TCS data, 9(5) liability, commission invoices and credit notes, TDS (194-O) data, affiliate TDS | — | Exports stored with checksum | FR-A4, FR-A14 |
| UC-A10 | Manage notifications | Super admin, Support | — | See template status per channel, failed deliveries; resend on chosen channel | Template rejected → switch event to fallback (section 12.2) | Resend logged | FR-A15 |
| UC-A11 | Book on behalf of a guest (Should) | Hub ops, Support | Guest phone known | Create hold and checkout with guest's phone; system sends payment link (NTF-03) to the guest | Link expires with the hold | Same as UC-T05 with `channel = ASSISTED` | FR-A16 |
| UC-A12 | Handle privacy request | Super admin | Request open | Verify identity (OTP to registered phone); fulfil access (export JSON/PDF), correction, or erasure (anonymise) | Legal retention prevents erasure of invoice data → explain in reply | Request `CLOSED` with log | FR-A17 |
| UC-A13 | Record incident | Hub ops | — | Create incident: booking/asset, severity (S1–S3), description, photos within 2 h | S1 → immediate alert to Super admin, asset auto-suspended pending review | Incident tracked to closure | FR-A12 |
| UC-A14 | Manage staff users | Super admin | — | Create user, assign sub-role and hubs, enforce TOTP enrolment; quarterly access review report | Leaver → disable same day; sessions revoked | Audit entries | FR-A9 |

### 4.4 Affiliate

| ID | Use case | Preconditions | Main flow | Alternates and exceptions | Postconditions | BRD |
| --- | --- | --- | --- | --- | --- | --- |
| UC-F01 | Apply as affiliate | — | Phone OTP; business details, PAN, bank, GSTIN optional; locations; e-sign agreement; submit | Bank verification fails → resubmit | Application `SUBMITTED` → UC-A01 | FR-F1 |
| UC-F02 | QR scan and attribution | Affiliate `VERIFIED`; standee code `ACTIVE` | Guest opens `oxp.in/r/{code}`; API logs `referral_scan`; sets first-party cookie `oxp_ref` (7 days) and local storage; redirects to Explore. At hold creation, the latest code within 7 days is copied to the booking (BR-11) | Code inactive → redirect without attribution; self-referral detected at checkout (phone matches affiliate staff) → attribution removed | Booking carries `affiliate_location_id`; referral `PENDING` | FR-F1, FR-F4 |
| UC-F03 | View dashboard | Signed in | Scans, bookings, conversion, fees Pending/Earned/Paid per standee and month; referral list with masked refs | — | — | FR-F2, FR-F7 |
| UC-F04 | Statement, invoice and payout | Month closed | 1st: statement generated; GST-registered affiliate uploads invoice by 5th; payout by 10th if ≥ ₹500 | No invoice from registered affiliate → payout held to next cycle | Fees `PAID`; TDS recorded | FR-F5, FR-F6 |
| UC-F05 | Assisted booking (Should) | Signed in | Affiliate enters listing, slot, guests, guest phone; system creates hold and sends payment link to guest | Guest does not pay → hold expires | Booking attributed with `channel = AFFILIATE_ASSISTED` | FR-F8 |
| UC-F06 | Attribution dispute (Should) | Within 30 days of booking | Affiliate submits booking ref and evidence; Support decides in 5 working days | — | Referral reassigned or rejected | FR-F9 |

---

## 5. Booking state machine

### 5.1 States

| Code | BRD state | Terminal | Units counted as |
| --- | --- | --- | --- |
| `HELD` | Held | No | held |
| `PAYMENT_PENDING` | Payment pending | No | held |
| `EXPIRED` | Expired | Yes, unless a late payment arrives | none |
| `CONFIRMED` | Confirmed | No | confirmed |
| `RESCHEDULE_PENDING` | Reschedule pending | No | confirmed (old slot) + held (new slot) |
| `VENDOR_CANCELLED` | Vendor cancelled | No | confirmed until resolved (slot is blocked anyway) |
| `CANCELLED` | Cancelled | No (waits for refund or settlement) | none |
| `REFUND_PENDING` | Refund pending | No | none |
| `REFUNDED` | Refunded | Yes if nothing was kept; otherwise waits for settlement | none |
| `BOARDED` | Boarded | No | confirmed |
| `NO_SHOW` | No-show | No | confirmed |
| `COMPLETED` | Completed | No | confirmed |
| `DISPUTED` | Disputed | No | confirmed |
| `SETTLED` | Settled | Yes | confirmed or none |

### 5.2 Diagram

```mermaid
stateDiagram-v2
  [*] --> HELD: T-01 hold created
  HELD --> PAYMENT_PENDING: T-02 checkout submitted
  HELD --> EXPIRED: T-03 hold expired
  PAYMENT_PENDING --> EXPIRED: T-03 window expired
  PAYMENT_PENDING --> CONFIRMED: T-04 payment captured
  EXPIRED --> CONFIRMED: T-05 late payment, capacity free
  EXPIRED --> REFUND_PENDING: T-06 late payment, sold out
  CONFIRMED --> RESCHEDULE_PENDING: T-07 new slot costs more
  RESCHEDULE_PENDING --> CONFIRMED: T-08 paid or lapsed
  CONFIRMED --> VENDOR_CANCELLED: T-09 vendor or weather
  CONFIRMED --> CANCELLED: T-10 guest or staff cancels
  VENDOR_CANCELLED --> CANCELLED: T-11 refund chosen or timeout
  VENDOR_CANCELLED --> CONFIRMED: T-12 substitute accepted
  CANCELLED --> REFUND_PENDING: T-21 refund due
  CANCELLED --> SETTLED: T-20 fee kept, paid out
  REFUND_PENDING --> REFUNDED: T-13 gateway confirms
  REFUNDED --> SETTLED: T-22 fee kept, paid out
  REFUNDED --> [*]
  CONFIRMED --> BOARDED: T-14 ticket scanned
  CONFIRMED --> NO_SHOW: T-15 marked after grace
  BOARDED --> COMPLETED: T-16 slot end + 2 h
  NO_SHOW --> COMPLETED: T-16 48 h, no dispute
  NO_SHOW --> DISPUTED: T-17
  COMPLETED --> DISPUTED: T-17 within 48 h
  DISPUTED --> COMPLETED: T-18 rejected
  DISPUTED --> REFUND_PENDING: T-19 upheld
  COMPLETED --> SETTLED: T-20 payout paid
  SETTLED --> [*]
  EXPIRED --> [*]
```

### 5.3 Transitions

| ID | From → To | Trigger (actor) | Guard | Actions and side effects |
| --- | --- | --- | --- | --- |
| T-01 | — → `HELD` | `POST /holds` (traveller, staff, affiliate) | BR-10 capacity, BR-17 hold limits | Atomic `units_held += n`; snapshot price, commission (BR-15), policy version, affiliate attribution (BR-11); `hold_expires_at = now + 10 min` |
| T-02 | `HELD` → `PAYMENT_PENDING` | `POST /bookings/{id}/checkout` | Not expired; VR rules pass | Create Razorpay order; `payment` `CREATED`; extend hold to ≥ now + 15 min |
| T-03 | `HELD`/`PAYMENT_PENDING` → `EXPIRED` | JOB-01 | `hold_expires_at < now` and no captured payment | `units_held -= n`; analytics `hold_expired` |
| T-04 | `PAYMENT_PENDING` → `CONFIRMED` | Webhook `payment.captured`/`order.paid`, or verify fetch | Payment amount = `amount_due_now`; booking locked | `units_held -= n`, `units_confirmed += n`; `confirmed_at`; ticket v1; NTF-01, NTF-02; referral `PENDING`; ledger lines `ADVANCE_COLLECTED` |
| T-05 | `EXPIRED` → `CONFIRMED` | Late webhook | Atomic re-acquire succeeds | As T-04 |
| T-06 | `EXPIRED` → `REFUND_PENDING` | Late webhook | Re-acquire fails | Full refund created; NTF-12 |
| T-07 | `CONFIRMED` → `RESCHEDULE_PENDING` | `POST /reschedule` with positive difference | BR-06 guards | Hold new slot 10 min; order for difference |
| T-08 | `RESCHEDULE_PENDING` → `CONFIRMED` | Difference captured, or hold lapsed (JOB-01) | — | Paid: move to new slot, release old, `reschedule_count += 1`, ticket version + 1, NTF-04. Lapsed: release new hold |
| T-09 | `CONFIRMED` → `VENDOR_CANCELLED` | Vendor (UC-V10), Hub ops (UC-A04), JOB-08 (min guests) | Not boarded | `decision_deadline`; NTF-06; penalty line if reason is vendor-fault (BR-09) |
| T-10 | `CONFIRMED` → `CANCELLED` | Traveller, Support, Super admin | Valid quote (BR-05) | Release units; ticket `VOID`; retained split (BR-07); NTF-05 |
| T-11 | `VENDOR_CANCELLED` → `CANCELLED` | Traveller choice or JOB-06 at deadline | — | Release units; refund 100% of amount paid (BR-08) |
| T-12 | `VENDOR_CANCELLED` → `CONFIRMED` | Traveller accepts substitute | Substitute hold succeeds | Booking moves to substitute slot (vendor may change); value unchanged; ticket version + 1; NTF-04 |
| T-13 | `REFUND_PENDING` → `REFUNDED` | Webhook `refund.processed` (all refunds of booking) | — | Ledger `REFUND`; NTF-08 |
| T-14 | `CONFIRMED` → `BOARDED` | Check-in (online or sync) | Ticket valid, version match, window | `boarded_at`, `guests_boarded` |
| T-15 | `CONFIRMED` → `NO_SHOW` | Vendor | now ≥ start + grace | NTF-10; `dispute_deadline = now + 48 h` |
| T-16 | `BOARDED`/`NO_SHOW` → `COMPLETED` | JOB-04 | Boarded: now ≥ slot end + 2 h. No-show: dispute deadline passed. Balance status set if balance due | `completed_at`; `payout_eligible_at = completed_at + 48 h`; referral `EARNED` if boarded (BR-12); review request NTF-11 |
| T-17 | `COMPLETED`/`NO_SHOW` → `DISPUTED` | Dispute raised | Within window | Payout line `ON_HOLD` |
| T-18 | `DISPUTED` → `COMPLETED` | Support rejects | — | Hold released |
| T-19 | `DISPUTED` → `REFUND_PENDING` | Support upholds | Amount ≤ policy or Finance approved | Refund created; vendor ledger adjustment; referral `CLAWED_BACK` |
| T-20 | `COMPLETED`/`CANCELLED` → `SETTLED` | Payout run paid | All payout lines for booking `PAID` | `settled_at` |
| T-21 | `CANCELLED` → `REFUND_PENDING` | Automatic after T-10/T-11 | refund > 0 | Refund created (UC-SYS2) |
| T-22 | `REFUNDED` → `SETTLED` | Payout run paid | Retained vendor share > 0 | `settled_at` |

Any transition not in this table is rejected with `409 ERR-BKG-INVALID_TRANSITION`. Every transition writes `booking_event` (from, to, actor, reason, request ID) in the same database transaction.

### 5.4 Related state machines

| Entity | States |
| --- | --- |
| `payment` | `CREATED` → `AUTHORIZED` → `CAPTURED` / `FAILED`; `CAPTURED` → `PARTIALLY_REFUNDED` / `REFUNDED` |
| `refund` | `CREATED` → `PROCESSED` / `FAILED` → `NEEDS_MANUAL` → `PAID_MANUALLY` |
| `ticket` | `ACTIVE` → `USED` / `VOID`; a new version supersedes the previous (`SUPERSEDED`) |
| `slot` | `OPEN` → `CLOSED` (cut-off) / `BLOCKED` (vendor or weather) → `DEPARTED` → `ENDED` |
| `vendor`, `affiliate` | `DRAFT` → `SUBMITTED` → `VERIFIED` / `RETURNED`; `VERIFIED` → `SUSPENDED` (document expiry, incident) → `VERIFIED`; `CLOSED` |
| `listing` | `DRAFT` → `IN_REVIEW` → `PUBLISHED` → `PAUSED` / `BLOCKED` (auto on expiry) → `PUBLISHED`; `ARCHIVED` |
| `payout_line` | `PENDING` → `ELIGIBLE` → `IN_RUN` → `PAID` / `FAILED`; any → `ON_HOLD` → previous |
| `referral` | `PENDING` → `EARNED` → `IN_STATEMENT` → `PAID`; `PENDING` → `VOID`; `EARNED`/`PAID` → `CLAWED_BACK` |
| `support_ticket` | `OPEN` → `AWAITING_VENDOR` / `AWAITING_GUEST` → `OPEN` → `RESOLVED` → `CLOSED` (auto after 7 days) |

---

## 6. Business rules and calculations

All amounts in paise. `V` = booking value, `c` = frozen commission rate, `g` = GST rate on commission (1800 bps), `w` = gateway fee rate estimate (236 bps, configurable).

| ID | Rule | Specification |
| --- | --- | --- |
| BR-01 | Booking value | Private: `V = listing.private_price` per slot. Shared: `V = shared_price × (adults + minors)` (child pricing is a Should). Prices are tax-inclusive. `V` frozen at T-01. |
| BR-02 | Cheaper mode hint | If both modes are open for the slot and the alternative total for the same group is lower, show "Private boat costs ₹X for your group" or the reverse. No automatic switch. |
| BR-03 | Amount due now **[A-1]** | Full: `V`. Advance: `roundUpTo1000paise( max( V × 3000/10000 , V × c × (1 + g) / (1 − w) ) )`. Never above `V`. Example: V = 240000, c = 2000 → max(72000, 58009) → 72000. |
| BR-04 | Balance due | `balance_due = V − Σ captured online payments for the booking`. |
| BR-05 | Guest cancellation fee **[A-4]** | `h = hours from now to slot start`. `h > 48`: `fee = Σ actual gateway fee + tax charged on captured payments` (from Razorpay `fee` + `tax`). `24 < h ≤ 48`: `fee = 2500 bps × V`. `h ≤ 24`, or No-show: `fee = 3000 bps × V`. `refund = max(0, paid_online − fee)`; `retained = paid_online − refund`. No collection is made if `paid_online < fee`. Band boundaries use slot start in IST; `h = 48.0` falls in the 24–48 band. |
| BR-06 | Reschedule **[A-5]** | Allowed if `CONFIRMED`, `reschedule_count = 0`, `h ≥ 24`, same listing and mode, new slot date within 90 days of original. `ΔV = V_new − V_old`. If `ΔV > 0`: guest pays `ΔV` online (T-07). If `ΔV ≤ 0`: `V = V_new`; `refund = max(0, paid_online − V_new)`; balance recomputed. Commission rate and policy stay frozen. Second request = cancellation (BR-05) plus new booking. |
| BR-07 | Retained fee split | Band `> 48 h`: retained is OXP's (covers gateway), no commission, no vendor share. Other bands and No-show: `commission = retained × c`; `gst_on_commission = commission × g`; `vendor_share = retained − commission − gst_on_commission − tcs − tds`. OXP never refunds commission it did not earn: on full refund all commission lines are reversed with a credit note. |
| BR-08 | Vendor or OXP cancellation | Guest gets 100% of `paid_online`, including gateway fee. Weather/safety: OXP bears gateway fee. Vendor-fault: gateway fee charged to vendor ledger. Substitute: guest pays nothing more; substitute vendor is paid on the original `V` (vendor accepts when offering). |
| BR-09 | Vendor penalty **[A-4]** | Reasons `BREAKDOWN`, `OVERBOOKED`, `OTHER`: ledger line `PENALTY = −1000 bps × V`. Hub ops may waive with reason (audited). |
| BR-10 | Capacity and mode | Per slot: `capacity_units` = asset seats. Private booking consumes all units and sets `sale_mode = PRIVATE`; shared consumes seats and sets `sale_mode = SHARED`. A slot in `PRIVATE` mode accepts no more bookings; a slot in `SHARED` mode accepts no private booking. `sale_mode` returns to `OPEN` when all its bookings are released. Invariant: `units_held + units_confirmed ≤ capacity_units`. |
| BR-11 | Affiliate attribution **[A-6]** | Last scan within 7 days on the device (cookie/local storage) at T-01; or, if none, last scan linked to the verified phone within 7 days (Should). Self-referral: guest phone in affiliate's staff list, or affiliate is the listing's vendor → no attribution. |
| BR-12 | Affiliate fee **[A-6]** | `fee = 500 bps × (V − vendor GST component)`, earned at T-16 only if `boarded_at` is set; clawed back on T-19. No fee on cancelled bookings. |
| BR-13 | Vendor payout run **[A-7]** | Weekly run each Wednesday 10:00 IST. Includes lines with `payout_eligible_at ≤ run_time`, `completed_at ≤ previous Sunday 23:59:59 IST`, not `ON_HOLD`; and cancellation vendor shares whose refunds are processed. `net = Σ OXP-collected owed to vendor − commission − GST on commission − TCS − TDS − penalties ± adjustments`. Negative net carries forward; after 30 days Finance invoices the vendor. |
| BR-14 | Payout holds | Line `ON_HOLD` while: booking `DISPUTED`; `CHECKIN_UNSYNCED`; vendor bank changed < 48 h ago; reconciliation mismatch on any payment of the booking; vendor `SUSPENDED`. |
| BR-15 | Commission resolution | Most specific active rule at T-01 wins: vendor + category + date range > vendor + category > category + date range > category default. Same specificity, overlapping → configuration rejected. |
| BR-16 | Tax lines **[A-8]** | GST on commission 18%. TCS: if vendor has GSTIN, `tcs = 50 bps × taxable_value`, where `taxable_value` base is configurable (`FULL_VALUE` or `OXP_COLLECTED_ONLY`, default `FULL_VALUE` until CA rules). TDS (income tax, e-commerce): `10 bps × V` including amounts paid at venue; `500 bps` if PAN missing or inoperative; exemption flag for individual/HUF vendors under ₹5 lakh/year with PAN. Categories flagged `gst_9_5 = true` cannot be instantly booked. |
| BR-17 | Hold limits | Max 3 active holds per device and per phone; max 10 holds per IP per 10 minutes. |
| BR-18 | Grace and windows | No-show grace default 15 min (listing-level, 0–60). Scan window: slot start − 60 min to slot end. Dispute windows: 48 h after No-show or Completed. |
| BR-19 | Shared minimum **[Should]** | At cut-off (listing `cutoff_hours`, default 3 h), if shared seats confirmed < `min_guests`: bookings → `VENDOR_CANCELLED` reason `MIN_NOT_MET` (no penalty); options: other slot, upgrade to private paying difference, or refund. |
| BR-20 | Notification timing | Reminders at slot start − 24 h and − 2 h, skipped if booking made inside that window. Quiet hours 22:00–07:00 IST for non-urgent messages; urgent (cancellations, payment) always sent. |

### 6.1 Worked example (from BRD)

`V = 240000`, `c = 2000`, Advance, affiliate-attributed, vendor GST-registered, TCS base `FULL_VALUE`.

| Line | Formula | Paise |
| --- | --- | --- |
| Amount due now | BR-03 | 72000 |
| Balance at venue | V − 72000 | 168000 |
| Commission | V × 20% | 48000 |
| GST on commission | 48000 × 18% | 8640 |
| TCS (upper bound) | V × 0.5% | 1200 |
| TDS | V × 0.1% | 240 |
| Vendor payout from OXP | 72000 − 48000 − 8640 − 1200 − 240 | 13920 |
| Gateway fee (actual, borne by OXP) | from Razorpay | ≈ 1700 |
| Affiliate fee | V × 5% (example ignores vendor GST component) | 12000 |

Guest cancels 30 h before start: fee = 60000, refund = 72000 − 60000 = 12000, retained 60000 → commission 12000, GST 2160, TCS/TDS on the retained value per CA ruling, vendor share ≈ 45840 before TCS/TDS.

---

## 7. Validation rules

| ID | Field / object | Rule | Error code |
| --- | --- | --- | --- |
| VR-01 | Lead name | 2–80 chars, letters, spaces, `.'-`; trimmed | `ERR-VAL-NAME` |
| VR-02 | Phone | Valid E.164 via libphonenumber; Indian mobiles start 6–9, 10 digits | `ERR-VAL-PHONE` |
| VR-03 | Email | RFC 5322 practical subset, ≤ 254 chars, domain has MX (async warning only) | `ERR-VAL-EMAIL` |
| VR-04 | Adults | Integer ≥ 1; adults + minors ≤ remaining units (shared) or ≤ asset capacity (private) | `ERR-VAL-GUESTS` |
| VR-05 | Minors | Integer ≥ 0; only count stored | `ERR-VAL-GUESTS` |
| VR-06 | Age confirmation | `lead_is_adult = true` required | `ERR-VAL-AGE` |
| VR-07 | Booking consent | Required, with notice version ID | `ERR-VAL-CONSENT` |
| VR-08 | Marketing consent | Optional, default false, never pre-ticked | — |
| VR-09 | Payment plan | `ADVANCE` or `FULL`; `ADVANCE` only if listing allows and slot start > now + 2 h | `ERR-VAL-PLAN` |
| VR-10 | Slot | `OPEN`, start > now + cut-off, listing `PUBLISHED`, vendor `VERIFIED` | `ERR-INV-SLOT_CLOSED` |
| VR-11 | Date range | Booking date ≤ today + 90 days | `ERR-VAL-DATE` |
| VR-12 | OTP | 6 digits; ≤ 5 attempts; expires 5 min | `ERR-AUTH-OTP_INVALID` / `_EXPIRED` / `_LOCKED` |
| VR-13 | Payment amount | Captured amount = order amount = `amount_due_now`; currency INR | `ERR-PAY-AMOUNT_MISMATCH` (alert) |
| VR-20 | PAN | `^[A-Z]{5}[0-9]{4}[A-Z]$` | `ERR-VAL-PAN` |
| VR-21 | GSTIN | 15 chars, state code 01–38, embedded PAN matches PAN, checksum valid | `ERR-VAL-GSTIN` |
| VR-22 | IFSC | `^[A-Z]{4}0[A-Z0-9]{6}$`; bank account verified by penny drop | `ERR-VAL-BANK` |
| VR-23 | Documents | PDF/JPG/PNG ≤ 10 MB; expiry date > today + 7 days on upload | `ERR-VAL-DOC` |
| VR-24 | Asset capacity | Integer 1–60 | `ERR-VAL-CAPACITY` |
| VR-25 | Listing duration | 30–720 min, multiple of 15; one value per listing (D-8) | `ERR-VAL-DURATION` |
| VR-26 | Prices | Private ≥ ₹100; shared ≥ ₹50; shared × capacity ≥ private (avoid inversion, D-7) warning only | `ERR-VAL-PRICE` |
| VR-27 | Slot overlap | Slots on one asset may not overlap (start, start + duration + turnaround 15 min) | `ERR-VAL-SLOT_OVERLAP` |
| VR-28 | Photos | 3–15 per listing, JPG/WebP, ≥ 1200 px wide, ≤ 8 MB | `ERR-VAL-PHOTO` |
| VR-29 | Boarding point | Lat/long inside the hub's polygon | `ERR-VAL-LOCATION` |
| VR-30 | Mandatory documents by category | Boats: registration, survey, insurance, operator registration. Kayak/canoe: operator registration, insurance. E-bike: trade licence, insurance. Village experience: trade licence or panchayat licence, insurance. (List owned by Lawyer, D-23) | `ERR-VAL-DOC_MISSING` |
| VR-31 | Review | Booking completed with `boarded_at`; ≤ 30 days; 1–5 stars; ≤ 1000 chars | `ERR-VAL-REVIEW` |
| VR-32 | Commission rule | 0–4000 bps; no same-specificity overlap | `ERR-VAL-COMMISSION` |
| VR-33 | Weather stop | Window end > start; ≤ 24 h; at least one asset | `ERR-VAL-STOP` |

---

## 8. Data model and ERD

PostgreSQL 16. All tables have `id uuid primary key`, `created_at`, `updated_at`; soft-delete only where stated. Money columns are `bigint` paise; rates `integer` bps.

### 8.1 ERD

```mermaid
erDiagram
  HUB ||--o{ VENDOR : "operates in"
  HUB ||--o{ LISTING : contains
  CATEGORY ||--o{ LISTING : classifies
  VENDOR ||--o{ VENDOR_DOCUMENT : uploads
  VENDOR ||--o{ ASSET : owns
  VENDOR ||--o{ LISTING : offers
  VENDOR ||--o{ APP_USER : "has staff"
  ASSET ||--o{ SLOT : "runs"
  LISTING ||--o{ SLOT_RULE : schedules
  LISTING ||--o{ SLOT : "sold as"
  SLOT ||--o{ BOOKING : holds
  TRAVELLER ||--o{ BOOKING : makes
  BOOKING ||--o{ BOOKING_EVENT : logs
  BOOKING ||--o{ PAYMENT : "paid by"
  PAYMENT ||--o{ REFUND : "refunded by"
  BOOKING ||--o{ TICKET : issues
  TICKET ||--o{ CHECKIN : "scanned as"
  BOOKING ||--o{ LEDGER_ENTRY : "accounts in"
  LEDGER_ENTRY }o--o| PAYOUT_LINE : "settled by"
  PAYOUT_RUN ||--o{ PAYOUT_LINE : contains
  AFFILIATE ||--o{ AFFILIATE_LOCATION : has
  AFFILIATE_LOCATION ||--o{ REFERRAL_SCAN : records
  AFFILIATE_LOCATION ||--o{ BOOKING : "attributed to"
  BOOKING ||--o| REFERRAL : earns
  REFERRAL }o--o| AFFILIATE_STATEMENT : "listed in"
  BOOKING ||--o{ SUPPORT_TICKET : raises
  SUPPORT_TICKET ||--o| DISPUTE : escalates
  BOOKING ||--o{ NOTIFICATION : triggers
  TRAVELLER ||--o{ CONSENT : gives
  TRAVELLER ||--o{ PRIVACY_REQUEST : files
  COMMISSION_RULE }o--|| CATEGORY : "applies to"
  POLICY_VERSION ||--o{ BOOKING : "frozen on"
  WEATHER_STOP ||--o{ BOOKING : cancels
  INCIDENT }o--o| BOOKING : concerns
```

### 8.2 Tables

| Table | Key columns | Constraints and indexes |
| --- | --- | --- |
| `hub` | code (`ALP`, `KOC`), name, polygon (PostGIS), timezone, active | unique(code) |
| `category` | code, name, `gst_9_5` bool, instant_bookable bool, required_doc_types[] | unique(code) |
| `vendor` | legal_name, trade_name, address, pan, gstin, gst_registered, bank_account_ref (tokenised at payout provider), bank_verified_at, bank_changed_at, grievance_contact, status, hub_id, agreement_version, agreement_signed_at, tds_exempt_flag, language | unique(pan); index(status) |
| `vendor_document` | vendor_id, asset_id null, doc_type, file_key, issued_on, expires_on, status (`PENDING`,`APPROVED`,`REJECTED`,`EXPIRED`), reviewed_by | index(expires_on) where status = APPROVED |
| `asset` | vendor_id, type, name, registration_no, capacity_units, safety_checklist jsonb, boarding_point geography, active | unique(vendor_id, registration_no) |
| `listing` | vendor_id, hub_id, category_id, slug, title, description, inclusions[], duration_min, modes_allowed (`PRIVATE`,`SHARED`), private_price, shared_price, min_guests_shared, cutoff_hours, grace_min, advance_allowed, status, published_at | unique(slug); index(hub_id, category_id, status) |
| `listing_asset` | listing_id, asset_id | pk(listing_id, asset_id) |
| `slot_rule` | listing_id, asset_id, weekdays int[], start_times time[], valid_from, valid_to | — |
| `slot` | listing_id, asset_id, starts_at, ends_at, capacity_units, units_held, units_confirmed, sale_mode (`OPEN`,`PRIVATE`,`SHARED`), private_price, shared_price, status, vendor_confirmed_at, checkin_lead_device_id, blocked_reason | **check(units_held ≥ 0 and units_confirmed ≥ 0 and units_held + units_confirmed ≤ capacity_units)**; exclusion constraint on (asset_id, tstzrange(starts_at, ends_at + 15 min)) using gist; index(listing_id, starts_at) |
| `traveller` | phone (unique), email, name, locale, anonymised_at | unique(phone) where anonymised_at is null |
| `booking` | ref (unique), traveller_id, slot_id, listing_id, vendor_id, mode, adults, minors, units, state, value, amount_due_now, paid_online, balance_due, balance_status, plan, commission_bps, gst_bps, policy_version_id, hold_expires_at, decision_deadline, dispute_deadline, confirmed_at, boarded_at, guests_boarded, completed_at, payout_eligible_at, settled_at, reschedule_count, cancel_reason, cancelled_by, affiliate_location_id, channel (`WEB`,`ASSISTED`,`AFFILIATE_ASSISTED`), version (optimistic lock), flags text[] | index(state, hold_expires_at); index(slot_id); index(traveller_id); index(vendor_id, completed_at) |
| `booking_event` | booking_id, from_state, to_state, actor_type, actor_id, reason, request_id, payload jsonb | append-only; index(booking_id, created_at) |
| `payment` | booking_id, purpose (`INITIAL`,`RESCHEDULE_DIFF`,`BALANCE`), rzp_order_id, rzp_payment_id, amount, status, method, fee, tax, captured_at, raw jsonb | unique(rzp_order_id); unique(rzp_payment_id) |
| `refund` | payment_id, booking_id, amount, reason, rzp_refund_id, status, attempts, manual_reference | unique(rzp_refund_id) |
| `ticket` | booking_id, version, token_hash, status, issued_at, pdf_key | unique(booking_id, version); unique(token_hash) |
| `checkin` | ticket_id, booking_id, device_id, client_scan_id, scanned_at (device), received_at, mode (`ONLINE`,`OFFLINE`), result (`ACCEPTED`,`DUPLICATE`,`REJECTED`), guests_boarded, balance_status | unique(client_scan_id); **unique(booking_id) where result = 'ACCEPTED'** |
| `device` | owner_user_id, vendor_id, label, public_id, revoked_at, last_seen_at | — |
| `ledger_entry` | booking_id, party (`VENDOR`,`AFFILIATE`,`OXP`,`GOVT`), party_id, type (`ADVANCE_COLLECTED`,`BALANCE_ONLINE`,`COMMISSION`,`GST_ON_COMMISSION`,`TCS`,`TDS`,`PENALTY`,`REFUND`,`ADJUSTMENT`,`AFFILIATE_FEE`,`GATEWAY_FEE`,`CASH_COLLECTED_MEMO`), amount (signed), payout_line_id null, reversal_of null | append-only; corrections by reversal entries |
| `payout_run` | period_start, period_end, status (`DRAFT`,`SUBMITTED`,`APPROVED`,`PROCESSING`,`DONE`), maker_id, checker_id | checker_id ≠ maker_id |
| `payout_line` | payout_run_id, vendor_id, amount, status, transfer_ref, failure_reason, hold_reasons[] | unique(payout_run_id, vendor_id) |
| `commission_rule` | category_id, vendor_id null, valid_from, valid_to null, rate_bps, priority, created_by | gist exclusion against same-specificity overlap |
| `policy_version` | version, cancellation_bands jsonb, reschedule jsonb, vendor_penalty_bps, effective_from | unique(version) |
| `affiliate` | legal_name, pan, gstin, bank_account_ref, status, agreement_signed_at, staff_phones[] | unique(pan) |
| `affiliate_location` | affiliate_id, name, address, code (8 chars base32), status | unique(code) |
| `referral_scan` | affiliate_location_id, device_hash, ip_hash, user_agent_hash, scanned_at | index(affiliate_location_id, scanned_at); hashes salted, raw IP not stored |
| `referral` | booking_id, affiliate_location_id, fee_base, fee_bps, fee_amount, status, statement_id | unique(booking_id) |
| `affiliate_statement` | affiliate_id, month, total, tds, invoice_file_key, status, paid_at | unique(affiliate_id, month) |
| `support_ticket` | booking_id null, raised_by_type/id, topic, priority, status, first_response_due, resolution_due, first_responded_at, resolved_at, assignee_id | index(status, priority, resolution_due) |
| `dispute` | support_ticket_id, booking_id, type, vendor_response_due, decision, decided_by, decided_at | — |
| `notification` | event_code, booking_id null, recipient_type/id, channel, template_id, status (`QUEUED`,`SENT`,`DELIVERED`,`READ`,`FAILED`), provider_message_id, attempt, fallback_of null | index(status, created_at); unique(provider_message_id) |
| `template` | event_code, channel, locale, provider_template_name, status (`APPROVED`,`PENDING`,`REJECTED`,`PAUSED`), dlt_template_id | unique(event_code, channel, locale) |
| `consent` | traveller_id, purpose (`BOOKING`,`MARKETING`), notice_version, given_at, withdrawn_at, source | — |
| `privacy_request` | traveller_id, type, status, due_at, closed_at, notes | — |
| `enquiry` | phone, name, hubs[], duration, cab_need, notes, status, assignee_id | — |
| `review` | booking_id, rating, text, status, vendor_reply | unique(booking_id) |
| `weather_stop` | hub_id, asset_ids[], window, reason, declared_by | — |
| `incident` | booking_id null, asset_id null, severity, description, photos[], status | — |
| `app_user` | type (`STAFF`,`VENDOR_OWNER`,`VENDOR_STAFF`,`AFFILIATE`), phone, email, name, role, hub_ids[], vendor_id, affiliate_id, totp_secret_enc, disabled_at | unique(phone, type) |
| `idempotency_key` | key, scope, request_hash, response_status, response_body, expires_at | pk(scope, key) |
| `webhook_event` | provider, event_id, type, received_at, processed_at, payload | pk(provider, event_id) |
| `audit_log` | actor_id, actor_type, action, entity, entity_id, before jsonb, after jsonb, ip, request_id | append-only; partitioned monthly; no UPDATE/DELETE grants |
| `outbox` | aggregate, aggregate_id, event_type, payload, published_at | transactional outbox for queue publishing |

---

## 9. API specification (`/api/v1`)

### 9.1 Conventions

| Topic | Rule |
| --- | --- |
| Base URL | `https://api.oxp.in/api/v1` (domain illustrative) |
| Format | JSON, UTF-8, `camelCase` fields; money as integer paise with `currency` |
| Auth | `Authorization: Bearer <access token>` (JWT, 15 min). Refresh by httpOnly cookie at `POST /auth/refresh`. Public endpoints marked `public`. |
| Roles | `TRAVELLER`, `VENDOR_OWNER`, `VENDOR_STAFF`, `AFFILIATE`, `STAFF_SUPER`, `STAFF_VERIFY`, `STAFF_HUBOPS`, `STAFF_SUPPORT`, `STAFF_FINANCE` (section 15.2) |
| Idempotency | All `POST` that create or change money or state require `Idempotency-Key` (UUID). Same key + same body within 24 h returns the stored response; same key + different body → `422 ERR-IDEMPOTENCY_MISMATCH`. |
| Concurrency | Mutable resources return `ETag` (booking `version`); updates may send `If-Match`; mismatch → `412`. |
| Pagination | Cursor: `?limit=20&cursor=...`; response `{ data: [...], nextCursor }` |
| Errors | Section 14.1 envelope |
| Versioning | Breaking changes only in `/api/v2`; additive fields allowed in v1 |
| Docs | OpenAPI 3.1 generated from code, published per environment |

### 9.2 Endpoint catalogue

| # | Method and path | Role | Purpose | UC |
| --- | --- | --- | --- | --- |
| 1 | `GET /hubs` | public | Active hubs, categories | UC-T01 |
| 2 | `GET /listings` | public | Search listings | UC-T01 |
| 3 | `GET /listings/{slug}` | public | Listing detail | UC-T02 |
| 4 | `GET /listings/{id}/slots?date=` | public | Slots with availability | UC-T02 |
| 5 | `POST /auth/otp` | public | Send OTP | UC-T04 |
| 6 | `POST /auth/otp/verify` | public | Verify OTP, issue tokens | UC-T04 |
| 7 | `POST /auth/refresh`, `POST /auth/logout` | any | Session | — |
| 8 | `POST /holds` | public* | Create hold (*device token required; auth optional) | UC-T03 |
| 9 | `DELETE /holds/{bookingId}` | owner | Release hold early | UC-T03 |
| 10 | `POST /bookings/{id}/checkout` | TRAVELLER | Submit contact, consent, plan; create order | UC-T05 |
| 11 | `POST /payments/verify` | TRAVELLER | Verify checkout signature | UC-T05 |
| 12 | `GET /bookings/{id}` | owner, staff | Booking detail | UC-T05, UC-T07 |
| 13 | `GET /me/bookings` | TRAVELLER | My trips | UC-T07 |
| 14 | `GET /bookings/{id}/ticket` | owner | QR token, PDF link | UC-T06 |
| 15 | `POST /bookings/{id}/cancel/quote` | owner, SUPPORT, SUPER | Cancellation quote | UC-T09 |
| 16 | `POST /bookings/{id}/cancel` | owner, SUPPORT, SUPER | Cancel | UC-T09 |
| 17 | `POST /bookings/{id}/reschedule/quote` | owner, SUPPORT | Reschedule quote | UC-T08 |
| 18 | `POST /bookings/{id}/reschedule` | owner, SUPPORT | Reschedule | UC-T08 |
| 19 | `POST /bookings/{id}/vendor-cancellation/decision` | owner | Refund or substitute | UC-T10 |
| 20 | `POST /bookings/{id}/balance-payment` | owner | Order for balance | UC-T12 |
| 21 | `POST /bookings/{id}/review` | owner | Review | UC-T13 |
| 22 | `GET/POST /support/tickets`, `POST /support/tickets/{id}/messages` | any | Tickets and disputes | UC-T11, UC-A05 |
| 23 | `POST /enquiries` | public | Custom trip enquiry | UC-T14 |
| 24 | `GET /me/privacy`, `POST /me/consents/{purpose}/withdraw`, `POST /me/privacy-requests` | TRAVELLER | Privacy centre | UC-T15 |
| 25 | `POST /webhooks/razorpay` | Razorpay (signature) | Payment and refund events | UC-SYS1, UC-SYS2 |
| 26 | `POST /webhooks/whatsapp`, `GET /webhooks/whatsapp` (verify) | Meta (signature) | Message and template status | section 12 |
| 27 | `POST /webhooks/sms` | SMS provider (token) | Delivery reports | section 12 |
| 28 | `GET /r/{code}` | public | Affiliate scan redirect | UC-F02 |
| 29 | `POST /vendor/applications`, `PUT /vendor/profile`, `POST /vendor/documents` | VENDOR_OWNER | Onboarding | UC-V01 |
| 30 | `CRUD /vendor/assets`, `/vendor/listings`, `/vendor/slot-rules` | VENDOR_OWNER | Supply | UC-V02 |
| 31 | `GET /vendor/calendar?from=&to=` | VENDOR_* | Calendar | UC-V03 |
| 32 | `POST /vendor/days/{date}/confirm` | VENDOR_OWNER | Confirm day | UC-V03 |
| 33 | `POST /vendor/slots/{id}/block`, `/unblock` | VENDOR_OWNER | Block | UC-V03 |
| 34 | `GET /vendor/events` (SSE) | VENDOR_* | Live alerts | UC-V04 |
| 35 | `GET /vendor/slots/{id}/manifest` | VENDOR_* | Offline manifest | UC-V05 |
| 36 | `POST /checkins` | VENDOR_*, HUBOPS | Online scan | UC-V06 |
| 37 | `POST /checkins/sync` | VENDOR_* | Offline sync | UC-V07 |
| 38 | `POST /checkins/{id}/balance` | VENDOR_* | Balance status | UC-V08 |
| 39 | `POST /vendor/bookings/{id}/no-show` | VENDOR_* | Mark no-show | UC-V09 |
| 40 | `POST /vendor/cancellations` | VENDOR_OWNER | Cancel slots | UC-V10 |
| 41 | `POST /vendor/price-changes` | VENDOR_OWNER | Price change request | UC-V11 |
| 42 | `GET /vendor/ledger`, `GET /vendor/statements`, `GET /vendor/tax-documents` | VENDOR_OWNER | Money | UC-V12 |
| 43 | `CRUD /vendor/staff`, `DELETE /vendor/devices/{id}` | VENDOR_OWNER | Staff | UC-V13 |
| 44 | `GET /admin/verification`, `POST /admin/verification/{id}/decision` | VERIFY, SUPER | Verification | UC-A01 |
| 45 | `CRUD /admin/hubs`, `/admin/categories`, `/admin/listings/{id}/decision`, `/admin/commission-rules`, `/admin/policies` | SUPER | Catalogue and policy | UC-A02 |
| 46 | `GET /admin/hubs/{id}/live` | HUBOPS | Live board | UC-A03 |
| 47 | `POST /admin/weather-stops/preview`, `POST /admin/weather-stops` | HUBOPS | Weather stop | UC-A04 |
| 48 | `GET /admin/bookings?query=` | staff | Booking search | — |
| 49 | `POST /admin/refunds/{id}/approve` | FINANCE | Exceptional refund | UC-A06 |
| 50 | `GET /admin/reconciliation?date=`, `POST /admin/reconciliation/{date}/close` | FINANCE | Reconciliation | UC-A07 |
| 51 | `POST /admin/payout-runs`, `POST /admin/payout-runs/{id}/submit`, `/approve` | FINANCE | Payouts | UC-A08 |
| 52 | `POST /admin/reports/{type}` (`GSTR8`, `GST_9_5`, `TDS_194O`, `TDS_AFFILIATE`, `COMMISSION_INVOICES`) | FINANCE | Tax reports | UC-A09 |
| 53 | `GET /admin/notifications`, `POST /admin/notifications/{id}/resend` | SUPER, SUPPORT | Notifications | UC-A10 |
| 54 | `POST /admin/assisted-bookings` | HUBOPS, SUPPORT | Assisted booking | UC-A11 |
| 55 | `GET/POST /admin/privacy-requests/{id}/...` | SUPER | DPDP | UC-A12 |
| 56 | `CRUD /admin/incidents` | HUBOPS | Incidents | UC-A13 |
| 57 | `CRUD /admin/users`, `GET /admin/access-review` | SUPER | Users | UC-A14 |
| 58 | `GET /admin/dashboard?from=&to=` | SUPER, FINANCE | KPIs | FR-A8 |
| 59 | `POST /partner/applications`, `GET /partner/dashboard`, `GET /partner/referrals`, `GET /partner/statements`, `POST /partner/statements/{id}/invoice` | AFFILIATE | Affiliate | UC-F01 to UC-F04 |
| 60 | `POST /partner/assisted-bookings`, `POST /partner/disputes` | AFFILIATE | Assist, dispute | UC-F05, UC-F06 |
| 61 | `GET /public-keys/qr` | public | Current and next QR verification keys | UC-V07 |

### 9.3 Key request and response shapes

**`GET /listings/{id}/slots?date=2027-02-14`**

```json
{
  "listingId": "0193f6c2-...",
  "date": "2027-02-14",
  "timezone": "Asia/Kolkata",
  "slots": [
    {
      "slotId": "0193f6c3-...",
      "startsAt": "2027-02-14T16:30:00+05:30",
      "endsAt": "2027-02-14T18:30:00+05:30",
      "status": "OPEN",
      "private": { "available": true, "price": { "amount": 240000, "currency": "INR" } },
      "shared": { "available": false, "reason": "PRIVATE_BOOKED", "seatsLeft": 0, "pricePerSeat": { "amount": 65000, "currency": "INR" } }
    }
  ]
}
```

**`POST /holds`** (headers: `Idempotency-Key`, `X-Device-Id`)

```json
{ "slotId": "0193f6c3-...", "mode": "PRIVATE", "adults": 4, "minors": 0 }
```

`201 Created`

```json
{
  "bookingId": "0193f6c4-...",
  "ref": "OXP-ALP-7K2Q9M",
  "state": "HELD",
  "holdExpiresAt": "2027-02-13T10:10:00Z",
  "value": { "amount": 240000, "currency": "INR" },
  "plans": [
    { "plan": "ADVANCE", "dueNow": 72000, "balanceAtVenue": 168000 },
    { "plan": "FULL", "dueNow": 240000, "balanceAtVenue": 0 }
  ],
  "cancellationPolicy": { "version": "2027-01", "bands": [
    { "from": "48h", "fee": "GATEWAY_FEE" }, { "from": "24h", "feeBps": 2500 }, { "from": "0h", "feeBps": 3000 } ] }
}
```

Errors: `409 ERR-INV-SOLD_OUT`, `422 ERR-VAL-GUESTS`, `429 ERR-INV-HOLD_LIMIT`, `422 ERR-INV-SLOT_CLOSED`.

**`POST /bookings/{id}/checkout`**

```json
{
  "lead": { "name": "Anand Krishnan", "email": "anand@example.com" },
  "leadIsAdult": true,
  "consents": { "booking": { "noticeVersion": "pn-2027-01" }, "marketing": false },
  "plan": "ADVANCE",
  "waiverAccepted": true
}
```

`200 OK`

```json
{
  "bookingId": "0193f6c4-...",
  "state": "PAYMENT_PENDING",
  "holdExpiresAt": "2027-02-13T10:15:00Z",
  "payment": {
    "provider": "RAZORPAY",
    "keyId": "rzp_live_xxx",
    "orderId": "order_P1a2b3c4",
    "amount": 72000,
    "currency": "INR",
    "prefill": { "contact": "+919847011223", "email": "anand@example.com", "name": "Anand Krishnan" }
  }
}
```

**`POST /payments/verify`**

```json
{ "orderId": "order_P1a2b3c4", "paymentId": "pay_Q9z8y7", "signature": "hex..." }
```

`200 { "verified": true, "bookingState": "PAYMENT_PENDING" | "CONFIRMED" }`; `400 ERR-PAY-SIGNATURE_INVALID`.

**`GET /bookings/{id}`**

```json
{
  "id": "0193f6c4-...", "ref": "OXP-ALP-7K2Q9M", "state": "CONFIRMED", "version": 7,
  "listing": { "title": "Sunset Shikara Cruise", "durationMin": 120 },
  "slot": { "startsAt": "2027-02-14T16:30:00+05:30", "boardingPoint": { "lat": 9.4981, "lng": 76.3388, "label": "Finishing Point Jetty" } },
  "vendor": { "tradeName": "Punnamada Heritage Shikara", "hostPhone": "+9198470xxxxx" },
  "guests": { "adults": 4, "minors": 0 },
  "money": { "value": 240000, "paidOnline": 72000, "balanceDue": 168000, "balanceStatus": "DUE" },
  "ticket": { "version": 1, "status": "ACTIVE" },
  "actions": ["CANCEL", "RESCHEDULE", "PAY_BALANCE", "HELP"]
}
```

`actions` is computed server-side from state, time and rules so the PWA never re-implements policy.

**`POST /bookings/{id}/cancel/quote`** → `200`

```json
{ "quoteId": "cq_01", "expiresAt": "2027-02-13T10:20:00Z", "band": "H24_48",
  "fee": 60000, "refund": 12000, "paidOnline": 72000, "currency": "INR" }
```

**`POST /bookings/{id}/cancel`** `{ "quoteId": "cq_01", "reason": "PLANS_CHANGED" }` → `200 { "state": "REFUND_PENDING", "refund": { "amount": 12000, "status": "CREATED" } }`; `409 ERR-BKG-QUOTE_STALE`.

**`POST /bookings/{id}/reschedule/quote`** `{ "newSlotId": "..." }` → `200 { "quoteId": "rq_01", "newValue": 260000, "difference": 20000, "effect": "PAY_DIFFERENCE" | "REFUND" | "BALANCE_REDUCED", "refund": 0 }`

**`GET /vendor/slots/{id}/manifest`**

```json
{
  "slotId": "0193f6c3-...", "generatedAt": "2027-02-14T10:00:00Z", "checkinLeadDeviceId": "dev_7f2",
  "qrKeyIds": ["k2027a"],
  "entries": [
    { "bookingRef": "OXP-ALP-7K2Q9M", "ticketVersion": 1, "tokenHash": "b64url-sha256",
      "adults": 4, "minors": 0, "balanceDue": 168000, "leadFirstName": "Anand", "state": "CONFIRMED" }
  ]
}
```

Only the lead's first name is included (data minimisation); full phone is fetched online on demand.

**`POST /checkins`** `{ "token": "<qr string>", "deviceId": "dev_7f2", "clientScanId": "uuid", "scannedAt": "2027-02-14T16:22:05+05:30" }`

`200 { "result": "ACCEPTED", "bookingRef": "OXP-ALP-7K2Q9M", "guests": 4, "balanceDue": 168000 }`; `409 { "result": "DUPLICATE", "firstScan": { "at": "...", "deviceLabel": "Owner phone" } }`; `422 { "result": "REJECTED", "reason": "SUPERSEDED_VERSION" | "CANCELLED" | "WRONG_SLOT" | "OUTSIDE_WINDOW" }`.

**`POST /checkins/sync`**

```json
{ "deviceId": "dev_7f2", "scans": [
  { "clientScanId": "uuid-1", "token": "...", "scannedAt": "2027-02-14T16:22:05+05:30", "guestsBoarded": 4, "balanceStatus": "COLLECTED_UPI" } ] }
```

`200 { "results": [ { "clientScanId": "uuid-1", "result": "ACCEPTED" | "DUPLICATE" | "REJECTED", "reason": null } ] }` (per-item results; the batch never fails as a whole).

**`POST /admin/weather-stops`** `{ "hubId": "...", "assetIds": ["..."], "from": "...", "to": "...", "reason": "WEATHER", "note": "IMD orange alert" , "previewToken": "..." }` → `201 { "affectedBookings": 14, "excludedBoarded": 2 }`.

**`POST /admin/payout-runs`** `{ "periodStart": "2027-02-08", "periodEnd": "2027-02-14" }` → `201 { "runId": "...", "status": "DRAFT", "vendors": 11, "total": 4523100, "onHold": [ { "vendorId": "...", "reasons": ["DISPUTED"] } ] }`.

**`GET /partner/referrals`** → `{ "data": [ { "bookingRef": "OXP-ALP-7K****", "listing": "Sunset Shikara Cruise", "date": "2027-02-14", "value": 240000, "status": "EARNED", "fee": 12000 } ], "nextCursor": null }` (no guest data).

---

## 10. Integrations

Provider event names and header names below reflect current public documentation and must be re-checked against the provider docs at build time.

### 10.1 Razorpay (payments, refunds, payouts)

| Function | API / mechanism | OXP behaviour |
| --- | --- | --- |
| Create order | Orders API (`amount` paise, `currency INR`, `receipt` = booking ID, `notes.booking_id`, `notes.purpose`) | One order per payment purpose; stored in `payment` |
| Collect | Standard Checkout (hosted; UPI intent, cards, netbanking, international cards if enabled, D-3) | Card data never touches OXP (PCI scope SAQ-A) |
| Client verify | `HMAC_SHA256(order_id + "|" + payment_id, key_secret)` = `razorpay_signature` | Signature check only; not a confirmation |
| Webhooks | `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed`; Route: transfer events; header `X-Razorpay-Signature` = HMAC-SHA256 of raw body with webhook secret | Verify, store in `webhook_event`, respond `200` within 5 s, process async |
| Capture | Auto-capture enabled on orders | Late-authorised but uncaptured payments auto-refund per gateway settings |
| Refunds | Refunds API on `payment_id` with amount; speed `normal` | `refund` row before the call; retry idempotent by stored `rzp_refund_id` lookup |
| Fees | `fee` and `tax` on payment entity | Stored; used for BR-05 band > 48 h and ledger `GATEWAY_FEE` |
| Vendor split (if eligible, D-2) | Route: transfers to linked accounts with `on_hold = true`, released when payout line `PAID` | Feature flag `payouts.mode = ROUTE` |
| Vendor split (fallback) | Payouts from OXP's current account (e.g. RazorpayX) to verified bank account; penny-drop verification at onboarding | `payouts.mode = BANK_PAYOUT` (default) |
| Settlement data | Settlements API / reports, daily | JOB-12 reconciliation |
| Test | Test mode keys in `dev`/`staging`; webhook replay tool | Contract tests on stored sample payloads |

### 10.2 WhatsApp Business Cloud API

| Function | Mechanism | OXP behaviour |
| --- | --- | --- |
| Send | `POST /{phone-number-id}/messages`, type `template`, `utility` category templates with variables and a URL button to the ticket | Template per event and locale (`en`, `ml`) |
| Status | Webhook `messages` → `statuses` (`sent`, `delivered`, `read`, `failed` with error code); signature header `X-Hub-Signature-256` (HMAC-SHA256 with app secret) | Update `notification.status`; failed or no `delivered` within 120 s → fallback (section 12.2) |
| Template status | Webhook field `message_template_status_update` (`APPROVED`, `REJECTED`, `PAUSED`, `DISABLED`) | Update `template.status`; non-approved → event switched to fallback; alert Tech lead |
| Verify endpoint | `GET /webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...` | Echo challenge if token matches |
| Opt-in | Booking consent text covers transactional WhatsApp messages; marketing requires marketing consent | — |
| Inbound | Guest replies routed to support inbox as a ticket message (Should) | — |

### 10.3 SMS (DLT-registered provider)

- Pre-requisites (BRD compliance): OXP registered as principal entity on a DLT platform, sender header (e.g. `OXPKRL`), each transactional template registered; `dlt_template_id` stored on `template`.
- Used for OTP and as fallback for NTF-01, 04, 05, 06, 08, 10, 12.
- Delivery reports via `POST /webhooks/sms` with shared token; mapped to `notification.status`.
- Message ≤ 160 GSM chars where possible; links use the OXP short domain.

### 10.4 Email

- Transactional provider with Indian or compliant region, SPF, DKIM, DMARC on the sending domain.
- Every confirmation email attaches the ticket PDF and includes the receipt; invoices as separate attachments.
- Bounce and complaint webhooks mark email `FAILED` and stop marketing mail.

### 10.5 Google Maps Platform

| Use | API |
| --- | --- |
| Boarding point map on listing and ticket | Maps JavaScript API (interactive, online) and Static Maps image cached in ticket PDF |
| Directions link | `https://www.google.com/maps/dir/?api=1&destination={lat},{lng}` (no key) |
| Vendor picks boarding point | Places Autocomplete + draggable pin; validated against hub polygon (VR-29) |

API keys restricted by HTTP referrer and API; billing alerts configured.

### 10.6 Other

| Integration | Purpose | Phase |
| --- | --- | --- |
| Penny-drop bank verification | Vendor and affiliate bank accounts | Must |
| GSTIN lookup (GST public search or a GSP) | Validate vendor GSTIN status | Should |
| E-sign | OTP-based click-wrap acceptance stored with document hash | Must (click-wrap); Aadhaar e-sign later |
| Error tracking and APM | Sentry or equivalent; OpenTelemetry traces | Must |

---

## 11. Concurrency and idempotency

### 11.1 Capacity guard (no overselling, BO-2)

Holds and confirmations change slot counters in a single conditional `UPDATE`; the check constraint on `slot` is the final guard.

```sql
-- Shared hold of n seats
UPDATE slot
SET units_held = units_held + :n,
    sale_mode  = 'SHARED'
WHERE id = :slot_id
  AND status = 'OPEN'
  AND sale_mode IN ('OPEN', 'SHARED')
  AND units_held + units_confirmed + :n <= capacity_units
RETURNING id;

-- Private hold (whole asset)
UPDATE slot
SET units_held = capacity_units,
    sale_mode  = 'PRIVATE'
WHERE id = :slot_id
  AND status = 'OPEN'
  AND sale_mode = 'OPEN'
  AND units_held = 0 AND units_confirmed = 0
RETURNING id;
```

- Zero rows returned → `ERR-INV-SOLD_OUT`. No application-level lock is needed; Redis may only be used to rate-limit.
- Confirmation (T-04) runs `units_held -= n, units_confirmed += n` in the same transaction as the booking state change, with `SELECT ... FOR UPDATE` on the booking row.
- Release (T-03, T-10) decrements and resets `sale_mode = 'OPEN'` when both counters reach 0.
- Acceptance test: 50 concurrent private holds on one slot produce exactly one `HELD` booking.

### 11.2 Booking state changes

- Every transition: `SELECT ... FOR UPDATE` on `booking`, check transition table and guard, update with `version = version + 1`, insert `booking_event`, insert `outbox` rows; commit. Side effects (notifications, refunds, transfers) are published from the outbox after commit.
- API mutations from clients carry `If-Match: <version>` where a user could act on stale data (cancel, reschedule).

### 11.3 Idempotency

| Source | Key | Store | Behaviour on repeat |
| --- | --- | --- | --- |
| Client `POST` | `Idempotency-Key` header, scoped by user/device and route | `idempotency_key` (24 h) | Return stored response |
| Razorpay webhook | Event ID (`x-razorpay-event-id` header or payload `id`) | `webhook_event` | `200`, no processing |
| Payment confirmation | `rzp_payment_id` unique | `payment` | No-op if already captured |
| Refund creation | `refund.id` (OXP) sent as Razorpay `notes.refund_id`; before retrying, fetch refunds of payment and match | `refund` | No duplicate refund |
| WhatsApp/SMS status | `provider_message_id` | `notification` | Status only moves forward (`SENT`<`DELIVERED`<`READ`; `FAILED` terminal) |
| Offline check-in | `client_scan_id` unique | `checkin` | Same result returned |
| Payout line | unique(run, vendor); transfer reference = line ID | `payout_line` | Provider rejects duplicate reference; worker checks status before retry |
| Jobs | Job ID = `{job}:{entity}:{window}` | BullMQ | Duplicate enqueue ignored |

### 11.4 Late and duplicate payments

1. Webhook for a booking in `EXPIRED`: run the hold `UPDATE` (11.1) again. Success → T-05. Failure → T-06 full refund, NTF-12.
2. Second captured payment for an `INITIAL` purpose on a `CONFIRMED` booking → refund that payment in full; Finance alert.
3. Payment captured for a cancelled booking (race with cancel) → refund in full.

### 11.5 Offline check-in merge

- Server is authoritative. For each booking, the accepted check-in is the earliest `scanned_at` among valid scans received; ties broken by `received_at`.
- If an online scan was accepted and a later-synced offline scan has an earlier `scanned_at`, the accepted record stays (first accepted wins) and the offline one is `DUPLICATE`; both create a Hub ops exception for review only.
- Device clock skew: devices send their clock offset (measured at last online call); `scanned_at` is corrected by the offset before comparison.

---

## 12. Notifications

### 12.1 Catalogue

| ID | Event | Recipient | Primary | Fallback / also | Content (variables) |
| --- | --- | --- | --- | --- | --- |
| NTF-01 | Booking confirmed | Traveller | WhatsApp | Email always; SMS if WhatsApp fails | ref, listing, date, time, boarding point link, host phone, guests, balance, ticket link |
| NTF-02 | New booking | Vendor | WhatsApp + in-portal alert | SMS | ref, slot, guests, plan, balance |
| NTF-03 | Payment link (assisted) | Traveller | WhatsApp | SMS | listing, slot, amount, link, expiry |
| NTF-04 | Rescheduled / substitute | Traveller, vendor(s) | WhatsApp | SMS + email | old and new slot, new ticket link |
| NTF-05 | Cancelled | Traveller, vendor | WhatsApp | SMS + email | ref, fee, refund amount, timeline |
| NTF-06 | Vendor or weather cancellation | Traveller | WhatsApp + SMS (both) | Email | reason, choice link, deadline |
| NTF-07 | Reminder 24 h / 2 h | Traveller | WhatsApp | SMS | time, boarding link, host phone, balance |
| NTF-08 | Refund processed / needs details | Traveller | Email + SMS | — | amount, reference, expected days |
| NTF-09 | Balance receipt | Traveller | Email + WhatsApp | SMS | amount, method, vendor |
| NTF-10 | Marked No-show | Traveller | WhatsApp + SMS | Email | dispute link, deadline |
| NTF-11 | Review request | Traveller | Email | WhatsApp (Should) | review link |
| NTF-12 | Late payment refunded | Traveller | Email + SMS | — | amount, reason |
| NTF-15 | Payout paid / statement | Vendor | WhatsApp + email | — | amount, period, statement link |
| NTF-16 | Affiliate statement / payout | Affiliate | Email | WhatsApp | month, amount, invoice request |
| NTF-20 | Daily manifest 07:00 | Vendor | WhatsApp | SMS | slots, guests, confirm link |
| NTF-21 | Day not confirmed 08:00 | Vendor | WhatsApp | SMS | confirm link |
| NTF-22 | Document expiring 30/15/7 days, expired | Vendor, affiliate | WhatsApp + email | SMS | document, date, upload link |
| NTF-30 | Verification decision | Vendor, affiliate | WhatsApp + email | SMS | decision, reasons |
| NTF-31 | Ticket update | Requester | Email + in-app | WhatsApp | status, message |
| NTF-40 | Ops alerts (duplicate scan, unsynced, refund failed, template rejected, reconciliation mismatch) | Staff | In-app + email | — | entity link |

### 12.2 Delivery and fallback algorithm

```text
on event E for recipient R:
  for each channel C in plan(E) marked "always": send(C)
  primary = first channel in plan(E)
  if template(E, primary, locale).status != APPROVED: primary = next channel
  send(primary)
  schedule check at +120 s:
     if notification(primary).status not in (DELIVERED, READ):
         send(next fallback channel) with fallback_of = primary notification id
  retries: provider 5xx or timeout → retry 3 times (30 s, 2 min, 10 min) before treating as FAILED
```

- WhatsApp error codes meaning "not a WhatsApp user" or "re-engagement required" skip directly to SMS.
- Every send is a `notification` row; the admin console (UC-A10) lists failures with resend.
- Locale: traveller's chosen locale, vendor's portal language, fallback `en`.

### 12.3 In-portal alerts

Vendor alerts use Server-Sent Events (`GET /vendor/events`) with heartbeat every 25 s and `Last-Event-ID` resume. Missed events are fetched from `GET /vendor/alerts?since=`.

### 12.4 Support SLA timers

| Priority | Topic mapping | First response due | Resolution due | Escalation |
| --- | --- | --- | --- | --- |
| P1 | On-trip problem, safety | 10 min (phone callback) | Same day | Hub ops lead at 10 min, Super admin at 30 min |
| P2 | Payment, refund | 1 h | 24 h | Finance at 4 h |
| P3 | Change, ticket resend, enquiry | 4 working h | 2 working days | Support lead at due time |
| P4 | General, data request | 1 working day | 5 working days (DPDP timeline for data requests) | — |
| Statutory | Any consumer complaint | Acknowledge ≤ 48 h | ≤ 30 days | Grievance officer |

Working hours 06:00–21:00 IST daily **[A-9]**; timers pause outside working hours except P1.

---

## 13. Scheduled jobs

| ID | Schedule | Job | Idempotency / notes |
| --- | --- | --- | --- |
| JOB-01 | Every 30 s | Expire holds (`HELD`/`PAYMENT_PENDING` past expiry without captured payment) and lapsed `RESCHEDULE_PENDING` | Conditional update on state |
| JOB-02 | Every 1 min | Notification fallback checks (12.2) | Per notification ID |
| JOB-03 | Every 2 min | Poll Razorpay for `PAYMENT_PENDING` bookings older than 3 min (missed webhook safety net) | Same handler as webhook |
| JOB-04 | Every 15 min | Complete bookings (T-16): boarded with slot end + 2 h passed; no-show past dispute deadline; flag missing balance status | — |
| JOB-05 | Every 15 min | Reminders 24 h and 2 h (BR-20) | Unique per booking and reminder type |
| JOB-06 | Every 5 min | Vendor-cancellation deadline → refund (T-11) | — |
| JOB-07 | Every 15 min | Check-in hygiene: unsynced scans at slot end + 6 h → `CHECKIN_UNSYNCED` + exception; missing balance status | — |
| JOB-08 | Every 15 min | Shared minimum check at cut-off (BR-19, Should) | — |
| JOB-09 | Daily 07:00 IST | Vendor daily manifest NTF-20; 08:00 reminder NTF-21; 09:00 mark unconfirmed on hub board | — |
| JOB-10 | Daily 02:00 IST | Generate slots 90 days ahead from slot rules; close slots past cut-off (`CLOSED`) | Unique (asset, starts_at) |
| JOB-11 | Daily 06:00 IST | Document expiry: reminders 30/15/7 days; on expiry set document `EXPIRED`, listings `BLOCKED`, vendor `SUSPENDED` if mandatory; Hub ops review list of affected future bookings | — |
| JOB-12 | Daily 09:00 IST | Fetch previous day's settlements; match to payments/refunds; open mismatches | Per settlement ID |
| JOB-13 | Wednesday 08:00 IST | Prepare draft payout run (BR-13) for Finance | One run per period |
| JOB-14 | 1st of month 06:00 IST | Affiliate statements; TDS threshold tracking | Unique (affiliate, month) |
| JOB-15 | 1st of month 07:00 IST | Commission invoices and credit notes to vendors; GSTR-8 and TDS data drafts | Unique (vendor, month) |
| JOB-16 | Daily 03:00 IST | Retention: anonymise travellers inactive > 3 years (after 48 h notice) **[A-10]**; purge `idempotency_key`, expired OTP data; delete referral scan hashes > 90 days | — |
| JOB-17 | Hourly | Refund retry and manual queue escalation | — |
| JOB-18 | Daily 04:00 IST | Backup verification (restore test weekly, Sunday) | — |
| JOB-19 | Monthly | QR signing key rotation (new key published 7 days before use) | — |

---

## 14. Error handling

### 14.1 Error envelope

```json
{
  "error": {
    "code": "ERR-INV-SOLD_OUT",
    "message": "This slot just sold out.",
    "details": [ { "field": "slotId", "issue": "NO_CAPACITY" } ],
    "requestId": "req_01HX...",
    "retryable": false
  }
}
```

`message` is a translation key's rendered text in the caller's locale. `requestId` appears in logs and support tickets.

### 14.2 Error catalogue

| Code | HTTP | Meaning | Client behaviour |
| --- | --- | --- | --- |
| `ERR-VAL-*` | 422 | Field validation (section 7) | Show inline |
| `ERR-AUTH-UNAUTHENTICATED` | 401 | Missing/expired token | Refresh, then re-auth |
| `ERR-AUTH-FORBIDDEN` | 403 | Role or ownership check failed | Show "Not allowed" |
| `ERR-AUTH-OTP_INVALID` / `_EXPIRED` / `_LOCKED` | 422 / 410 / 429 | OTP problems | Show message, resend timer |
| `ERR-AUTH-2FA_REQUIRED` | 401 | Staff without second factor | Redirect to TOTP |
| `ERR-INV-SOLD_OUT` | 409 | No capacity | Refresh slots |
| `ERR-INV-SLOT_CLOSED` | 422 | Cut-off or blocked | Refresh slots |
| `ERR-INV-HOLD_LIMIT` | 429 | Too many holds | Ask to finish existing |
| `ERR-BKG-HOLD_EXPIRED` | 410 | Hold expired | Offer re-hold |
| `ERR-BKG-INVALID_TRANSITION` | 409 | State does not allow action | Reload booking |
| `ERR-BKG-QUOTE_STALE` | 409 | Quote expired or band changed | Re-quote |
| `ERR-BKG-RESCHEDULE_NOT_ALLOWED` | 422 | Rules prevent reschedule | Show reason |
| `ERR-PAY-SIGNATURE_INVALID` | 400 | Bad checkout signature | Show "Payment could not be verified"; rely on webhook |
| `ERR-PAY-AMOUNT_MISMATCH` | 409 | Captured ≠ expected | Booking not confirmed; refund; alert Finance |
| `ERR-PAY-PROVIDER_UNAVAILABLE` | 503 | Gateway down | Retry with backoff; keep hold |
| `ERR-CHK-ALREADY_BOARDED` | 409 | Duplicate scan | Show first scan details |
| `ERR-CHK-INVALID_TICKET` | 422 | Void, superseded or wrong slot | Show reason |
| `ERR-CHK-OUTSIDE_WINDOW` | 422 | Too early/late | Show window |
| `ERR-IDEMPOTENCY_MISMATCH` | 422 | Key reused with different body | Bug; new key |
| `ERR-PRECONDITION_FAILED` | 412 | ETag mismatch | Reload |
| `ERR-RATE_LIMITED` | 429 | Rate limit | Honour `Retry-After` |
| `ERR-INTERNAL` | 500 | Unexpected | Generic message with request ID |

### 14.3 Resilience rules

| Case | Handling |
| --- | --- |
| Outbound provider call fails (5xx, timeout) | Exponential backoff with jitter: 30 s, 2 min, 10 min, 1 h; then dead-letter queue + NTF-40 |
| Webhook processing fails | Event stays unprocessed; retried by worker every 5 min up to 24 h; Razorpay's own retries also tolerated (idempotent) |
| Database deadlock / serialization failure | Retry transaction up to 3 times |
| Partial failure after commit | Outbox guarantees side effects are published at least once; consumers are idempotent |
| PWA offline during checkout | Disable Pay; keep hold timer; show retry |
| WhatsApp down | Fallback per 12.2 |
| Maps unavailable | Show address text and directions link |
| Clock skew on devices | Server time used for all business deadlines |

---

## 15. Security, roles and privacy

### 15.1 Authentication

| User | Method | Session |
| --- | --- | --- |
| Traveller | Phone OTP (SMS; email OTP for non-Indian numbers) | Access JWT 15 min; refresh 90 days rotating, httpOnly Secure SameSite=Lax |
| Vendor owner/staff, affiliate | Phone OTP | Refresh 30 days; device registered; owner can revoke devices |
| Staff | Email + password (Argon2id) + TOTP | Refresh 12 h; re-auth for Finance approvals and exports |

OTP: 6 digits, stored hashed, 5 min TTL, 5 attempts, 3 sends / 15 min / phone, 20 / hour / IP.

### 15.2 Authorisation (RBAC + ownership)

| Permission | TRAVELLER | VENDOR_OWNER | VENDOR_STAFF | AFFILIATE | HUBOPS | SUPPORT | FINANCE | VERIFY | SUPER |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `booking.read` | own | own listings | own listings, today | masked own referrals | hub | all | all | — | all |
| `booking.create` | yes | — | — | assisted (Should) | assisted | assisted | — | — | — |
| `booking.cancel` | own, policy | own listings (vendor cancel) | — | — | policy | policy | — | — | yes |
| `booking.reschedule` | own, policy | — | — | — | policy | policy | — | — | yes |
| `checkin.create` | — | own | own | — | hub | — | — | — | — |
| `listing.write` | — | own | — | — | block slots in hub | — | — | — | yes |
| `listing.approve` | — | — | — | — | — | — | — | yes | yes |
| `vendor.verify`, `affiliate.verify` | — | — | — | — | — | — | — | yes | yes |
| `refund.create` | — | — | — | — | ≤ policy | ≤ policy | any | — | any |
| `commission.write`, `policy.write` | — | — | — | — | — | — | read | — | yes |
| `payout.prepare` / `payout.approve` | — | — | — | — | — | — | maker / checker (different users) | — | read |
| `report.tax` | — | own docs | — | own statements | — | — | yes | — | read |
| `pii.export` | own | — | — | — | — | — | invoices | — | yes (logged) |
| `user.manage` | — | own staff | — | — | — | — | — | — | yes |

- Ownership checks are enforced in the service layer (not only in controllers) and covered by tests per endpoint.
- Hub-scoped staff see only bookings in their assigned hubs.

### 15.3 Data masking

| Data | Traveller | Vendor | Affiliate | Staff |
| --- | --- | --- | --- | --- |
| Lead full name | own | first name in manifest; full on booking day | never | yes |
| Phone | own | on booking day only (start − 24 h to end + 24 h), via "Call guest" | never | HUBOPS, SUPPORT, SUPER |
| Email | own | never | never | SUPPORT, SUPER, FINANCE (invoices) |
| Booking ref | full | full | masked (`OXP-ALP-7K****`) | full |

### 15.4 Application security

- HTTPS only (HSTS), TLS 1.2+. CSP, `X-Frame-Options DENY` (except Razorpay checkout frame), secure cookies.
- OWASP ASVS Level 2 as the baseline; dependency scanning and SAST in CI; annual penetration test before launch.
- Rate limits per IP, user and route (Redis token bucket); stricter on OTP, holds, check-ins.
- File uploads: type sniffing, size limits, malware scan, stored privately, served by signed URL.
- Secrets in a managed secret store; webhook secrets and API keys rotated at least yearly.
- Webhook endpoints accept only signed requests; raw body preserved for signature verification.

### 15.5 QR ticket token

- Payload (CBOR or compact JSON): `{ b: bookingId, s: slotId, v: ticketVersion, g: adults+minors, k: keyId, e: slotEnd }`.
- Signature: Ed25519 over the payload with the key identified by `k`; QR string = `OXP1.` + base64url(payload) + `.` + base64url(signature).
- Offline verification uses public keys from `GET /public-keys/qr` (current and next), cached by the vendor PWA.
- `token_hash = SHA-256(QR string)` in the manifest and `ticket` table; a new ticket version (reschedule, substitute) makes the old token invalid online and absent from new manifests.
- Tokens contain no personal data.

### 15.6 Audit

Every staff action, every change to commission, policy, payout, refund, verification and every personal-data export writes `audit_log` with before/after values. Audit records are append-only (no update/delete privileges for the application role) and kept 8 years.

### 15.7 Privacy (DPDP) controls

| Control | Implementation |
| --- | --- |
| Notice | Versioned privacy notice in English and Malayalam; version stored with consent |
| Consent | Separate `BOOKING` and `MARKETING` consents; withdrawal endpoint; marketing sends check consent at send time |
| Minimisation | Lead only; minors as counts; masked views (15.3); referral scan stores salted hashes only |
| Retention **[A-10]** | Bookings, payments, invoices, ledger: 8 years (covers GST 72 months after annual return due date and income-tax needs). Support tickets: 3 years. Referral scans: 90 days. OTP logs: 30 days. Inactive traveller profile: anonymised after 3 years with 48 h notice. Access logs: ≥ 1 year. |
| Erasure | Anonymise traveller identifiers; keep financial records with pseudonymous ID where law requires |
| Breach | Incident runbook: contain, assess, notify affected users and the Data Protection Board without delay, detailed report to the Board within 72 h |
| Processors | Data processing agreements with Razorpay, Meta, SMS, email, hosting, Maps |
| Location | All primary data and backups in India |

---

## 16. Non-functional requirements and observability

| BRD NFR | Technical implementation | Verification |
| --- | --- | --- |
| Concurrency | Conditional updates + check constraint (11.1) | Load test: 50 parallel holds on last unit |
| Idempotency | 11.3 | Replay all webhook samples twice in CI |
| Performance: LCP < 2.5 s on 4G; API p95 < 500 ms | SSR + edge caching of public listing pages (60 s), image CDN with WebP/AVIF, slots endpoint served from DB with indexes, no N+1 | Lighthouse CI on mobile profile; k6 load test at 10× expected peak |
| Availability 99.5%; RPO 24 h, RTO 4 h | Two app instances minimum, managed PostgreSQL with PITR, daily snapshots, weekly restore test | Uptime monitor; restore drill log |
| Weak connectivity | Service worker caches tickets, manifest, app shell; background sync for check-ins | Offline E2E tests |
| Security | Section 15 | Pen test, ASVS checklist |
| SEO | SSR, sitemap, JSON-LD `TouristAttraction`, `Offer`, `FAQPage` | Rich results test |
| Accessibility | WCAG 2.1 AA; touch targets ≥ 44 px; colour contrast; screen reader labels; scanner usable one-handed | axe CI + manual audit |
| Language | i18n catalogue; `ml` for vendor portal and privacy notice | Translation review |
| Documentation | OpenAPI 3.1 from code; ADRs in repo | CI fails if spec diff unreviewed |

**Observability:** structured JSON logs with `requestId`, `bookingId`; OpenTelemetry traces API → worker → provider; metrics and alerts:

| Alert | Threshold |
| --- | --- |
| Webhook processing failures | > 0 in 5 min |
| `PAYMENT_PENDING` older than 10 min | > 0 |
| Oversold slot (constraint violation attempts are expected; actual `units_confirmed > capacity`) | any |
| Notification failure rate | > 5% in 15 min per channel |
| Reconciliation mismatch | any unresolved at 12:00 IST |
| API p95 latency | > 800 ms for 10 min |
| Refund `NEEDS_MANUAL` | any |

---

## 17. Traceability matrix

| BRD ID | Requirement (short) | Use cases | APIs (9.2 #) | Rules / sections | Test focus |
| --- | --- | --- | --- | --- | --- |
| BO-1 | Fast checkout | UC-T02 to UC-T05 | 3, 4, 8, 10, 11 | 6, 7, D-16 | Usability timing, Lighthouse |
| BO-2 | No double-booking | UC-T03, UC-SYS1 | 8, 25 | BR-10, 11.1 | Concurrency test |
| BO-3 | Take rate | UC-A08, UC-A09 | 51, 52, 58 | BR-07, BR-13, BR-15 | Ledger totals |
| BO-4 | Affiliate acquisition | UC-F02, UC-F03 | 28, 59 | BR-11, BR-12 | Attribution E2E |
| FR-C1 | Filters and search | UC-T01 | 1, 2 | — | Search tests |
| FR-C2 | Listing detail incl. seller info | UC-T02 | 3 | VR-25, 10.5 | Content checks |
| FR-C3 | Live capacity | UC-T02 | 4 | BR-10 | Slots accuracy |
| FR-C4 | Per person / per unit | UC-T02, UC-T03 | 4, 8 | BR-01, BR-10 | Pricing tests |
| FR-C5 | 10-min hold | UC-T03 | 8, 9 | T-01, T-03, JOB-01 | Expiry test |
| FR-C6 | Contact and consent | UC-T05 | 10 | VR-01 to VR-08 | Validation |
| FR-C7 | Advance or Full | UC-T05 | 10, 11, 25 | BR-03, BR-04 | Amount tests |
| FR-C8 | Ticket by WhatsApp, email, SMS | UC-T06 | 14 | NTF-01, 12.2 | Fallback test |
| FR-C9 | View, cancel, reschedule | UC-T07 to UC-T09 | 13, 15 to 18 | BR-05, BR-06 | Policy matrix |
| FR-C10 | Custom enquiry | UC-T14 | 23 | — | — |
| FR-C11 | Reviews | UC-T13 | 21 | VR-31 | Eligibility |
| FR-C12 | OTP | UC-T04 | 5, 6 | 15.1 | Lockout |
| FR-C13 | Offline ticket | UC-T06, UC-T07 | 14 | 16 | Offline E2E |
| FR-C14 | Substitute or refund | UC-T10 | 19 | T-09, T-11, T-12, BR-08 | Deadline job |
| FR-C15 | Tickets and disputes | UC-T11 | 22 | 12.4 | SLA timers |
| FR-C16 | Privacy centre | UC-T15 | 24 | 15.7 | Withdrawal |
| FR-C17 | Receipt and invoice | UC-T07 | 13 | JOB-15 | PDF content |
| FR-C18 | Pay balance online | UC-T12 | 20 | BR-04 | Ledger |
| FR-V1 | Onboarding | UC-V01 | 29 | VR-20 to VR-23, VR-30 | Validation |
| FR-V2 | Assets, slots, blocks | UC-V02, UC-V03 | 30, 31, 33 | VR-24 to VR-29, JOB-10 | Slot generation |
| FR-V3 | Alerts | UC-V04 | 34 | NTF-02, 12.3 | SSE resume |
| FR-V4 | Scan once, offline | UC-V05 to UC-V08 | 35 to 38, 61 | 11.5, 15.5 | Double-scan test |
| FR-V5 | Ledger | UC-V12 | 42 | BR-07, BR-13, BR-16 | Totals |
| FR-V6 | Vendor cancel | UC-V10 | 40 | T-09, BR-09 | Penalty |
| FR-V7 | Price change | UC-V11 | 41 | — | Frozen price |
| FR-V8 | Confirm day | UC-V03 | 32 | JOB-09 | Reminders |
| FR-V9 | No-show | UC-V09 | 39 | T-15, BR-18 | Window |
| FR-V10 | Staff logins | UC-V13 | 43 | 15.2 | Scope |
| FR-V11 | Statements, tax docs | UC-V12 | 42 | JOB-15 | — |
| FR-V12 | Shared minimum | UC-V02 | 30 | BR-19, JOB-08 | — |
| FR-V13 | Malayalam | all vendor UCs | — | 1, 16 | Translation |
| FR-A1 | Catalogue and approvals | UC-A01, UC-A02 | 44, 45 | — | — |
| FR-A2 | Commission with audit | UC-A02 | 45 | BR-15, 15.6 | Overlap |
| FR-A3 | Refunds, disputes | UC-A05, UC-A06, UC-SYS2 | 22, 49 | T-17 to T-19 | Approval limits |
| FR-A4 | GST invoices, credit notes | UC-A09 | 52 | JOB-15 | — |
| FR-A5 | Auto-block on expiry | UC-A01 | — | JOB-11 | Expiry |
| FR-A8 | Dashboard | — | 58 | — | — |
| FR-A9 | Sub-roles, 2FA | UC-A14 | 57 | 15.1, 15.2 | Access tests |
| FR-A10 | Live hub board | UC-A03 | 46 | JOB-07 | — |
| FR-A11 | Weather stop | UC-A04 | 47 | T-09 | Bulk cancel |
| FR-A12 | Incidents | UC-A13 | 56 | — | — |
| FR-A13 | Reconciliation, payouts | UC-A07, UC-A08 | 50, 51 | BR-13, BR-14, JOB-12, JOB-13 | Maker-checker |
| FR-A14 | Tax reports | UC-A09 | 52 | BR-16 | CA review |
| FR-A15 | Notification console | UC-A10 | 53 | 12 | Resend |
| FR-A16 | Assisted booking | UC-A11 | 54 | — | — |
| FR-A17 | DPDP requests | UC-A12 | 55 | 15.7 | Erasure |
| FR-F1 | QR codes, attribution | UC-F01, UC-F02 | 28, 59 | BR-11 | — |
| FR-F2 | Affiliate dashboard | UC-F03 | 59 | — | — |
| FR-F3 | 5% fee on Completed | UC-F02 | — | BR-12 | Clawback |
| FR-F4 | Self-referral block | UC-F02 | — | BR-11 | — |
| FR-F5 | Monthly statement | UC-F04 | 59 | JOB-14 | — |
| FR-F6 | GSTIN, TDS | UC-F04 | 59 | BR-16 | — |
| FR-F7 | Masked data | UC-F03 | 59 | 15.3 | Data leak test |
| FR-F8 | Assisted booking | UC-F05 | 60 | — | — |
| FR-F9 | Attribution dispute | UC-F06 | 60 | — | — |
| BRD acceptance criteria | Last unit, late payment, scan, ledger, attribution, fallback, roles | — | — | 11, 12, 15 | UAT script derived from BRD list |

---

## 18. Assumptions and open items

Each assumption is a configuration value or feature flag. If the owner decides differently, change the configuration and the affected tests.

| ID | Assumption used in this spec | BRD decision | Owner | Config key |
| --- | --- | --- | --- | --- |
| A-1 | Advance = max(30%, commission-cost floor), rounded up to ₹10 | D-1 | Founder, CA | `payment.advance.min_bps`, `payment.gateway_fee_estimate_bps` |
| A-2 | Only Advance and Full plans; no 50% plan | D-15 | Founder | `payment.plans` |
| A-3 | Instant confirmation; no vendor accept step | D-4 | Product lead | — (architecture) |
| A-4 | Cancellation bands > 48 h gateway fee, 24–48 h 25%, < 24 h / no-show 30% of value; vendor penalty 10% | D-17 | Founder, Lawyer | `policy_version` |
| A-5 | One free reschedule, ≥ 24 h before, within 90 days, same listing and mode | D-17 | Founder, Lawyer | `policy_version.reschedule` |
| A-6 | Affiliate fee 5% of value before GST, only when boarded; 7-day last-scan attribution | D-18 | Founder, CA | `affiliate.fee_bps`, `affiliate.window_days`, `affiliate.require_boarded` |
| A-7 | Weekly vendor payout Wednesday, 48 h dispute window; affiliates monthly by 10th, min ₹500 | D-20 | Founder, Finance | `payout.*` |
| A-8 | TCS base = full value; TDS on gross incl. cash; 9(5) categories not instantly bookable | D-19 | CA | `tax.tcs_base`, `category.gst_9_5` |
| A-9 | Support hours 06:00–21:00 IST daily; SLAs in 12.4 | D-21 | Ops lead | `support.hours`, `support.sla` |
| A-10 | Retention periods in 15.7 | D-22 | Lawyer | `retention.*` |
| A-11 | Mandatory documents per category in VR-30 | D-23 | Lawyer | `category.required_doc_types` |
| A-12 | Booking speed targets 90 s / 45 s measured Book → paid | D-16 | Product lead | analytics |
| A-13 | Payout method defaults to bank payouts; Route only if eligible | D-2 | Finance, CA | `payouts.mode` |
| A-14 | Launch hubs Alappuzha and Kochi; e-bikes in, jeeps and cabs out; stays enquiry only | D-5, D-6, D-10, D-11 | Founder | `hub.active`, `category.instant_bookable` |

**Open technical items**

1. Confirm Razorpay product availability for OXP's entity: international cards, Route eligibility, payouts account.
2. Choose SMS provider and complete DLT registration (lead time can be several weeks).
3. Submit WhatsApp utility templates for NTF-01 to NTF-22 in English and Malayalam early; approval gates launch.
4. Decide hosting provider and region in India; confirm managed PostgreSQL PITR.
5. Confirm whether vendors' own GST applies to listing prices and how the vendor GST component is captured for BR-12 and BR-16.
6. Agree the UAT script with the business owner from section 17 and the BRD acceptance criteria.
