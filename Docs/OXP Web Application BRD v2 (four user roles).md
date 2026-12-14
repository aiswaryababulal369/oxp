# OXP Web Application: Business Requirements Document v2

Dec 13, 2026 · @naveen

## Purpose, scope and changes from v1

This version organises the OXP Phase 1 requirements around its four users (Traveller, Vendor, OXP Admin and hub staff, Affiliate). It also closes the gaps found in review of v1 (11 Dec 2026). Anything marked **Proposed** stays an assumption until the owner named in the decision log signs it off.

OXP is a responsive web application (installable PWA) where travellers book verified Kerala experiences with transparent pricing. Phase 1 is one web app with four role-based areas over a versioned API (`/api/v1`).

| Item | v1 | v2 |
| --- | --- | --- |
| Structure | Requirements grouped by Customer, Vendor, Admin and affiliate | One chapter per user: goals, permissions, journeys, screens, requirements, edge cases |
| Booking target | Book in under 60 seconds | Split into first-time and repeat targets that fit the mandatory checkout fields (BO-1) |
| Advance | "Advance or in full"; D-1 suggests about 30%; prototype shows 20% and 50% | One rule: advance = 30% or the commission-cost floor, whichever is higher; 50% plan parked (D-15) |
| Booking states | 6 states, no No-show, Refunded or vendor cancellation path | 14 states with transitions, owners and timers |
| Reschedule | Mentioned, not defined | Limits, cut-off and price-difference rules |
| Refunds | Percent of amount paid | Fee on booking value, so payment plan does not change the penalty; commission follows the money kept |
| Affiliate | "OXP retains 10–12%; the rest goes to the affiliate" | Fixed referral fee, attribution window, clawback, GST and TDS treatment |
| Compliance | List of items to confirm | Requirements for GST TCS, section 9(5), TDS, DPDP, e-commerce rules and SMS DLT |
| Operations | Not covered | Support SLAs, dispute timelines, weekly payout cadence, WhatsApp fallback |
| Decisions | D-1 to D-14 without owners | Owners, target dates and nine new decisions (D-15 to D-23) |

**In scope for Phase 1:** Alappuzha and Kochi hubs (Munnar later, D-5); boats and shikaras, canoes and kayaks, e-bike trails, village experiences, stays as enquiry only (D-10); search, booking, online payment, QR ticket, WhatsApp, SMS and email notices; vendor calendar, QR check-in and payout ledger; admin operations, refunds, GST invoices; affiliate QR tracking and payouts; custom trip enquiry.

**Out of scope for Phase 1:** native apps, live GPS and push alerts; dynamic pricing; driver-guide console and cab booking (D-11); vendor subscriptions and paid placement; hubs outside Kerala.

**Sources:** OXP Web Application BRD v1 (11 Dec 2026), the OXP interactive prototype (HTML), and the regulatory pages cited in the Compliance section. The prototype is a visual reference only: its bookings, payments, QR codes and ratings are simulated.

## Business objectives and success measures

Launch succeeds when real bookings complete end to end with no overselling, reconciled money and no unresolved safety or compliance gap. Targets cover the first 90 days after launch and are proposed, not sourced.

| ID | Objective | Measured by | 90-day target |
| --- | --- | --- | --- |
| BO-1 | Fast checkout that still captures what operations need | Median time from tapping Book to payment success, from analytics events | First-time guest ≤ 90 s; returning guest ≤ 45 s (D-16) |
| BO-2 | No double-booking of physical assets | Confirmed guests exceeding slot capacity | 0 |
| BO-3 | Earn a 15–22% take rate on activity bookings | Net commission ÷ booking value, after refunds and affiliate fees | ≥ 15% blended |
| BO-4 | Acquire travellers through partner QR codes | Share of completed bookings attributed to an affiliate; cost per attributed booking (D-13) | ≥ 20% of bookings |
| BO-5 | Produce traction evidence for KSUM and angel diligence | Gross booking value, completed trips, repeat vendors | 300 completed bookings; 15 verified vendors |
| BO-6 | Keep vendors on the platform | Vendor-initiated cancellations; vendors active in the last 30 days | Under 3%; ≥ 80% of verified vendors |
| BO-7 | Resolve problems fast | Support tickets inside SLA (see Notifications and support) | ≥ 95% |
| — | Checkout conversion | Holds that reach payment success | ≥ 40% |
| — | Partner QR locations | Live standees with at least one scan | 50 (pitch figure) |

**Why BO-1 changed.** v1 promised a booking in under 60 seconds from listing view. Checkout now needs a time slot, lead name, phone with OTP, email, guest count, consent and payment (D-9). Measured from listing view, that also counts browsing time. v2 measures only from Book to payment success, and sets two targets because a returning guest skips OTP and typing.

The checkout must be designed to hit those targets:

- Slot and guest count are chosen on the listing page, so checkout opens with a price.
- Checkout is one screen: name, phone, email, consent, payment plan.
- Phone OTP is auto-filled where the browser supports it (WebOTP on Android); verified phone keeps the guest signed in for 90 days.
- Email is prefilled for returning guests and validated inline, not on submit.
- UPI opens the payment app directly on mobile (intent flow); cards use the gateway's hosted form.
- No account creation, password or marketing step before payment.

## The four users

Each user gets its own area of the same web app, its own sign-in rule and only the data it needs. The traveller pays, the vendor delivers, OXP holds the money and the rules, and the affiliate brings the traveller in.

| User | Who they are | What they want from OXP | Sign-in | Device |
| --- | --- | --- | --- | --- |
| Traveller | Domestic or international visitor booking for a group; the lead traveller must be 18 or older | Find a trusted experience, know the full price, pay safely, board without hassle | Guest checkout with phone OTP (email OTP for non-Indian numbers); stays signed in 90 days | Mobile browser, often on weak 4G |
| Vendor | Boat or shikara operator, kayak or e-bike hub, village host; may have staff who scan tickets | A full calendar, no no-shows, fast and predictable payouts, little admin | Phone OTP; owner can add staff logins with scan-only access | Mobile, Malayalam interface, used at the jetty |
| OXP Admin and hub staff | OXP employees in five sub-roles (below) | Verified supply, smooth days at the jetty, money that reconciles, a full audit trail | Named account, password plus second factor; no shared logins | Laptop at HQ, mobile at the hub |
| Affiliate | Hostel, hotel, homestay, café or travel desk with an OXP QR standee | Earn a referral fee with no effort, see that every scan is counted, get paid on time | Phone OTP after signing the affiliate agreement | Mobile, occasionally desk PC |

### Admin sub-roles

| Sub-role | Does | Cannot |
| --- | --- | --- |
| Super admin | Configures hubs, categories, commission, policies, users and roles | Change a booking's frozen price or delete audit logs |
| Verification | Reviews vendor and affiliate documents, approves listings, tracks expiry | Issue refunds or payouts |
| Hub operations | Watches today's slots, helps at the jetty, rebooks guests, records incidents and weather stops | Change commission or payout data |
| Support | Handles guest and vendor tickets, cancels and reschedules under policy, opens disputes | Approve refunds above the policy amount without Finance |
| Finance | Approves exceptional refunds, runs payouts, GST, TCS and TDS reports, reconciles the gateway | Edit listings or verification status |

### Permissions

"Own" means only records that belong to that user. Guest phone and email are masked for everyone except the vendor serving the booking (on the day), Support and Hub operations.

| Capability | Traveller | Vendor | Hub ops | Support | Finance | Super admin | Affiliate |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Browse and book listings | Yes | — | On behalf of guest | On behalf of guest | — | — | Assisted booking (Should) |
| View a booking | Own | Own listings | All in hub | All | All | All | Masked, own referrals |
| Cancel or reschedule | Own, under policy | Own listings, with reason | Yes, under policy | Yes, under policy | — | Yes | — |
| Edit listing, slots, capacity | — | Own, price changes need approval | Block a slot for weather | — | — | Yes | — |
| Scan ticket and mark boarded | — | Own listings | Yes, in hub | — | — | — | — |
| Approve vendor or affiliate | — | — | — | — | — | Yes | — |
| Issue refund | Request | Trigger by cancelling | Within policy | Within policy | Any amount | Any amount | — |
| Set commission and policy | — | — | — | — | Read | Yes | — |
| Run payouts and tax reports | — | Own ledger | — | — | Yes | Read | Own statement |
| Generate QR codes | — | — | — | — | — | Yes | Request a new standee |
| Export personal data | Own (DPDP request) | — | — | — | Invoices only | Yes, logged | — |

The verification sub-role holds the approve rights shown under Super admin. Every admin action is written to an audit log that no role can edit.

## Traveller

The traveller books a verified experience at a known total price, receives a QR ticket that works offline, and can cancel, reschedule or get help without calling around.

### Goals

| Goal | How OXP meets it | Measure |
| --- | --- | --- |
| Trust what they book | Verified vendors only; licence, insurance and safety kit shown on the listing; reviews only from completed bookings | Complaints about listing accuracy per 100 bookings |
| Know the full price | Total shown before checkout includes taxes and fees; balance due and where to pay it are stated | Support tickets about price |
| Book quickly | One-screen checkout (BO-1) | Median Book-to-paid time |
| Board without hassle | QR ticket by WhatsApp, SMS and email, viewable offline, with boarding point map pin and host phone | Tickets not found at boarding |
| Change plans fairly | Self-service cancel and reschedule with the fee shown before confirming | Self-service share of changes |

### Journeys

**J-T1 Discover and book**

1. Opens OXP from search, social or an affiliate QR (the referral is recorded silently).
2. Picks a hub, category, date and Private or Shared; sees only slots with live capacity.
3. Opens a listing: photos, duration, inclusions, capacity, boarding point, safety, cancellation terms.
4. Chooses slot and guest count; the cheaper of private and shared is suggested (D-7).
5. Taps Book: inventory is held for 10 minutes and a countdown shows.
6. Enters name, phone (OTP), email, and ticks consent; chooses Advance or Full payment.
7. Pays by UPI or card on the gateway page.
8. Sees the confirmation and QR ticket at once; WhatsApp and email follow within 1 minute, SMS if WhatsApp fails.

**J-T2 Day of the trip**

1. Gets a reminder 24 hours and 2 hours before the slot, with map pin, host phone and balance due.
2. Opens the ticket offline at the boarding point; the vendor scans it.
3. Pays any balance to the vendor by UPI or cash and gets a digital receipt.
4. After the trip, is asked to rate and review.

**J-T3 Change plans**

1. Opens My Trips, picks the booking, chooses Reschedule or Cancel.
2. Sees the exact fee or price difference before confirming (rules in Booking lifecycle).
3. Confirms; the refund or new ticket is issued and the vendor is told.

**J-T4 Vendor or weather cancels**

1. Gets a WhatsApp and SMS alert with two choices: a full refund, or a substitute or new slot offered by OXP.
2. Has 2 hours to choose (or until 1 hour before the slot); no answer means a full refund.

**J-T5 Custom multi-day trip**

1. Fills the enquiry: hubs, duration, cab need, notes.
2. The enquiry is stored as a lead, then WhatsApp opens with the brief. A hub expert replies within the support SLA.

### Screens

| Screen | Purpose and key elements | Priority |
| --- | --- | --- |
| Explore | Hub tabs, category pills, Private or Shared toggle, search, date filter, listing cards with "from" price and slots left | Must |
| Listing detail | Gallery, inclusions, duration (one value, D-8), capacity, boarding map, vendor name and verification badges, safety, policy | Must |
| Slot and guests picker | Calendar, slots with seats left, guest stepper capped at capacity, live total | Must |
| Checkout | Hold countdown, contact fields, OTP, consent, payment plan, fee preview, Pay button | Must |
| Confirmation and ticket | QR, booking ID, slot, boarding point, host phone, balance due, add to home screen | Must |
| My Trips | Upcoming and past bookings, offline tickets, reschedule, cancel, receipt, help | Must |
| Help and dispute | Raise a ticket against a booking, see status and promised response time | Must |
| Privacy centre | Consents, data download, correction and deletion requests | Must |
| Custom trip enquiry | Hubs, duration, cab need, notes, WhatsApp hand-off | Should |
| Review | Stars and text, only for Completed bookings | Should |

### Requirements

v1 IDs are kept; new IDs continue the series.

| ID | Requirement | Priority | Change |
| --- | --- | --- | --- |
| FR-C1 | Filter by hub, category, date, slot, private or shared; free-text search | Must | v1 |
| FR-C2 | Listing shows photos, one duration, inclusions, capacity, price, boarding point, safety, vendor legal name and grievance contact, cancellation terms | Must | Vendor details added (e-commerce rules) |
| FR-C3 | Show live remaining capacity per slot | Must | v1 |
| FR-C4 | Book per person (shared) or per unit (private), validated against capacity | Must | v1 |
| FR-C5 | Hold inventory 10 minutes during checkout; release on expiry | Must | v1 |
| FR-C6 | Capture lead name, phone, email, guest count (adults and minors as counts only) and itemised consent | Must | Minors as counts (DPDP) |
| FR-C7 | Pay by UPI or card, either Advance or Full. Advance = the higher of 30% and the commission-cost floor, rounded up to ₹10. Show balance due and where it is paid | Must | Rewritten (D-1, D-15) |
| FR-C8 | Send QR ticket with booking ID, host phone and map pin by WhatsApp and email; SMS if WhatsApp is not delivered in 2 minutes | Must | Fallback added |
| FR-C9 | View, cancel or reschedule under the published rules, with the fee or difference shown before confirming | Must | Rules defined |
| FR-C10 | Custom trip enquiry stored as a lead before opening WhatsApp | Should | v1 |
| FR-C11 | Rate and review only after a Completed booking; no placeholder ratings at launch | Should | v1 |
| FR-C12 | Verify phone by OTP with auto-fill; email OTP for non-Indian numbers; keep the guest signed in 90 days | Must | New |
| FR-C13 | Ticket viewable offline after first load; downloadable PDF | Must | New (from NFR) |
| FR-C14 | Accept a substitute or take a full refund after a vendor or weather cancellation; default to refund | Must | New (D-4) |
| FR-C15 | Raise a ticket or dispute from a booking and see its status and SLA | Must | New |
| FR-C16 | Privacy centre to view and withdraw consents and request access, correction or erasure | Must | New (DPDP) |
| FR-C17 | Download booking receipt and tax invoice | Must | New |
| FR-C18 | Pay the balance online any time before the slot | Should | New |

### Edge cases

| Case | Expected behaviour |
| --- | --- |
| Payment succeeds after the 10-minute hold expired | Confirm if capacity remains; otherwise refund in full automatically and tell the guest |
| Two guests buy the last seat at once | Database constraint lets one confirm; the other sees "just sold out" and is never charged, or is refunded |
| Gateway debits but the webhook is late | Booking shows "Payment pending" up to 30 minutes, then confirms or auto-refunds |
| Guest count exceeds what a private asset can carry | Stepper stops at capacity; larger groups are offered two assets or an enquiry |
| WhatsApp template rejected or number not on WhatsApp | SMS and email carry the ticket link; on-screen ticket always available |
| Guest arrives late | Vendor waits the published grace (default 15 minutes); after that it is a No-show |
| Guest shows a cancelled or already-used ticket | Scan is rejected with the reason; guest is directed to support |
| Lead traveller is under 18 | Checkout requires an 18+ confirmation; minors join only as counts |
| International card or phone | Cards via Razorpay international (D-3); email OTP replaces SMS OTP |
| Guest disputes a No-show | Dispute allowed within 48 hours; payout for that booking is held until resolved |

## Vendor

The vendor keeps an accurate calendar, boards guests by scanning tickets even without signal, and is paid weekly against a ledger that shows every deduction. Bookings confirm instantly from the calendar, so the prototype's Accept and Decline buttons and automatic re-routing are removed (D-4).

### Goals

| Goal | How OXP meets it | Measure |
| --- | --- | --- |
| Fill more slots | Listing on OXP and affiliate QR traffic | Utilisation per asset per week |
| Never be double-booked | One calendar per asset; one-tap block for walk-ins and maintenance | Oversold slots (target 0) |
| Know who is coming | Loud alert per booking, daily manifest, guest count per ticket | Missed-booking complaints |
| Get paid predictably | Weekly payout with a line-by-line statement | Payouts on the promised day |
| Spend little time on admin | Mobile portal in Malayalam; staff logins for scanning | Time to onboard; weekly active vendors |

### Journeys

**J-V1 Onboard**

1. Signs up with phone OTP and accepts the vendor agreement (e-sign).
2. Uploads PAN, bank details, GSTIN if registered, boat registration and survey, operator registration, insurance, with expiry dates.
3. Adds assets with capacity, safety kit and boarding point; adds slots with a fixed duration and price per slot (D-8).
4. Verification approves within 3 business days or returns it with reasons; listings go live only after approval.

**J-V2 Daily operation**

1. Each morning confirms the day's calendar (one tap) or blocks slots; unconfirmed slots get a reminder at 8:00 and a call from Hub ops at 9:00.
2. Gets a loud in-portal alert and WhatsApp for each new booking.
3. Before departure the portal downloads the slot manifest for offline use.
4. Scans each ticket, records guests boarded and any balance collected; the guest gets a receipt.
5. Marks No-show after the grace period; the slot closes after its end time.

**J-V3 Cancel for weather, breakdown or safety**

1. Picks the affected slot or asset and a reason; may add a photo.
2. Offers alternative slots if any; OXP tells each guest and runs J-T4.
3. Weather and safety cancellations carry no penalty; other vendor cancellations do (see Payments).

**J-V4 Get paid**

1. Sees each booking move from Confirmed to Completed to Payout eligible.
2. Every Wednesday receives the payout for bookings completed in the previous Monday to Sunday week, once their 48-hour dispute window has closed, with a statement.

### Screens

| Screen | Purpose and key elements | Priority |
| --- | --- | --- |
| Today | Slots for today, guests per slot, manifest download status, scan button, alerts | Must |
| Calendar | Week view per asset, block or unblock, maintenance, daily confirm | Must |
| Booking alert | Full-screen alert with sound: listing, slot, guests, plan, balance due | Must |
| Scan | Camera scanner, online or offline badge, result, guests boarded, balance collected | Must |
| Assets and listings | Capacity, duration, price per slot, photos, boarding point; price change request | Must |
| Documents | Licences, insurance, expiry countdown, re-upload | Must |
| Ledger and payouts | Per-booking lines, weekly statements, tax certificates | Must |
| Staff | Add or revoke staff logins with scan-only rights | Should |
| Help | Raise a ticket, see SLA, contact Hub ops | Must |

### Requirements

| ID | Requirement | Priority | Change |
| --- | --- | --- | --- |
| FR-V1 | Submit profile, PAN, bank, GSTIN (optional), licences, insurance and expiry dates; e-sign the vendor agreement | Must | Tax IDs and agreement added |
| FR-V2 | Manage assets, capacity, slots, availability and maintenance blocks; one-tap block for walk-ins | Must | v1 |
| FR-V3 | Receive WhatsApp and loud in-portal alerts for new bookings, changes and cancellations | Must | v1 |
| FR-V4 | Scan a QR ticket and mark it Boarded exactly once across all devices, online or offline (rules below); record guests boarded and balance collected | Must | Offline rule added |
| FR-V5 | Ledger shows gross, advance collected by OXP, balance collected by vendor, commission, GST on commission, TCS, TDS, penalties, net due | Must | Tax lines added |
| FR-V6 | Cancel for weather, breakdown or safety with a reason, triggering refund or substitute | Must | v1 |
| FR-V7 | Propose a price change that applies to new bookings only, after admin approval | Should | v1 |
| FR-V8 | Confirm the day's calendar each morning | Must | New (walk-in risk) |
| FR-V9 | Mark a No-show after the grace period, with optional photo of the empty boarding point | Must | New |
| FR-V10 | Staff logins limited to Today and Scan for the owner's listings | Should | New |
| FR-V11 | Download payout statements and TCS and TDS details for tax filing | Must | New |
| FR-V12 | Set a minimum guest count for shared slots and a cut-off time | Should | New |
| FR-V13 | Vendor portal in English and Malayalam | Must | From NFR |

### Offline check-in rules (FR-V4)

Online, the server marks a ticket Boarded in one database transaction, so a second scan anywhere is rejected. Offline needs extra rules because two phones without signal cannot see each other.

1. The QR holds a signed token (booking ID, slot, guest count). The phone checks the signature offline with OXP's public key.
2. From 60 minutes before the slot, each logged-in device downloads that slot's manifest and refreshes it while online.
3. One device per asset and slot is the check-in lead. Only the lead can scan while offline; other devices can scan only while online.
4. An offline scan is stored as Boarded (provisional) with device ID and time. The same device rejects a repeat scan.
5. On reconnect the device syncs within 1 minute. If a ticket shows two scans, the earliest counts and Hub ops gets a Duplicate scan exception.
6. Devices must sync by 6 hours after the slot ends. Bookings with unsynced scans are held from payout until they sync.

### Edge cases

| Case | Expected behaviour |
| --- | --- |
| Walk-in guests take seats sold on OXP | Vendor must block seats before selling; an overbooked OXP guest is rebooked or fully refunded and the vendor pays the cancellation penalty |
| Licence or insurance expires | Reminders 30, 15 and 7 days before; listings auto-block on expiry; existing bookings are reviewed by Hub ops |
| Boat breaks down mid-day | Vendor cancels the affected slots (J-V3); Hub ops tries a substitute from another verified vendor |
| Guest brings more people than booked | Vendor adds them in the portal if capacity allows; the guest pays the extra by a payment link, not cash off-platform |
| Vendor refuses boarding for safety (for example intoxication) | Recorded as a safety refusal with reason; treated as No-show unless Hub ops decides otherwise |
| Shared slot under the minimum guest count at cut-off | Guests are offered another slot, an upgrade at the private price, or a full refund |
| Vendor changes bank details | Change needs OTP and re-verification; payouts pause 48 hours to protect against takeover |
| Staff phone lost | Owner or Hub ops revokes the device; its pending offline scans are flagged |
| Price changes while bookings exist | Existing bookings keep their frozen price; only new bookings use the new price |

## OXP Admin and hub staff

OXP staff keep supply verified, run each hub day, resolve problems inside the SLAs and make money reconcile. Rights are split across five sub-roles (see The four users) so no one person can both change a payout and approve it.

### Goals

| Goal | How OXP meets it | Measure |
| --- | --- | --- |
| Only safe, verified supply goes live | Document review, expiry tracking, auto-block | Listings live with an expired document (target 0) |
| Hub days run smoothly | Live slot board, weather stop, rebooking tools | Guest-impacting incidents per 100 bookings |
| Problems get fixed fast | Ticket queue with SLA timers and escalation | Tickets inside SLA |
| Money reconciles | Daily gateway reconciliation, weekly payouts, tax reports | Unreconciled amount at month end (target ₹0) |
| Every change is traceable | Audit log on commission, policy, refunds, payouts, data exports | Audit findings |

### Journeys

**J-A1 Verify a vendor (Verification)**

1. Opens the queue sorted by oldest; checks each document against its issuer where possible.
2. Approves, or returns with reasons; approval publishes listings and starts expiry tracking.

**J-A2 Run the hub day (Hub operations)**

1. At 9:00 sees slots not confirmed by vendors and calls them.
2. Watches the live board: slots, boarded counts, no-shows, duplicate-scan exceptions.
3. Declares a weather stop for an area and time window; affected bookings move to Vendor cancelled with reason Weather, and guests get J-T4.
4. Records any safety incident with photos within 2 hours; serious incidents go to Super admin at once.

**J-A3 Resolve a ticket or dispute (Support)**

1. Picks the oldest ticket in the highest priority; SLA timer shows.
2. Asks the vendor for evidence through the portal (24 hours to reply).
3. Decides within policy, or escalates to Finance for refunds above policy.

**J-A4 Close the week (Finance)**

1. Each day matches gateway settlements to bookings; exceptions go to a queue.
2. Each Wednesday morning reviews the payout run (bookings Completed in the previous Monday to Sunday week, now past the 48-hour dispute window).
3. A second Finance user approves and releases payouts the same day; TCS and TDS are filed monthly from the reports.

### Screens

| Screen | Purpose and key elements | Priority |
| --- | --- | --- |
| Verification queue | Vendor and affiliate applications, documents, expiry dates, approve or return | Must |
| Catalogue | Hubs, categories, assets, listings, price change approvals | Must |
| Live hub board | Today's slots per hub, confirmations, scans, no-shows, exceptions, weather stop | Must |
| Booking search | Any booking by ID, phone or vendor; full timeline; cancel, reschedule, refund within role | Must |
| Tickets and disputes | Queue with priority and SLA timers, evidence, decisions | Must |
| Commission and policy | Rates by category, vendor and date; cancellation and reschedule rules; audit trail | Must |
| Finance | Reconciliation, payout runs, refund approvals, GST invoices, TCS and TDS reports | Must |
| Affiliates | Applications, QR codes, attribution, fees, clawbacks | Must |
| Notifications | Template status, delivery failures, resend | Must |
| Dashboard | GBV, take rate, utilisation, cancellations, SLA, failed notifications | Should |
| Users and roles | Staff accounts, sub-roles, second factor, access review | Must |

### Requirements

| ID | Requirement | Priority | Change |
| --- | --- | --- | --- |
| FR-A1 | Manage hubs, categories, vendors, listings and approvals | Must | v1 |
| FR-A2 | Configure commission by category, vendor and date, with an audit trail | Must | v1 |
| FR-A3 | Handle refunds, cancellations and disputes with SLA timers; refunds above policy need Finance approval | Must | Approvals added |
| FR-A4 | Generate GST invoices, credit notes and reconciliation exports | Must | Credit notes added |
| FR-A5 | Block listings automatically when a required licence or insurance expires | Must | v1 |
| FR-A8 | Dashboard for GBV, take rate, utilisation, cancellations, SLA and failed notifications | Should | v1 |
| FR-A9 | Five admin sub-roles with second factor and quarterly access review | Must | New |
| FR-A10 | Live hub board with unconfirmed slots, scans, no-shows and duplicate-scan exceptions | Must | New |
| FR-A11 | Declare a weather or safety stop by hub, area and time window; cancel affected bookings in bulk with guest choice | Must | New |
| FR-A12 | Incident register with photos, severity and follow-up | Must | New (liability) |
| FR-A13 | Daily gateway reconciliation and weekly payout run with maker-checker approval | Must | New |
| FR-A14 | Monthly reports for GST TCS (GSTR-8), section 9(5) liability and TDS | Must | New (compliance) |
| FR-A15 | Notification console: template approval status, failures, manual resend by channel | Must | New |
| FR-A16 | Book on behalf of a guest (phone or walk-in at the hub) with a payment link | Should | New |
| FR-A17 | Handle DPDP requests (access, correction, erasure) within the set timelines, with a log | Must | New |

FR-A6 and FR-A7 (affiliate QR and dashboard) move to the Affiliate chapter as FR-F1 and FR-F2.

### Edge cases

| Case | Expected behaviour |
| --- | --- |
| Gateway settlement does not match bookings | Exception queue; the payout for affected bookings waits until Finance clears it |
| Refund fails (closed account, expired card) | Retry once; then Support collects UPI or bank details and Finance pays manually within 5 working days |
| Weather stop declared after some guests boarded | Boarded bookings are excluded from bulk cancel; Hub ops handles them individually |
| Staff member leaves | Account disabled the same day; open tickets reassigned |
| Commission changed while bookings are open | Existing bookings keep the commission frozen at payment |
| A Support agent tries a refund above policy | Blocked; request goes to Finance with the agent's note |
| Vendor disputes a deduction | Raised from the ledger; Finance replies within 5 working days |

## Affiliate

The affiliate earns a fixed referral fee of 5% of booking value (Proposed, D-18) on each Completed booking that came through its QR code or link, paid monthly by OXP from OXP's own commission. The affiliate never handles guest money and never sees guest contact details.

v1 said OXP keeps 10–12% and "the rest of its fee" goes to the affiliate, which could mean anything from about 3% to 12%. A flat 5% is simple to explain on a standee. OXP keeps 10% on a 15% commission and 17% on a 22% commission.

### Goals

| Goal | How OXP meets it | Measure |
| --- | --- | --- |
| Earn with no effort | Standee QR; guests book on their own phones | Fees earned per location per month |
| Trust the count | Live scans and bookings per standee; clear attribution rule | Attribution disputes |
| Get paid on time | Monthly payout by the 10th with a statement | Payouts on time |
| Help guests at the desk | Optional assisted booking with a payment link to the guest | Assisted bookings |

### Journeys

**J-F1 Join**

1. Applies with business name, address, phone, PAN, bank, GSTIN if registered; accepts the affiliate agreement.
2. Verification approves within 3 business days; OXP prints and delivers one standee per location, each with its own code.

**J-F2 Referral to fee**

1. A guest scans the standee; the code is stored on the guest's browser for 7 days.
2. If the guest books within 7 days, the booking carries the code (last scan wins).
3. The fee shows as Pending while the booking is Confirmed, Earned once Completed, and Clawed back if later refunded after a dispute.

**J-F3 Get paid**

1. On the 1st, OXP issues a statement for fees Earned last month.
2. A GST-registered affiliate uploads its tax invoice by the 5th; OXP pays by the 10th. Below ₹500, the balance carries forward.

### Screens

| Screen | Purpose and key elements | Priority |
| --- | --- | --- |
| Dashboard | Scans, bookings, conversion, fees Pending, Earned and Paid, per standee and month | Must (v1 Should, raised) |
| Referrals | List with masked booking ID, listing, date, value, status, fee; no guest name or phone | Must |
| Statements and payouts | Monthly statement, invoice upload, payment status, TDS deducted | Must |
| Standees and links | Codes per location, shareable link, request a replacement standee | Must |
| Assisted booking | Create a booking for a guest at the desk; guest pays by link on their own phone | Should |
| Profile and agreement | Bank, PAN, GSTIN, agreement copy | Must |

### Requirements

| ID | Requirement | Priority | Change |
| --- | --- | --- | --- |
| FR-F1 | Admin generates a unique QR code and link per affiliate location; attribution uses last scan within 7 days | Must | Was FR-A6; window added |
| FR-F2 | Affiliate dashboard for scans, bookings and fees per standee | Must | Was FR-A7 (Should) |
| FR-F3 | Fee = 5% of booking value before GST, earned only when the booking is Completed; clawed back if refunded later | Must | New (D-18) |
| FR-F4 | No fee when the guest's phone belongs to the affiliate or its staff, or the affiliate is also the vendor of that listing | Must | New (fraud) |
| FR-F5 | Monthly statement on the 1st, payout by the 10th, minimum ₹500, carry-forward below that | Must | New |
| FR-F6 | Record GSTIN and tax invoice where registered; deduct TDS where thresholds apply | Must | New (compliance) |
| FR-F7 | Affiliate sees only masked booking data | Must | New (DPDP) |
| FR-F8 | Assisted booking with a payment link to the guest's phone; the affiliate never collects money | Should | New |
| FR-F9 | Raise an attribution dispute within 30 days of the booking | Should | New |

### Edge cases

| Case | Expected behaviour |
| --- | --- |
| Guest scans two affiliates' codes | Last scan within 7 days wins; earlier one gets nothing |
| Guest scans, then books on another device | Not attributed unless the guest books with the phone number used on the scanned device (Should) |
| Booking cancelled by guest with a fee kept | No fee, because fees are paid only on Completed bookings |
| Booking cancelled by vendor or weather | No fee |
| Standee damaged or stolen | Affiliate requests a replacement; old code is deactivated after 7 days |
| Affiliate stops trading | Account closed; Earned fees paid in the next cycle |
| Bulk scans from one device with no bookings | Flagged for review; no effect on fees, since fees need Completed bookings |

## Booking lifecycle, reschedule and cancellation

A booking is confirmed only when the gateway confirms payment while capacity is still available. Every booking then ends in exactly one of three outcomes: Settled (the trip happened or a fee was kept), Refunded, or Expired. Price, commission rate and policy are frozen on the booking at payment.

&#91;embedded content: booking state machine · 14 states\]

The shaded row is a normal trip. Everything below it is a change, cancellation or dispute, and each of those paths still ends in Settled, Refunded or Expired.

### Booking states

| # | State | Entered when | Set by | Next states | Timer |
| --- | --- | --- | --- | --- | --- |
| 1 | Held | Guest taps Book | System | Payment pending, Expired | 10 min |
| 2 | Payment pending | Guest submits payment on the gateway | Gateway | Confirmed, Expired | 30 min, then auto-refund if money arrives |
| 3 | Expired | Hold or payment window ends unpaid, or payment fails | System | End. A late payment confirms if capacity remains, else goes to Refund pending | — |
| 4 | Confirmed | Payment verified by webhook, capacity available | System | Reschedule pending, Vendor cancelled, Cancelled, Boarded, No-show | — |
| 5 | Reschedule pending | Guest picks a new slot that costs more | Guest | Confirmed (new slot when paid, old slot otherwise) | 10 min |
| 6 | Vendor cancelled | Vendor cancels, or Hub ops declares a weather or safety stop | Vendor, Hub ops | Confirmed (guest accepts substitute), Cancelled | 2 h for guest to choose, default refund |
| 7 | Cancelled | Guest, Support or Super admin cancels, or guest declines a substitute | Guest, staff | Refund pending, or Settled if nothing is due back | — |
| 8 | Refund pending | A refund is due | System | Refunded; Finance queue if it fails | Initiated within 24 h |
| 9 | Refunded | Gateway confirms the refund (full or partial) | Gateway | Settled if a fee was kept, else End | — |
| 10 | Boarded | Vendor scans the ticket (online, or offline then synced) | Vendor | Completed | — |
| 11 | No-show | Vendor marks it after the grace period (default 15 min) | Vendor | Completed, Disputed | Guest can dispute for 48 h |
| 12 | Completed | Slot end plus 2 h after Boarded, or No-show not disputed | System | Disputed, Settled | 48 h dispute window |
| 13 | Disputed | Guest or vendor raises a dispute | Guest, vendor | Completed, Refund pending | Decision within 72 h |
| 14 | Settled | Vendor payout for this booking is paid | Finance | End | Weekly |

Rescheduling at the same or a lower price is an action on a Confirmed booking, not a separate state: the booking keeps its ID, moves to the new slot and logs the change. A vendor decline does not exist as a state because bookings confirm instantly from the calendar (D-4); a vendor who cannot serve a booking uses Vendor cancelled.

### Reschedule rules (Proposed, D-17)

| Rule | Guest-initiated | Vendor, weather or safety |
| --- | --- | --- |
| How many | One free reschedule per booking. A second is a cancellation plus a new booking | Unlimited |
| Latest time | 24 hours before the original slot start. Inside 24 hours only Support can allow it, for weather or a documented emergency | Any time before the slot |
| Where to | Same listing, a slot within 90 days of the original date, subject to capacity | Same or comparable listing offered by OXP |
| New slot costs more | Guest pays the difference online during a 10-minute hold | OXP or vendor absorbs it |
| New slot costs less | Amount paid above the new total is refunded; otherwise the balance due falls | Same |
| Private and shared | Switching between them is a cancellation plus a new booking | Allowed |
| Frozen terms | Commission rate and cancellation policy stay as frozen; price is the new slot's | Same |
| Affiliate code | Carries over | Carries over |

### Cancellation and refunds (Proposed, D-17)

The guest's cancellation fee is a share of **booking value**, not of the amount paid. The guest's choice of Advance or Full payment therefore does not change the penalty, which fixes the v1 rule ("50% of amount paid").

| When the guest cancels | Fee kept (of booking value) | ₹2,400 booking, ₹720 advance paid: refund | ₹2,400 paid in full: refund |
| --- | --- | --- | --- |
| More than 48 h before start | Gateway fee actually charged (about 2.36%) | ₹703 | ₹2,343 |
| 24 to 48 h before | 25% | ₹120 | ₹1,800 |
| Under 24 h, or No-show | 30% | ₹0 | ₹1,680 |

| When the vendor or OXP cancels | Guest gets | Who pays |
| --- | --- | --- |
| Weather or safety (Hub ops or vendor, with reason) | 100% of amount paid, or a free reschedule | OXP absorbs the gateway fee |
| Vendor's own reason (breakdown, overbooking, no-show by vendor) | 100% of amount paid, or a substitute | Vendor pays a penalty of 10% of booking value, deducted from the next payout. The e-commerce rules allow a guest cancellation fee only where the seller bears a similar charge when it cancels |

**Who keeps a cancellation fee.** The fee kept is treated as the vendor's income for that booking, and OXP's commission applies to it at the frozen rate. On the 24 to 48 hour example (₹600 kept, 20% commission), OXP earns ₹120 plus GST and the vendor ₹480. On a full refund OXP earns nothing and issues a credit note for any commission already invoiced. OXP never refunds commission it did not earn, and never keeps commission on money it returned.

## Payments, money split and payouts

OXP collects the online part of every booking through Razorpay, keeps its commission and GST on it, deducts the taxes the law makes OXP collect, and pays the vendor weekly. The minimum advance is set so the online part always covers OXP's share, so OXP never has to recover money from cash the vendor collected.

### Payment plans

| Plan | Guest pays online | Guest pays at the venue | Status |
| --- | --- | --- | --- |
| Advance | The higher of 30% and the floor (commission + 18% GST on it + gateway fee), rounded up to ₹10 | Balance, by UPI or cash to the vendor, or online before the slot (FR-C18) | Proposed (D-1) |
| Full | 100% | Nothing | Proposed |
| 50% part-payment (prototype) | 50% | 50% to an OXP Ground Host | Parked: needs the deferred ground-host console (D-11, D-15) |

At 30%, the advance covers any commission up to about 24.8% once GST and a 2.36% gateway fee are added, so it covers the whole 15–22% range. The prototype's 20% advance does not (D-1).

### Worked example

₹2,400 private shikara, 20% commission, Advance plan, booked through an affiliate. Tax figures are illustrative upper bounds; the CA confirms the base for each (D-19).

| Line | Amount | Paid by | Paid to |
| --- | --- | --- | --- |
| Booking value | ₹2,400.00 | Guest | — |
| Advance paid online | ₹720.00 | Guest | OXP (gateway) |
| Balance paid at the jetty | ₹1,680.00 | Guest | Vendor |
| OXP commission (20%) | ₹480.00 | Vendor (from advance) | OXP |
| GST on commission (18%) | ₹86.40 | Vendor (from advance) | OXP, then government |
| GST TCS (0.5% of taxable value, if vendor is GST-registered) | up to ₹12.00 | Vendor (from advance) | Government via OXP |
| Income-tax TDS (0.1% of gross) | ₹2.40 | Vendor (from advance) | Government via OXP |
| Paid to vendor at weekly payout | ₹139.20 | OXP | Vendor |
| Gateway fee (about 2.36% of ₹720) | ₹17.00 | OXP (from commission) | Razorpay |
| Affiliate referral fee (5% of ₹2,400) | ₹120.00 | OXP (from commission) | Affiliate |
| **OXP net revenue** | **₹343.00 (14.3%)** |  |  |

The vendor receives ₹1,819.20 in total (₹1,680 at the jetty plus ₹139.20 from OXP). On the Full plan the vendor gets the same ₹1,819.20, all from OXP. Without an affiliate, OXP keeps ₹463 (19.3%).

### Revenue streams

| Stream | Rate | Phase |
| --- | --- | --- |
| Activity and fleet bookings | 15–22% commission, set by category, vendor and date | 1 |
| Affiliate-referred bookings | Same commission; OXP pays the affiliate 5% of booking value | 1 |
| Stay and activity bundles | 12–18% blended | Later Phase 1 or Phase 2 (D-10) |
| Vendor subscriptions and boosts | Not defined | Later |

### Payouts and ledger

| Rule | Detail |
| --- | --- |
| Vendor cadence | Weekly, every Wednesday, for bookings Completed Monday to Sunday of the previous week, once the 48-hour dispute window has closed (D-20) |
| Affiliate cadence | Monthly: statement on the 1st, payout by the 10th, minimum ₹500 |
| Method | Razorpay Route transfers held until Completed, if OXP is eligible (D-2); otherwise bank payouts from OXP's account |
| Approval | Maker-checker: one Finance user prepares, a second approves |
| Holds | Disputed bookings, unsynced offline scans, bank detail changes (48 h), expired documents |
| Negative balance | Penalties or refunds larger than amounts due carry to the next week; after 30 days OXP invoices the vendor |
| Cash balance | Recorded at scan as collected, paid online, or waived with reason; the guest gets a receipt; a booking cannot complete without a balance status |
| Statement | Per booking: gross, advance, balance, commission, GST, TCS, TDS, penalties, net |
| Reconciliation | Daily: gateway settlements equal online collections less refunds and fees; mismatches block the related payouts |

Refunds are initiated within 24 hours of the cancellation or decision and reach the guest in the gateway's normal time, typically 5 to 7 working days.

## Compliance

As a marketplace that collects payments in India, OXP has tax, data and consumer obligations of its own, separate from its vendors' licences. Each row below is a product requirement unless a lawyer or chartered accountant rules it out before build (owners in the decision log). Neither source document covered licensing, insurance or liability, which remain the largest gap for a water and adventure marketplace.

### Tax

| Area | What applies to OXP (as of Dec 2026) | Product requirement | Confirm with |
| --- | --- | --- | --- |
| GST registration | An e-commerce operator that must collect TCS has to register regardless of turnover | Store OXP's GSTIN per state; invoices carry it | CA |
| GST TCS (section 52, CGST Act) | 0.5% (0.25% CGST + 0.25% SGST) on net taxable supplies made through OXP by registered suppliers, where OXP collects the consideration. Rate cut from 1% on 10 Jul 2024. Monthly GSTR-8 | TCS line per booking in the vendor ledger; monthly GSTR-8 report (FR-A14); TCS shown on vendor statements. CA to confirm whether cash balances paid to the vendor are in the base | CA |
| GST that OXP pays itself (section 9(5)) | OXP, not the supplier, pays GST on notified services sold through it: passenger transport by motor vehicle (whether or not the driver is registered) and accommodation where the host is not required to register | Applies to stays if they move beyond enquiry (D-10), and possibly to 4x4 jeep safaris and cabs (D-6, D-11). Block these categories from instant booking until the CA rules | CA |
| GST on commission | 18% on OXP's commission, invoiced to the vendor; credit notes on refunds | Monthly commission invoice per vendor; credit note when commission is reversed (FR-A4) | CA |
| Unregistered vendors | Small service suppliers selling through an e-commerce operator may be exempt from registration below the threshold, except for 9(5) services | Onboarding records GST status; TCS skipped where the vendor is unregistered | CA |
| Income-tax TDS on vendors (section 194-O) | 0.1% of the gross amount of services facilitated, including amounts the guest pays the vendor directly; 5% if no PAN or Aadhaar. Individual vendors under ₹5 lakh a year who give PAN are excluded | PAN mandatory at onboarding; TDS line per booking; quarterly TDS certificates | CA |
| TDS on affiliate fees | Commission TDS applies above the annual threshold (2% above ₹20,000 a year under the 1961 Act) | Track annual fee per affiliate; deduct when crossed | CA |
| New Income-tax Act | The Income-tax Act 2025 applies from 1 Apr 2026 and renumbers these sections | Reports and statements use the current section references | CA |

### Data protection (DPDP Act 2023 and Rules 2025)

The Rules were notified on 14 Nov 2025 with an 18-month phase-in, so the core obligations apply from about May 2027. OXP should build them in from launch rather than retrofit them.

| Obligation | Product requirement |
| --- | --- |
| Notice and consent | Plain notice at checkout listing data, purposes and rights, in English with a Malayalam option; booking consent separate from marketing consent; no pre-ticked boxes |
| Data minimisation | Collect lead traveller only; other guests and minors as counts; affiliates see masked data; vendors see guest phone only on the booking day |
| Children | Lead traveller confirms 18+; no personal data of minors collected |
| Rights | Privacy centre for access, correction, erasure and consent withdrawal (FR-C16); requests answered within the published timeline (FR-A17) |
| Retention | Booking and invoice records kept for the GST and income-tax periods (GST: 72 months from the annual return due date); marketing data until consent is withdrawn; inactive guest profiles erased after 3 years with notice (Proposed) |
| Security | Encryption in transit and at rest, role-based access, access logs kept at least 1 year |
| Breach | Tell affected users and the Data Protection Board without delay, with a detailed report to the Board within 72 hours; runbook tested before launch |
| Processors | Written contracts with Razorpay, Meta (WhatsApp), the SMS and email providers and the host |
| Grievance | Publish a contact for data grievances |

### Consumer protection (E-Commerce Rules 2020)

| Obligation | Product requirement |
| --- | --- |
| Grievance officer | Named officer on the site; complaints acknowledged within 48 hours and resolved within one month (built into SLAs) |
| Seller information | Each listing shows the vendor's legal name, address and grievance contact (FR-C2) |
| Price display | Total price with every compulsory charge and tax shown before payment |
| Cancellation charges | A guest cancellation fee is allowed only if the seller bears a similar charge when it cancels; hence the vendor penalty |
| Reviews | Only from completed bookings; no placeholder ratings (FR-C11) |

### Messaging, payments and safety

| Area | Requirement | Confirm with |
| --- | --- | --- |
| SMS (TRAI DLT) | Register OXP, its sender ID and every transactional template on a DLT platform before SMS fallback can work | Tech lead |
| WhatsApp | Meta business verification; utility templates approved before launch; fallback when rejected (see Notifications) | Tech lead |
| Payments | Razorpay as payment aggregator; cards only on its hosted fields; split settlement, refunds and cash balances reviewed. The pitch's claim that Route delivers RBI compliance covers payment flow at most | CA, lawyer |
| Boats | Registration and survey under Kerala inland vessel rules (draft registration rules issued Oct 2026) | Lawyer |
| Adventure activities | Kerala operator registration for land and water activities | Lawyer |
| Kayaks | Kayak-specific Maritime Board rules reported as planned from 2027 | Lawyer |
| Liability | Vendor insurance, guest waiver at checkout, life jackets, weather stop rules, incident reporting (FR-A12) | Lawyer |

Rates and dates are from the pages listed under Sources and should be re-checked by the CA before launch.

## Notifications and support

Every message that matters goes by at least two channels, so a rejected WhatsApp template or a guest without WhatsApp never leaves anyone without a ticket. Support runs 6:00 to 21:00 IST every day, the hours boats and trails operate (Proposed, D-21), with an emergency phone line for guests on a trip.

### Notifications

| Event | Traveller | Vendor | Affiliate | Admin |
| --- | --- | --- | --- | --- |
| Booking confirmed | WhatsApp + email; SMS if WhatsApp fails | WhatsApp + loud in-portal alert | Dashboard only | — |
| Reminder 24 h and 2 h before | WhatsApp; SMS if it fails | Daily manifest at 7:00 | — | — |
| Reschedule or cancellation | WhatsApp + SMS + email | WhatsApp + in-portal | Dashboard | Hub ops board |
| Vendor or weather cancellation | WhatsApp + SMS with choice link | Confirmation | Dashboard | Hub ops board |
| Refund initiated and completed | Email + SMS | Ledger line | — | Finance queue on failure |
| Payout or statement | — | WhatsApp + email | Email | — |
| Document expiring | — | WhatsApp at 30, 15 and 7 days | — | Verification queue |
| Ticket or dispute update | Email + in-app | WhatsApp + in-portal | Email | Queue |

**Fallback rules**

1. Each WhatsApp message uses a Meta-approved utility template, with an SMS template (DLT-registered) and an email template for the same event.
2. If WhatsApp reports failed, or no delivered receipt arrives within 2 minutes, SMS is sent with a short ticket link.
3. If a template is rejected or paused by Meta, the system switches that event to SMS plus email until a new template is approved, and alerts the Tech lead.
4. The ticket is always on the confirmation screen, in My Trips offline, and as a PDF.
5. Failed notifications show on the admin console with manual resend (FR-A15).

### Support and dispute SLAs (Proposed)

| Priority | Example | First response | Resolution target |
| --- | --- | --- | --- |
| P1 Safety or on-trip | Guest at the jetty cannot board; incident; boat not there | 10 min by phone | Same day; incident report in 2 h |
| P2 Money | Charged but no ticket; refund missing; wrong balance | 1 hour | 24 hours |
| P3 Booking change | Reschedule help, policy question, ticket resend | 4 working hours | 2 working days |
| P4 General | Feedback, partnership, data request | 1 working day | 5 working days; data requests within the DPDP timeline |
| Any consumer complaint | Statutory floor (E-Commerce Rules) | Acknowledge in 48 hours | Resolve within one month |

| Dispute | Who raises it, by when | Other side replies | OXP decides |
| --- | --- | --- | --- |
| No-show challenged | Guest, within 48 h of slot | Vendor, within 24 h | Within 72 h of raising |
| Service not as described | Guest, within 48 h of Completed | Vendor, within 24 h | Within 72 h |
| Balance not paid by guest | Vendor, within 48 h | Guest, within 24 h | Within 72 h; OXP does not guarantee cash balances |
| Ledger deduction | Vendor, within 30 days | — | Within 5 working days |
| Affiliate attribution | Affiliate, within 30 days of booking | — | Within 5 working days |

Vendor and affiliate verification: decision within 3 business days of a complete application.

## Non-functional requirements and architecture

All business logic sits behind a versioned API (`/api/v1`) so later native apps reuse it. Numeric targets are proposed, not sourced.

| Area | Requirement |
| --- | --- |
| Concurrency | A PostgreSQL transaction or constraint is the final guard against overselling; a Redis lock alone is not enough |
| Idempotency | Repeated payment webhooks, refunds, scans and payout runs create no duplicates; each carries an idempotency key |
| State machine | Booking state changes only through the defined transitions; every change logged with actor, time and reason |
| Performance | Largest Contentful Paint under 2.5 s on mobile 4G; API p95 under 500 ms |
| Availability | 99.5% monthly; daily backups with a tested restore; recovery point 24 h, recovery time 4 h |
| Weak connectivity | Ticket viewable offline; vendor check-in works offline under the rules in the Vendor chapter |
| Security | HTTPS, role-based access, second factor for staff, hosted card entry, signed QR tokens, audit logs, encryption at rest |
| Privacy | DPDP controls in the Compliance section; personal data and backups hosted in India |
| Notifications | Delivery tracked per channel; fallback within 2 minutes; failures visible to admin |
| Observability | Alerts for webhook failures, notification failures, reconciliation mismatches and oversold slots |
| SEO | Server-side rendering and JSON-LD for TouristAttraction, Offer and FAQ |
| Accessibility and language | WCAG 2.1 AA; English at launch, Malayalam for the vendor portal and privacy notice |
| Documentation | OpenAPI specification maintained from the first sprint |

Stack from the pitch: Next.js, TypeScript and Tailwind; NestJS or equivalent API; PostgreSQL and Redis; Razorpay, WhatsApp Business Cloud API, a DLT-registered SMS provider and Google Maps; hosting in India.

**Corrections to the pitch.** React web components do not transfer directly to React Native; share types, API client and business logic only. The 70–80% reuse and 50% time saving are unsupported, and do not apply if Flutter is chosen. Server-side rendering helps indexing but does not guarantee top search rankings.

## Decision log

Every open decision has an owner and a date. Decisions D-1 to D-11 and D-15 to D-20 must close before development estimates are fixed (proposed 15 Jan 2027); the rest before launch. Owners are roles; replace them with names. Until a row is Decided, the rest of this document assumes the recommendation.

| # | Decision | Recommendation (assumed in this BRD) | Owner | Decide by | Status |
| --- | --- | --- | --- | --- | --- |
| D-1 | Minimum advance | Higher of 30% and commission + GST + gateway fee | Founder, CA | 8 Jan 2027 | Recommended |
| D-2 | Razorpay Route eligibility for vendor split | Confirm with Razorpay; fall back to bank payouts; pay affiliates by invoiced payout | Finance, CA | 8 Jan 2027 | Recommended |
| D-3 | Payment gateway | Razorpay only in Phase 1, including international cards | Founder | 8 Jan 2027 | Recommended |
| D-4 | Instant booking versus vendor accept | Instant confirmation from the calendar; vendor cancellations follow J-T4 | Product lead | 8 Jan 2027 | Recommended |
| D-5 | Launch hubs | Alappuzha and Kochi; Munnar once operations are stable | Founder | 8 Jan 2027 | Recommended |
| D-6 | E-bikes and 4x4 jeeps | Include e-bikes; defer jeeps until Munnar, permits and the section 9(5) ruling | Founder, Ops lead | 15 Jan 2027 | Recommended |
| D-7 | Private versus shared pricing and capacity | Capacity per asset; suggest the cheaper option automatically | Product lead, Ops lead | 15 Jan 2027 | Recommended |
| D-8 | Rate unit and duration | Price per slot with one fixed duration | Product lead | 15 Jan 2027 | Recommended |
| D-9 | Mandatory checkout fields | Slot, phone and email mandatory | Product lead | 8 Jan 2027 | Recommended |
| D-10 | Stays | Enquiry only in Phase 1; booking only after the 9(5) ruling and a stay data model | Founder, CA | 15 Jan 2027 | Recommended |
| D-11 | Ground hosts, driver console, cabs | Keep WhatsApp enquiry; defer console and cabs | Founder | 15 Jan 2027 | Recommended |
| D-12 | "Zero middlemen" claim | Reword to "transparent platform pricing" | Founder | 31 Jan 2027 | Recommended |
| D-13 | "Zero upfront CAC" claim | Track cost per attributed booking | Founder | 31 Jan 2027 | Recommended |
| D-14 | Missing investor figures | Supply traction, market size, unit costs, ask and policy | Founder | Before investor circulation | Recommended |
| D-15 | 50% part-payment plan from the prototype | Park until a ground-host console exists | Founder | 15 Jan 2027 | Recommended |
| D-16 | Booking speed targets | First-time 90 s, returning 45 s, from Book to paid | Product lead | 15 Jan 2027 | Recommended |
| D-17 | Cancellation, reschedule and vendor penalty | Fees on booking value (gateway fee, 25%, 30%); one free reschedule up to 24 h; 10% vendor penalty | Founder, Lawyer | 15 Jan 2027 | Recommended |
| D-18 | Affiliate referral fee | 5% of booking value on Completed bookings, 7-day last-scan attribution | Founder, CA | 15 Jan 2027 | Recommended |
| D-19 | Tax bases | TCS base for cash balances; 9(5) categories; TDS handling under the 2025 Act | CA | 31 Jan 2027 | Recommended |
| D-20 | Vendor payout cadence | Weekly on Wednesday after the 48 h dispute window | Founder, Finance | 15 Jan 2027 | Recommended |
| D-21 | Support hours and SLAs | 6:00 to 21:00 IST daily plus emergency line; SLAs as proposed | Ops lead | 31 Jan 2027 | Recommended |
| D-22 | Data retention and privacy notice | Retention schedule and notice text as in Compliance | Lawyer | 31 Jan 2027 | Recommended |
| D-23 | Vendor licences, insurance and guest waiver | Confirm required documents per category and waiver wording | Lawyer | Before pilot | Recommended |

The v1 source flaws behind D-1 to D-14 (for example the 20% advance not covering a 22% commission, Route's ₹40 lakh turnover test, and the kayak shared-versus-private price inversion) are described in v1.

## Risks, delivery and acceptance

The pilot starts with a few Alappuzha vendors once the decisions due 15 Jan 2027 are closed; dates, budget and team size are not yet set.

| Risk | Mitigation |
| --- | --- |
| Vendors sell walk-ins without updating the calendar | One-tap block, morning confirmation (FR-V8), vendor penalty for overbooking |
| Guests and vendors bypass the platform | Guest protection only on OXP bookings, weekly payouts, repeat-booking monitoring |
| Monsoon and off-season demand drop | Weather stop and policy, seasonal cash-flow plan |
| Safety incident on a listed asset | Verification, insurance, auto-delisting on expiry, incident register |
| WhatsApp template rejected or delivery fails | SMS and email fallback, offline ticket |
| Two offline devices scan one ticket | Check-in lead device, earliest scan wins, duplicate-scan exception |
| Tax treatment wrong at launch | CA sign-off on D-19 before the payment build; ledger keeps every tax line separate |
| Affiliate fraud | Fees only on Completed bookings, self-referral block, scan anomaly review |

**Delivery stages**

1. Close decisions due 15 Jan 2027, legal and tax checks (D-19, D-22, D-23).
2. Design the data model, state machine, API contract and screens for all four users.
3. Build catalogue, inventory, booking, payment and notifications with fallback.
4. Build vendor portal with offline check-in, admin areas, payouts, tax reports and affiliate tracking.
5. Pilot with a few Alappuzha vendors and affiliates, then open Kochi.

**Acceptance criteria**

- [ ] Two simultaneous buyers of the last unit produce one confirmed booking and no charge or a refund for the other
- [ ] A late or duplicate payment is confirmed once or refunded
- [ ] A used or cancelled QR ticket is rejected online; two offline scans of one ticket produce one Boarded record and an exception
- [ ] Every booking reaches Settled, Refunded or Expired, through defined transitions only
- [ ] Cancellation refunds match the fee table for both Advance and Full plans
- [ ] Ledger totals equal gateway settlements plus recorded cash, with commission, GST, TCS and TDS lines
- [ ] An affiliate scan is attributed correctly through to payout, and clawed back after a refund
- [ ] A rejected WhatsApp template falls back to SMS and email within 2 minutes
- [ ] Each role sees only the data and actions in the permissions table
- [ ] Median Book-to-paid time meets D-16 in a usability test with 10 first-time users

### Glossary

| Term | Meaning |
| --- | --- |
| Booking value | Total price of the booking including taxes, before any refund |
| Advance | Online part of the booking value paid at checkout |
| Balance | Booking value minus amounts paid online; paid at the venue or online before the slot |
| Commission | OXP's percentage of booking value, frozen at payment |
| Check-in lead | The one vendor device allowed to scan a slot offline |
| ECO | E-commerce operator under GST law |
| TCS | Tax collected at source by OXP under GST section 52 |
| TDS | Income tax deducted at source by OXP |
| DLT | TRAI's registry for SMS senders and templates |
| Hub | A launch area with its own operations team, such as Alappuzha |

### Sources

- OXP Web Application BRD v1, 11 Dec 2026, and the OXP interactive prototype (HTML)
- [GST TCS rate cut to 0.5% from 10 Jul 2024](https://lookuptax.com/tax-changes/india/gst-tcs-reduction-2024)
- [Services where the e-commerce operator pays GST under section 9(5)](https://www.caclubindia.com/articles/gst-payable-by-eco-on-notified-services-46906.asp)
- [Section 194-O TDS on e-commerce](https://cleartax.in/s/section-194o)
- [DPDP Rules 2025 provisions and phased rollout](https://www.bdo.in/en-gb/news/2025/digital-personal-data-protection-rules-2025-%E2%80%94-check-provisions,-implementation-plan,-penalties)
- [Consumer Protection (E-Commerce) Rules 2020 summary](https://www.lkslaw.com/insights/news/e-commerce-consumer-protection-e-commerce-rules-2020-notified)
