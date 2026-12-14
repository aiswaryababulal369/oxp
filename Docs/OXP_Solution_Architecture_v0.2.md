# OXP: Solution Architecture & Database Design

**Document type:** Technical Design / Architecture Specification
**Product:** OXP, Kerala Experiences & Activities Marketplace (PWA)
**Version:** 0.2, reviewed and revised draft
**Prepared:** 13 December 2026 (v0.1: 12 December 2026)
**Launch scope:** Alappuzha, Kerala (see conflict C-2)
**Aligned to:** OXP BRD v2 (four user roles, decision log D-1 to D-23) and OXP Functional and Technical Specification (FRS) 1.0 draft, 13 Dec 2026, including its assumptions A-1 to A-14
**Status:** Proposed architecture. Rules marked **[A-n]** are configurable defaults awaiting business sign-off.

---

## 0. Review of v0.1: what changed and why

v0.1 is a sound skeleton: modular monolith, PostgreSQL as the final oversell guard, signed webhooks, booking snapshots, append-only finance and ownership checks in the backend are all kept. Its main gap is that it was written from BRD v1 (11 Dec) before BRD v2 and the FRS existed, so most money, check-in, notification and role rules were left as "to be designed". Several of those gaps are not just missing detail but would cause wrong behaviour if built as written. The table below lists each flaw, its impact and the fix in this version.

Severity: **High** = would cause overselling, money loss, a compliance breach or a rebuild. **Medium** = a missing flow or rule that blocks a BRD Must. **Low** = consistency or hygiene.

### 0.1 Flaw and changelog table

| # | Area | Flaw in v0.1 | Impact | Fix in v0.2 | Sev. | Section |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Oversell guard | Capacity is derived by summing rows in `inventory_holds` and `bookings` under `SELECT ... FOR UPDATE`. Constraints #12 and #14 cannot be written as a database constraint in that model, so the "final guard" is only as good as every code path remembering to lock. JPA load-modify-save on `slots` would also lose updates. | Overselling under concurrency or from any code path (admin tool, reschedule, substitute) that forgets the lock. Violates BO-2. | Counter columns on `slot` (`units_held`, `units_confirmed`, `sale_mode`) changed only by a single conditional `UPDATE ... RETURNING`, plus a `CHECK (units_held + units_confirmed <= capacity_units)`. The constraint is now the real final guard. Native SQL, never JPA dirty-checking, for counters. | High | 5.4, 7.1 |
| F-02 | Asset reuse | `assets.activity_id` ties a boat to one activity, and slots hang off the asset only. A vendor who sells one houseboat as both "Sunset cruise" and "Day cruise" must create the boat twice, and nothing stops two overlapping slots on the same physical boat. | The same boat sold twice at the same time. | Many-to-many `listing_asset`; `slot` carries both `listing_id` and `asset_id`; a GiST exclusion constraint on `(asset_id, tstzrange(starts_at, ends_at + turnaround))` makes overlap impossible across listings. | High | 6.3, 7.1 |
| F-03 | Booking state machine | 7 states. Missing `PAYMENT_PENDING`, `RESCHEDULE_PENDING`, `VENDOR_CANCELLED`, `REFUND_PENDING`, `REFUNDED`, `DISPUTED`, `SETTLED`; no `EXPIRED → CONFIRMED` path for late payments; `NO_SHOW` and `CANCELLED` look terminal although money is still moving. No transition log. | Late UPI payments, disputes, substitutes and payouts have no state to live in, so they end up as flags and ad-hoc code. | Adopt the FRS 14-state machine with transition IDs T-01 to T-22, a guard per transition, `409` for anything else, and an append-only `booking_event` row in the same transaction. | High | 5.5 |
| F-04 | Hold model | Separate `inventory_holds` and `bookings` tables, with the booking created only after payment. The webhook must then create a booking from a hold, which is where duplicate-booking bugs live. Hold is 10 min flat, but UPI intent and bank OTP regularly take longer. | Duplicate bookings, lost snapshots, frequent "paid but expired" cases. | One `booking` row from the moment of hold (`HELD`), so price, commission, policy and affiliate snapshots are frozen at T-01 and payment simply moves the same row. Hold 10 min, extended to at least 15 min once checkout is submitted. | High | 5.2, 6.3 |
| F-05 | Hold abuse | No limit on holds per device, phone or IP. | A bot (or a competitor) can hold every slot in Alappuzha for free, 10 minutes at a time. | BR-17: max 3 active holds per device and per phone, 10 per IP per 10 min; device token required on `POST /holds`. | Medium | 5.2, 8.3 |
| F-06 | Redis role | Redis described as "temporary booking-hold coordination". | Two sources of truth for holds; Redis eviction or failover silently changes availability. | Redis is limited to rate limits, OTP attempt counters and short caches. Holds live only in PostgreSQL. | Medium | 3, 4.1 |
| F-07 | Webhook idempotency | Unique `provider_event_id` is right, but: no client-side `Idempotency-Key` store, no handling for a second captured payment on a confirmed booking, a payment on a cancelled booking, an amount mismatch, or a missed webhook. Processing is synchronous inside the webhook request. | Double charges never refunded, bookings stuck in pending when a webhook is lost, Razorpay retries on slow handlers. | `webhook_event` keyed by (provider, event_id), respond `200` within 5 s and process async; `payment.rzp_payment_id` unique; `idempotency_key` table for client POSTs; JOB-03 polls Razorpay for payments pending > 3 min; explicit rules for late, duplicate, mismatched and post-cancel payments. | High | 5.2, 5.3, 7 |
| F-08 | Side effects | "Domain events" between modules, but nothing guarantees an event is published if the process crashes after commit (or that it is not published if the transaction rolls back). No worker or scheduler exists, yet the design needs hold expiry, reminders, fallbacks, refunds, payouts and reconciliation. | Lost tickets and notifications, refunds issued twice or never. | Transactional `outbox` written in the same transaction as the state change; a worker role of the same Spring Boot artifact drains it with `FOR UPDATE SKIP LOCKED`; scheduled jobs run under ShedLock. Still no message broker. | High | 4.1, 4.3, 9 |
| F-09 | Money type | `NUMERIC(12,2)` rupees; percentages unspecified; no rounding rule. | Off-by-one-paisa mismatches against Razorpay (which works in paise), tax lines that do not add up. | `bigint` paise everywhere, rates in basis points, half-up rounding per computed line, never on totals (FRS §1). | Medium | 6.1 |
| F-10 | Advance payment | Advance amount left fully open (OPEN-01). If the advance is lower than commission + GST + gateway fee, OXP cannot collect its own commission, because the balance goes straight to the vendor at the venue. | Negative vendor balances and a receivable OXP must chase from small operators. | BR-03 [A-1]: advance = max(30 %, commission × (1 + GST) / (1 − gateway fee)), rounded up to ₹10, never above value; configurable. Negative vendor net carries forward and is invoiced after 30 days. | High | 5.6, 6.3 |
| F-11 | Ledger | Vendor-only ledger with debit/credit columns; `commission_entries` one row per booking. Cannot represent partial cancellation fees, commission reversals, credit notes, TCS, TDS, penalties, affiliate fees, gateway fees or cash collected at the venue (which OXP never held). | Payout amounts cannot be derived or audited; GST credit notes impossible; reconciliation by hand. | Single signed `ledger_entry` table with `party` (VENDOR, AFFILIATE, OXP, GOVT), full type list, `reversal_of`, link to `payout_line`. Cash at venue is a memo line. `payout_run` and `payout_line` with maker-checker. | High | 5.10, 6.3 |
| F-12 | GST, TCS, TDS | Only a checklist item. No PAN/GSTIN on vendors, no category flag for section 9(5) services, no commission invoices or credit notes, no GSTR-8 or TDS data. `tax_amount_snapshot` on booking is ambiguous (whose tax?). | Cannot file TCS/TDS returns from the system; risk of OXP becoming liable for vendor GST on 9(5) categories without knowing it. | Vendor and affiliate tax profile fields with validation; `category.gst_9_5` blocks instant booking for those categories; tax lines per BR-16 [A-8]; monthly invoice, credit note and return-data jobs; `tax_document` table. Section numbers flagged for CA review. | High | 6.3, 10.2 |
| F-13 | Cancellation and refunds | Policy stored as JSONB with no fee bands, no quote, no stale-quote check, no retained-fee split, no vendor or weather cancellation flow, no substitute offer, no manual refund path when a refund fails. `refunds` assumes one payment per booking. | Different amounts shown and charged; vendors not paid their share of fees; refunds stuck forever. | BR-05 to BR-09 [A-4] fee bands; quote valid 5 min with `ERR-BKG-QUOTE_STALE`; retained split; vendor/weather cancellation with 100 % refund or substitute; refund state machine with `NEEDS_MANUAL` → `PAID_MANUALLY`; refunds per payment. | High | 5.6, 5.7 |
| F-14 | Reschedule | Endpoint listed, no rules. Old QR stays valid after a reschedule because tickets have no version. | Guest boards on the old slot with an old ticket; capacity counted twice. | BR-06 [A-5] rules; `RESCHEDULE_PENDING` for paid differences; ticket `version`, old version `SUPERSEDED` and absent from new manifests. | High | 5.8, 6.3 |
| F-15 | Offline check-in | "Needs a carefully designed fallback." A `token_hash` can only be checked against the server, so offline scanning is impossible as designed. | Vendors at jetties with no signal cannot board guests, or board them with no record. | Ed25519-signed QR with public keys cached on the device; slot manifest in IndexedDB from 60 min before start; one check-in lead device per slot for offline; `client_scan_id` idempotent sync; first accepted scan wins; partial unique index on accepted check-ins; unsynced scans hold the payout. | High | 5.9, 10.4 |
| F-16 | WhatsApp fallback | `notification_logs` only. No template approval status, no DLT template IDs, no rule for when to fall back, no delivery-status webhooks. | Tickets silently not delivered when a template is paused or the guest is not on WhatsApp. | `template` table with provider status; `notification` rows with `fallback_of`; fallback when not delivered within 120 s or on "not a WhatsApp user"; status webhooks; quiet hours; admin resend console. | Medium | 5.12, 6.3 |
| F-17 | DPDP | Consent table only. No privacy request handling, retention schedule, anonymisation job, breach runbook, data masking for vendor and affiliate views. `booking_guests` collects every guest's name. | Breach of DPDP Act and Rules 2025 obligations, which phase in during 2026 and 2027; over-collection of guest data. | Lead guest only, minors as counts; `privacy_request`; retention job [A-10]; anonymisation; masking matrix; 72 h breach report flow; processor DPAs; consent versions enforced at checkout. | High | 5.13, 10.3 |
| F-18 | Roles | One ADMIN role, sub-roles "later". BRD v2 FR-A9 makes five staff sub-roles and 2FA a launch Must; vendor staff logins (FR-V10) also missing. | Finance, support and hub staff all get full platform access; no maker-checker on payouts. | Roles `STAFF_SUPER`, `STAFF_VERIFY`, `STAFF_HUBOPS`, `STAFF_SUPPORT`, `STAFF_FINANCE`, `VENDOR_OWNER`, `VENDOR_STAFF`, `TRAVELLER`, `AFFILIATE`; permission matrix; hub scoping; TOTP for staff; maker ≠ checker constraint. | High | 2.2, 10.1 |
| F-19 | India hosting | "AWS or another India-region provider", backups and third-party processors not covered. | Data or backups replicated outside India by default settings (cross-region snapshot copy, global error tracking, CDN logs). | Primary region AWS Mumbai (ap-south-1), DR copies in Hyderabad (ap-south-2); every processor listed with region; no PII in CDN-cached responses or error tracker payloads. | Medium | 4.6 |
| F-20 | Affiliate model | Attribution per code with a rate snapshot, but no per-location standees, no attribution window, no self-referral block, no earned/clawed-back states, no monthly statement or invoice, and a circular FK between `bookings` and `affiliate_attributions`. | Fees paid on cancelled or fraudulent bookings, no way to pay affiliates correctly. | `affiliate_location` (standee) codes; 7-day last-scan attribution [A-6]; self-referral rules; `referral` states PENDING → EARNED → IN_STATEMENT → PAID, VOID, CLAWED_BACK; fee only when boarded and completed; monthly `affiliate_statement` with invoice upload and TDS. | Medium | 5.11, 6.3 |
| F-21 | Vendor operations | Missing: daily "confirm the day", booking alert acknowledgement, slot manifest, no-show marking window, vendor cancellation with penalty, weather/safety stop, incidents, live hub board. | Hub ops cannot run a day of operations; the BRD's top operational risk (vendor not updating availability) has no control. | New flows and tables: `slot.vendor_confirmed_at`, SSE alerts, `weather_stop`, `incident`, hub board, no-show window, penalty lines (BR-09). | Medium | 5.7, 5.9, 6.3 |
| F-22 | Support and disputes | No support ticket, dispute or SLA model, though disputes freeze payouts. | Disputed money paid out before the dispute is decided. | `support_ticket`, `dispute`, SLA timers; dispute puts payout lines `ON_HOLD`. | Medium | 5.5, 6.3 |
| F-23 | Reconciliation | "Reconcile ledger against gateway reports" with no job, table or blocking rule. | Payouts released on payments that never settled. | JOB-12 daily settlement import, `settlement_item` matching, mismatches block the booking's payout lines. | Medium | 5.10 |
| F-24 | Stays | `stay` module in the package plan and Phase 5 build, while the model is undecided. | Effort and schema spent on an unapproved feature. | BRD v2 A-14: stays are **enquiry only** in Phase 1. `stay` module removed; enquiries cover them. | Low | 2.1 |
| F-25 | Stack currency | "Spring Boot 3.x" and "Java 17 or 21". Spring Boot 3.5 open-source support ended 30 June 2026 and 4.0 ends 31 Dec 2026. | Starting a new build on an unsupported framework line. | Spring Boot 4.1.x on Java 25 LTS (Java 21 acceptable). | Low | 3 |
| F-26 | Source documents | Based on BRD v1. The FRS (derived from BRD v2) specifies NestJS + BullMQ, while v0.1 specifies Spring Boot. | Two contradictory technical specs. | This version keeps Spring Boot (team preference) and maps every FRS mechanism to a Spring equivalent; FRS §2 should be updated to match (conflict C-1). | Medium | 0.2, 3 |
| F-27 | Misc. | No RPO/RTO; no `ETag`/`If-Match` on cancel/reschedule; reviews allowed on any completed booking (including no-shows); `payments.status` lacks `AUTHORIZED`; no payment purpose (initial, reschedule difference, balance). | Smaller correctness gaps. | RPO 24 h / RTO 4 h minimum with PITR; optimistic `version` on booking; review only if `boarded_at` set; payment purpose column. | Low | 6.3, 8, 9 |

### 0.2 Conflicts between documents that need a decision

| ID | Conflict | This document assumes | Who decides |
| --- | --- | --- | --- |
| C-1 | Backend stack: v0.1 says Spring Boot (team preference); FRS §2 says NestJS with BullMQ. | Spring Boot. The FRS mechanisms (outbox, idempotency, jobs, state machine) are stack-neutral and are mapped in section 4.3. Update FRS §2 once agreed. | Tech lead |
| C-2 | Launch hubs: v0.1 says Alappuzha only (latest clarification); BRD v2 / FRS A-14 say Alappuzha and Kochi. | Alappuzha only at launch; `hub` is a first-class column everywhere so Kochi is a data change (`hub.active = true`), not a code change. | Founder |
| C-3 | Activity approval: v0.1 DEC-01 "Admin approves each activity"; FRS uses listing `DRAFT → IN_REVIEW → PUBLISHED` with `STAFF_VERIFY` approving. | Same intent. Material edits (price, safety, capacity, location, inclusions) send a published listing back to review; price changes use the price-change request (UC-V11). | Product lead |
| C-4 | Vendor accept step: an earlier brief mentioned "vendor accept"; FRS A-3 and v0.1 DEC-04 say instant confirmation. | Instant confirmation; vendor gets an alert that must be acknowledged, not accepted. | Product lead |

---

## 1. Purpose

This document translates the OXP business requirements (BRD v2) and the functional specification (FRS) into a solution architecture and logical database design. It guides API design, implementation, estimation and development handover. Where this document and the FRS differ on behaviour, the FRS wins and this document is corrected; where they differ on technology, this document wins (C-1).

OXP is a multi-vendor marketplace where travellers discover and book verified tourism activities in Kerala. Vendors manage assets, listings, slots and check-in. OXP staff verify vendors and affiliates, approve listings, run hub operations, handle support, refunds and payouts. Affiliates (hotels, homestays, cafes, agencies) earn a fee on bookings that start from their QR standees.

### 1.1 Design principles

1. Build a reliable MVP for Alappuzha before expanding to other hubs; every table that is hub-specific carries `hub_id` from day one.
2. Use a **modular monolith** for Phase 1: one Spring Boot artifact, deployed in two roles (API and worker).
3. Keep all business rules and authorisation checks in the backend service layer.
4. **PostgreSQL constraints are the final guard** against overselling, double boarding, double payout and overlapping rules. Application checks are for good error messages, not for correctness.
5. Every external input (client POST, webhook, offline sync) is idempotent by a stored key.
6. Every side effect (notification, refund, payout, PDF) is published from a transactional outbox after commit, and every consumer is idempotent.
7. Freeze price, commission, policy version and affiliate attribution on the booking at hold time.
8. Money in integer paise, rates in basis points; finance records are append-only and corrected by reversal.
9. Business rules that are still assumptions are configuration, not code (FRS §18).
10. Personal data is minimised, masked by role, kept in India and deleted on schedule.

---

## 2. Product Scope and Users

### 2.1 Phase 1 scope

- Launch hub: **Alappuzha** (C-2). Multi-hub ready.
- Traveller PWA: explore, listing detail with live capacity, 10-minute hold, OTP, pay advance or full, QR ticket (works offline), My Trips, cancel and reschedule under policy, vendor-cancellation choice, support and disputes, privacy centre, reviews (Should), custom trip enquiry (Should), balance online (Should).
- Vendor portal (English and Malayalam): onboarding with documents and e-signed agreement, assets, listings, slot rules, calendar, confirm the day, booking alerts, manifest, online and offline QR scan, balance status, no-show, vendor cancellation, ledger and statements, staff logins (Should).
- Staff console: verification, catalogue and policy, live hub board, weather stops, incidents, booking search, support and disputes, exceptional refunds, reconciliation, payout runs, tax reports, notification console, assisted booking (Should), privacy requests, users and access review.
- Affiliate area: application, standee QR codes per location, dashboard with masked referrals, monthly statements and invoices, assisted booking and attribution disputes (Should).
- **Stays: enquiry only in Phase 1** (A-14). No room inventory, no `stay` module. Stay enquiries use the `enquiry` table with `type = STAY`.
- Out of Phase 1: jeeps and cabs as bookable categories (A-14), native mobile apps (APIs are ready for them), Route split settlement unless Razorpay confirms eligibility (A-13).

### 2.2 User roles

| Role code | User | Main responsibilities | Access boundary |
| --- | --- | --- | --- |
| `TRAVELLER` | Guest | Book, pay, view tickets, cancel/reschedule under policy, dispute, review, privacy requests | Own bookings and profile |
| `VENDOR_OWNER` | Operator owner | Onboarding, assets, listings, slots, bookings, check-in, cancellations, ledger, staff | Own vendor and its resources |
| `VENDOR_STAFF` | Boat driver, desk staff | Today view and Scan only | Owner's assets, today's slots |
| `AFFILIATE` | Partner business | Standees, referrals (masked), statements, assisted booking | Own affiliate data |
| `STAFF_SUPER` | OXP admin | Catalogue, commission, policy, users, privacy requests | Platform-wide, all actions audited |
| `STAFF_VERIFY` | Verification | Vendor and affiliate verification, listing approval | Verification queue |
| `STAFF_HUBOPS` | Hub operations | Live board, weather stops, incidents, assisted booking, refunds within policy | Assigned hubs only |
| `STAFF_SUPPORT` | Support | Tickets, disputes, cancellations and refunds within policy, resend notifications | All bookings, masked finance |
| `STAFF_FINANCE` | Finance | Reconciliation, payout runs (maker or checker), exceptional refunds, tax reports | Finance data; maker ≠ checker |

The full permission matrix is in section 10.1. Roles are data (`role`, `permission`, `role_permission`), so further sub-roles need no redesign.

### 2.3 Confirmed business decisions (kept from v0.1)

| ID | Decision | Outcome |
| --- | --- | --- |
| DEC-01 | Activity publishing | Vendor creates listing → staff approve → published (C-3) |
| DEC-02 | Vendor catalogue | One vendor, many listings and assets |
| DEC-03 | Marketplace catalogue | Many vendors may offer similar activities |
| DEC-04 | Booking confirmation | Instant after payment capture and capacity secured (A-3) |
| DEC-05 | Booking type | Shared (per seat) and private (whole asset per slot) |
| DEC-06 | Admin structure | **Changed:** five staff sub-roles at launch (BRD v2 FR-A9) |
| DEC-07 | Commission | Configurable by category, vendor and date range (BR-15) |
| DEC-08 | Stays | **Changed:** enquiry only in Phase 1 (A-14) |
| DEC-09 | Launch geography | Alappuzha (C-2) |

### 2.4 Open decisions, now with proposed defaults

v0.1 left these open with no default, which blocks estimation. BRD v2 proposes a default for each; the system implements the default as configuration so a different decision changes data, not code.

| v0.1 ID | Topic | Proposed default | FRS ref | Config key |
| --- | --- | --- | --- | --- |
| OPEN-01 | Advance payment | max(30 %, commission + GST + gateway fee floor); plans Advance or Full only | A-1, A-2 | `payment.advance.min_bps`, `payment.plans` |
| OPEN-02 | Vendor settlement | Bank payouts from OXP's account weekly (Wednesday); Route only if eligible | A-7, A-13 | `payouts.mode`, `payout.*` |
| OPEN-03 | Affiliate eligibility | Hotels, homestays, hostels, cafes, travel agencies; verified like vendors | FR-F1 | — |
| OPEN-04 | Stay model | Enquiry only | A-14 | `category.instant_bookable` |
| OPEN-05 | Cancellation | > 48 h gateway fee only; 24–48 h 25 %; < 24 h or no-show 30 %; vendor penalty 10 %; one free reschedule ≥ 24 h | A-4, A-5 | `policy_version` |
| OPEN-06 | Legal/compliance | Mandatory documents per category (VR-30); TCS base full value; 9(5) categories not instantly bookable | A-8, A-11 | `category.*`, `tax.*` |
| OPEN-07 | Payment provider | Razorpay Standard Checkout, Orders, Refunds; payouts via a current-account payouts product | — | — |
| OPEN-08 | Pricing | Private price per slot; shared price per seat (adults + minors); tax-inclusive | BR-01 | listing columns |
| OPEN-09 | Affiliate fee | 5 % of value before vendor GST, 7-day last-scan, earned only when boarded and completed, monthly by the 10th, min ₹500 | A-6, A-7 | `affiliate.*` |
| OPEN-10 | Stay commission | Not needed while stays are enquiry only | — | — |

---

## 3. Technology Stack

| Layer | Technology | Responsibility | Change from v0.1 |
| --- | --- | --- | --- |
| Frontend | Next.js (App Router) + React + TypeScript | All four role areas in one PWA; SSR for public pages | Same |
| PWA | Service worker (Workbox or Serwist), IndexedDB | Offline tickets, vendor manifest, offline scan queue, background sync | **New** |
| Styling / UI | Tailwind CSS + shadcn/ui (Radix) | Accessible components, "Kayal" design system | Library chosen |
| Forms / server state | React Hook Form + Zod; TanStack Query | Validation, API caching | Same |
| QR | `zxing`-based scanner in browser; `@noble/ed25519` for offline signature check | Scan and verify without network | **New** |
| i18n | Translation catalogue (`en`, `ml`) | Malayalam vendor portal and privacy notice | **New** |
| Backend | **Java 25 LTS** (21 acceptable), **Spring Boot 4.1.x** | REST API and worker | Version fixed (F-25) |
| Security | Spring Security, JWT access (15 min) + rotating refresh in httpOnly cookie; TOTP for staff | AuthN/AuthZ | TOTP added |
| Persistence | Spring Data JPA/Hibernate for aggregates; **native SQL / jOOQ for counters, ledger and reports** | ORM where safe, SQL where atomicity matters | **Changed** (F-01) |
| Database | PostgreSQL 16+ with `btree_gist` and PostGIS | Source of truth, constraints, exclusion constraints, hub polygons | Extensions named |
| Migrations | Flyway | Versioned schema | Same |
| Jobs and outbox | Transactional outbox table + worker using `FOR UPDATE SKIP LOCKED`; ShedLock (JDBC) for scheduled jobs | Async side effects and timers with no broker | **New** (F-08) |
| Cache / limits | Redis 7 (managed) | Rate limits, OTP attempt counters, short caches. **Not** holds. | **Changed** (F-06) |
| Payments | Razorpay Orders, Standard Checkout, Refunds, Settlements API; payouts product for vendor/affiliate transfers | Collection, refunds, payouts | Detailed |
| Messaging | WhatsApp Business Cloud API (utility templates), DLT-registered SMS provider, transactional email | Tickets, alerts, OTP | Same, plus status webhooks |
| Files | S3 (private buckets, SSE-KMS), signed URLs 10 min | Documents, photos, ticket PDFs, exports | Same |
| PDFs | OpenPDF or Flying Saucer in worker | Tickets, receipts, invoices, statements | **New** |
| Maps | Google Maps JS + Static Maps + Places | Boarding points, ticket map | Same |
| Hosting | AWS Mumbai (ap-south-1); DR copies in Hyderabad (ap-south-2) | All data in India | Region fixed (F-19) |
| Compute | ECS Fargate (API ×2 min, worker ×1–2); RDS PostgreSQL Multi-AZ with PITR; ElastiCache Redis | Managed, no Kubernetes | Concrete |
| CI/CD | GitHub Actions | Build, test, SAST, dependency scan, OpenAPI diff | Chosen |
| Tests | JUnit 5, Testcontainers (real PostgreSQL), Playwright, k6, Pact or stored-payload contract tests | Incl. concurrency and offline E2E | Expanded |
| Observability | OpenTelemetry → CloudWatch / Grafana; Sentry (EU/US data plane disabled for PII, or self-hosted in India) | Traces, metrics, errors | Data residency noted |

Still avoid Kubernetes, microservices and a message broker in Phase 1. The outbox and job tables give at-least-once delivery without one.

---

## 4. High-Level Solution Architecture

### 4.1 Logical architecture

```mermaid
flowchart TB
    subgraph Clients
        PWA["Next.js PWA - Traveller, Vendor, Staff, Affiliate areas"]
    end

    subgraph OXP["OXP platform - AWS Mumbai"]
        API["Spring Boot API role - /api/v1"]
        WRK["Spring Boot worker role - outbox, jobs, PDFs"]
        PG[("PostgreSQL - source of truth")]
        REDIS[("Redis - rate limits, OTP counters, cache")]
        S3[("S3 - documents, photos, PDFs")]
    end

    subgraph External
        RZP["Razorpay - orders, refunds, settlements, payouts"]
        WA["WhatsApp Cloud API"]
        SMS["SMS provider - DLT"]
        EM["Email provider"]
        MAP["Google Maps"]
    end

    PWA -->|HTTPS JSON, SSE| API
    PWA -->|hosted checkout| RZP
    PWA --> MAP
    API --> PG
    API --> REDIS
    API --> S3
    API -->|writes outbox rows| PG
    WRK -->|drains outbox, runs jobs| PG
    WRK --> RZP
    WRK --> WA
    WRK --> SMS
    WRK --> EM
    WRK --> S3
    RZP -->|signed webhooks| API
    WA -->|status webhooks| API
    SMS -->|delivery reports| API
```

### 4.2 Application channels

Route groups in one Next.js codebase: `/(traveller)`, `/vendor`, `/admin`, `/partner`. Screen inventory and wireframes are in the design pack (T1–T16, V1–V10, A1–A10, F1–F4).

**Traveller** - Explore and filter by hub, category, date, mode. Listing detail with live seats and the cheaper-mode hint (BR-02). Hold with countdown, OTP, checkout with fee preview, Razorpay. Ticket cached offline. My Trips with receipt and tax invoice. Cancel and reschedule with a quote first. Vendor-cancellation choice page. Help and disputes. Privacy centre.

**Vendor** - Onboarding wizard with documents and e-sign. Assets, listings, slot rules, calendar. Today: confirm day, block slots, booking alerts (SSE, sound, acknowledge). Scan (online and offline), guests boarded, balance status, no-show. Cancel slots with reason. Ledger, weekly statements, tax certificates. Staff and devices.

**Staff console** - Verification queue. Catalogue, commission and policy versions. Live hub board. Weather stop with preview. Incidents. Booking search. Tickets and disputes. Finance: reconciliation, payout runs, exceptional refunds, tax exports. Notification console. Users, roles, access review. Privacy requests. Dashboard.

**Affiliate** - Dashboard (scans, bookings, conversion, fees by status), referrals with masked refs, standees, statements and invoice upload, profile, assisted booking.

### 4.3 Backend architecture: modular monolith

One Spring Boot artifact. `oxp.role=api` serves HTTP; `oxp.role=worker` drains the outbox and runs scheduled jobs. Modules talk through service interfaces and in-process events; a module never reads another module's tables directly. Spring Modulith can enforce the module boundaries in tests.

| Module | Responsibilities | Change |
| --- | --- | --- |
| `identity` | OTP, staff password + TOTP, JWT, refresh rotation, devices, roles, permissions | TOTP, devices |
| `traveller` | Traveller profile, consents | Renamed from `customer` |
| `vendor` | Vendor onboarding, tax profile, bank verification, documents, agreement, staff | Tax, agreement |
| `catalogue` | Hubs (polygon), categories (flags), listings, photos, publication, price-change requests | Flags, price change |
| `inventory` | Assets, listing-asset link, slot rules, slot generation, counters, blocks, day confirmation | Counters, rules |
| `booking` | State machine, holds, checkout, cancellation and reschedule quotes, vendor cancellation, substitutes, no-show, disputes link | Full state machine |
| `payment` | Orders, verify, webhooks, refunds, late/duplicate payments, settlement import | Expanded |
| `pricing` | BR-01 to BR-09 calculators, policy versions | Merged with policy |
| `commission` | Rules (BR-15) and resolution | Same |
| `ledger` | Ledger entries, payout runs and lines, holds, reconciliation, negative carry-forward | Replaces `settlement` |
| `tax` | TCS, TDS, GST on commission, invoices, credit notes, return data | **New** |
| `affiliate` | Affiliates, locations, scans, attribution, referrals, statements | Expanded |
| `ticketing` | Ticket versions, Ed25519 signing, key rotation, manifests, check-ins, offline sync | Offline |
| `notification` | Templates, sends, fallback, status webhooks, SSE alerts, quiet hours | Templates, fallback |
| `support` | Support tickets, disputes, SLA timers | **New** |
| `hubops` | Live board, weather stops, incidents, exceptions | **New** |
| `review` | Reviews and vendor replies | Same |
| `enquiry` | Custom trips and stay enquiries | Covers stays |
| `privacy` | Privacy requests, anonymisation, retention | **New** |
| `reporting` | Dashboard KPIs, exports | Same |
| `audit` | Append-only audit log | Same |
| `platform` | Outbox, job runner, idempotency keys, webhook inbox, feature flags, config | **New** |

### 4.4 Backend package structure

```text
com.oxp
├── OxpApplication.java
├── platform          (outbox, jobs, idempotency, webhook inbox, config, flags)
├── common            (errors, security filters, money/bps types, clock)  - no business logic
├── identity
├── traveller
├── vendor
├── catalogue
├── inventory
├── booking
│   ├── api           (controllers, DTOs)
│   ├── domain        (state machine, transitions, guards)
│   ├── application   (use-case services)
│   └── infra         (repositories, native SQL)
├── payment
├── pricing
├── commission
├── ledger
├── tax
├── affiliate
├── ticketing
├── notification
├── support
├── hubops
├── review
├── enquiry
├── privacy
├── reporting
└── audit
```

A shared `Money` (long paise) and `Bps` (int) value type lives in `common`; floating point is banned by an ArchUnit test.

### 4.5 Frontend structure

```text
src/
├── app/
│   ├── (traveller)/   explore, x/[slug], checkout/[holdId], trips, trips/[ref], help, privacy-centre, plan-my-trip
│   ├── vendor/        today, scan, calendar, assets, listings, documents, ledger, staff, help
│   ├── admin/         dashboard, verification, catalogue, policy, hubs/[hub]/live, bookings, tickets,
│   │                  finance/(reconciliation|payouts|refunds|tax), affiliates, notifications, users, privacy
│   └── partner/       dashboard, referrals, standees, statements, profile, assist
├── sw/                service worker: ticket cache, manifest sync, offline scan queue
├── features/          booking, payments, checkin, ledger, affiliate
├── lib/               api client (generated from OpenAPI), auth, i18n, idb, qr-verify
└── components/
```

Hiding a menu item is not authorisation; every check is repeated in the service layer.

### 4.6 Deployment and data residency

```mermaid
flowchart LR
    U[Users] --> CF["CloudFront - public pages and static assets only"]
    CF --> ALB[Load balancer]
    ALB --> API1[API task 1]
    ALB --> API2[API task 2]
    API1 --> RDS[("RDS PostgreSQL Multi-AZ, PITR - ap-south-1")]
    API2 --> RDS
    W[Worker tasks] --> RDS
    API1 --> RC[(ElastiCache Redis)]
    API2 --> RC
    RDS -.->|encrypted snapshot copy| DR[("Snapshots - ap-south-2 Hyderabad")]
    S3A[("S3 ap-south-1")] -.->|replication| S3B[("S3 ap-south-2")]
```

- Environments: `dev`, `staging` (Razorpay test mode, WhatsApp test number), `prod`. Separate AWS accounts for prod.
- All primary data, backups, logs and replicas in India (BRD NFR). Cross-region copy only to another Indian region.
- CloudFront caches only anonymous public responses (listing pages for 60 s, images). Authenticated API responses send `Cache-Control: private, no-store`.
- Processors that may hold personal data (Razorpay, Meta, SMS, email, Maps, error tracking) each need a DPA and a known processing region; error tracking scrubs PII before send.
- Secrets in AWS Secrets Manager; KMS keys per environment; the QR signing private key is in KMS-protected storage and only the worker reads it.

---

## 5. Key End-to-End Workflows

### 5.1 Vendor onboarding and listing approval

```mermaid
flowchart TD
    A[Vendor signs up by phone OTP, picks language] --> B[Legal and tax details: PAN, GSTIN optional]
    B --> C[Bank account, penny-drop verified]
    C --> D[Upload category documents with expiry dates]
    D --> E[E-sign vendor agreement by OTP]
    E --> F[Status SUBMITTED, queue SLA 3 business days]
    F --> G{STAFF_VERIFY review per document}
    G -->|Return with reasons| H[Vendor fixes and resubmits]
    H --> F
    G -->|Approve| I[Vendor VERIFIED, expiry tracking starts]
    I --> J[Create assets, listings, slot rules]
    J --> K[Listing IN_REVIEW]
    K --> L{STAFF_VERIFY review}
    L -->|Return| M[Vendor edits]
    M --> K
    L -->|Approve| N[Listing PUBLISHED, JOB-10 generates slots 90 days ahead]
    N --> O[Document expires: JOB-11 blocks listings, suspends vendor if mandatory]
    O --> P[Vendor uploads new document]
    P --> G
```

Rules:
- Bank verification failure blocks submission (UC-V01 A2a). A document expiring within 7 days cannot be uploaded (VR-23).
- Mandatory documents per category come from `category.required_doc_types` [A-11].
- Material edits to a published listing (price, safety, capacity, location, inclusions, photos of the asset) return it to `IN_REVIEW`; price edits go through the price-change request and never touch existing bookings.
- A suspended vendor or `BLOCKED` listing stops new holds (VR-10); existing bookings go to Hub ops for a decision, not auto-cancelled.

### 5.2 Booking and payment (happy path)

This replaces the v0.1 sequence, which confirmed bookings synchronously inside the webhook and returned the ticket to the customer from the webhook call.

```mermaid
sequenceDiagram
    autonumber
    actor T as Traveller PWA
    participant API as OXP API
    participant DB as PostgreSQL
    participant RZ as Razorpay
    participant W as Worker
    participant V as Vendor PWA

    T->>API: POST /holds with slot, mode, guests, Idempotency-Key, device token
    API->>DB: Conditional UPDATE slot counters, insert booking HELD with snapshots
    DB-->>API: 1 row updated
    API-->>T: bookingId, holdExpiresAt now + 10 min
    T->>API: POST /auth/otp then /auth/otp/verify
    API-->>T: Access token, refresh cookie
    T->>API: POST /bookings/id/checkout with contact, consents, plan
    API->>API: Compute amountDueNow per BR-03
    API->>RZ: Create order, receipt = bookingId
    RZ-->>API: order_id
    API->>DB: payment CREATED, booking PAYMENT_PENDING, hold extended to at least now + 15 min
    API-->>T: order_id, amount
    T->>RZ: Standard Checkout, UPI intent or card
    RZ-->>T: payment_id, signature
    T->>API: POST /payments/verify
    API->>API: Check HMAC signature only
    API-->>T: 202 Accepted
    RZ->>API: Webhook payment.captured, signed
    API->>DB: Insert webhook_event, duplicate event id is ignored
    API-->>RZ: 200 within 5 s
    W->>DB: Pick event, lock booking FOR UPDATE
    W->>DB: Check amount, move units held to confirmed, booking CONFIRMED, ticket v1, ledger lines, outbox rows
    W->>V: SSE booking alert and WhatsApp NTF-02
    W->>T: WhatsApp NTF-01, email with ticket PDF
    loop every 2 s up to 60 s
        T->>API: GET /bookings/id
    end
    API-->>T: CONFIRMED with QR, cached by service worker
```

Rules:
1. The browser redirect or checkout callback is never proof of payment. `POST /payments/verify` checks the signature and may fetch the payment from Razorpay; if it is `captured`, the same confirm handler runs, so whichever of verify, webhook or JOB-03 comes first confirms, and the rest no-op.
2. Confirmation guard: captured amount = order amount = `amount_due_now`, currency INR (VR-13). On mismatch the booking is not confirmed, the payment is refunded and Finance is alerted.
3. If the PWA is still waiting after 60 s it shows "Payment received, confirming your booking"; JOB-03 polls Razorpay for every `PAYMENT_PENDING` booking older than 3 minutes.
4. Holds are limited per device, phone and IP (BR-17). `POST /holds` with the same device and slot returns the existing hold.

### 5.3 Late, duplicate and mismatched payments

```mermaid
flowchart TD
    E[Captured payment event for booking B] --> S{Booking state}
    S -->|PAYMENT_PENDING| C[Confirm T-04]
    S -->|EXPIRED| R{Re-run atomic hold UPDATE}
    R -->|1 row| C2[Confirm T-05]
    R -->|0 rows, sold out| F[Full refund T-06, NTF-12]
    S -->|CONFIRMED, same payment id| N[No-op]
    S -->|CONFIRMED, different payment, purpose INITIAL| D[Refund second payment in full, Finance alert]
    S -->|CANCELLED or REFUND_PENDING| X[Refund in full]
    C --> A{Amount equals amount due now}
    C2 --> A
    A -->|No| M[Do not confirm, refund, alert Finance]
    A -->|Yes| OK[Booking confirmed]
```

### 5.4 Shared and private inventory

- **Slot** = one asset, one listing, one time window. `capacity_units` = asset seats.
- **Shared** booking consumes `adults + minors` seats and sets `sale_mode = SHARED`.
- **Private** booking consumes all seats and sets `sale_mode = PRIVATE`; requires `sale_mode = OPEN` and both counters 0.
- `sale_mode` returns to `OPEN` when both counters reach 0 again.
- One physical asset cannot be in two overlapping slots, even for different listings (exclusion constraint with 15 min turnaround, VR-27).
- Invariant enforced by the database: `units_held + units_confirmed <= capacity_units`, both ≥ 0.
- Acceptance test: 50 concurrent private holds on one slot produce exactly one `HELD` booking; 50 concurrent single-seat holds on a 10-seat slot produce exactly 10.

SQL for this is in section 7.1.

### 5.5 Booking state machine

Replaces the 7-state v0.1 model. Source: FRS §5.

```mermaid
stateDiagram-v2
    [*] --> HELD: T-01 hold created
    HELD --> PAYMENT_PENDING: T-02 checkout
    HELD --> EXPIRED: T-03 expired
    PAYMENT_PENDING --> EXPIRED: T-03 expired
    PAYMENT_PENDING --> CONFIRMED: T-04 captured
    EXPIRED --> CONFIRMED: T-05 late pay, capacity free
    EXPIRED --> REFUND_PENDING: T-06 late pay, sold out
    CONFIRMED --> RESCHEDULE_PENDING: T-07 new slot costs more
    RESCHEDULE_PENDING --> CONFIRMED: T-08 paid or lapsed
    CONFIRMED --> VENDOR_CANCELLED: T-09 vendor or weather
    CONFIRMED --> CANCELLED: T-10 guest or staff
    VENDOR_CANCELLED --> CANCELLED: T-11 refund chosen or timeout
    VENDOR_CANCELLED --> CONFIRMED: T-12 substitute accepted
    CANCELLED --> REFUND_PENDING: T-21 refund due
    CANCELLED --> SETTLED: T-20 fee kept, paid out
    REFUND_PENDING --> REFUNDED: T-13 gateway confirms
    REFUNDED --> SETTLED: T-22 vendor share paid
    CONFIRMED --> BOARDED: T-14 scanned
    CONFIRMED --> NO_SHOW: T-15 after grace
    BOARDED --> COMPLETED: T-16 end + 2 h
    NO_SHOW --> COMPLETED: T-16 dispute window over
    NO_SHOW --> DISPUTED: T-17
    COMPLETED --> DISPUTED: T-17 within 48 h
    DISPUTED --> COMPLETED: T-18 rejected
    DISPUTED --> REFUND_PENDING: T-19 upheld
    COMPLETED --> SETTLED: T-20 payout paid
    REFUNDED --> [*]
    SETTLED --> [*]
    EXPIRED --> [*]
```

| State | Units counted as | Terminal |
| --- | --- | --- |
| `HELD`, `PAYMENT_PENDING` | held | No |
| `EXPIRED` | none | Yes, unless a late payment arrives |
| `CONFIRMED`, `BOARDED`, `NO_SHOW`, `COMPLETED`, `DISPUTED` | confirmed | No |
| `RESCHEDULE_PENDING` | confirmed (old slot) + held (new slot) | No |
| `VENDOR_CANCELLED` | confirmed until resolved | No |
| `CANCELLED`, `REFUND_PENDING` | none | No |
| `REFUNDED` | none | Yes if nothing was retained |
| `SETTLED` | confirmed or none | Yes |

Implementation rules:
- The transition table (T-01 to T-22, with guards and side effects) is code in `booking.domain` and is the only way to change `booking.state`. Any other transition returns `409 ERR-BKG-INVALID_TRANSITION`.
- Each transition: lock the booking row (`SELECT ... FOR UPDATE`), check guard, update with `version = version + 1`, insert `booking_event`, insert `outbox` rows, commit. All in one transaction.
- A database trigger rejects `UPDATE booking SET state` unless a matching `booking_event` row was inserted in the same transaction (belt and braces against code that bypasses the service).
- Client mutations that act on possibly stale data (cancel, reschedule) send `If-Match: <version>`.

### 5.6 Guest cancellation and refund (new)

```mermaid
sequenceDiagram
    autonumber
    actor T as Traveller
    participant API as OXP API
    participant DB as PostgreSQL
    participant W as Worker
    participant RZ as Razorpay

    T->>API: POST /bookings/id/cancel/quote
    API->>API: Band from hours to slot start, BR-05 fee, refund, retained split BR-07
    API-->>T: quoteId valid 5 min, fee, refund
    T->>API: POST /bookings/id/cancel with quoteId, reason, If-Match
    alt Quote expired or band changed
        API-->>T: 409 ERR-BKG-QUOTE_STALE, re-quote
    else Quote valid
        API->>DB: T-10 CANCELLED, release units, ticket VOID
        API->>DB: Ledger lines for retained split, commission reversals with credit note
        API->>DB: T-21 REFUND_PENDING, refund row CREATED per payment, outbox
        API-->>T: Cancelled, refund amount and timeline
        W->>RZ: Create refund on payment, notes.refund_id = OXP refund id
        RZ-->>W: rzp_refund_id
        RZ->>API: Webhook refund.processed
        API->>DB: refund PROCESSED, when all refunds done T-13 REFUNDED
        W->>T: NTF-08 refund processed
    end
    opt refund.failed
        W->>RZ: Retry once after 1 h, after fetching refunds of the payment
        W->>DB: Still failing, refund NEEDS_MANUAL, Finance queue
        W->>T: Ask for UPI ID, Finance pays and marks PAID_MANUALLY
    end
```

Fee rules [A-4], all on booking value `V`, based on hours `h` from now to slot start in IST:
- `h > 48`: fee = actual gateway fee + tax on captured payments (from Razorpay `fee`, `tax`). Retained amount is OXP's; no commission, no vendor share.
- `24 < h ≤ 48`: fee = 25 % of `V`. `h ≤ 24` or no-show: 30 % of `V`.
- `refund = max(0, paid_online − fee)`. Nothing extra is collected if `paid_online < fee`.
- Retained split (outside the > 48 h band): commission = retained × c; GST on commission; TCS and TDS per CA ruling; remainder is the vendor's share, paid in the next payout run after the refund is processed.

### 5.7 Vendor cancellation and weather or safety stop (new)

```mermaid
sequenceDiagram
    autonumber
    actor V as Vendor or Hub ops
    participant API as OXP API
    participant DB as PostgreSQL
    participant W as Worker
    actor T as Traveller

    V->>API: POST /vendor/cancellations or /admin/weather-stops, reason, slots or assets, window
    API->>DB: Preview affected bookings, boarded ones excluded
    API-->>V: Preview list, bookings within 30 min flagged for phone follow-up
    V->>API: Confirm
    API->>DB: Block slots, each CONFIRMED booking T-09 VENDOR_CANCELLED
    API->>DB: decision_deadline = min of now + 2 h and slot start - 1 h
    API->>DB: If reason not WEATHER or SAFETY, PENALTY ledger line 10 percent of V
    W->>T: NTF-06 by WhatsApp and SMS with choice link
    alt Traveller picks substitute
        T->>API: POST /bookings/id/vendor-cancellation/decision SUBSTITUTE
        API->>DB: Atomic hold on substitute slot, T-12 CONFIRMED, ticket version + 1
        W->>T: NTF-04 new ticket
    else Traveller picks refund, or JOB-06 at deadline
        API->>DB: T-11 CANCELLED, T-21 REFUND_PENDING, 100 percent of paid online
        W->>T: NTF-05 and refund flow 5.6
    end
```

- Weather or safety: OXP bears the gateway fee. Vendor fault (`BREAKDOWN`, `OVERBOOKED`, `OTHER`): gateway fee and 10 % penalty on the vendor ledger [A-4]; Hub ops can reclassify or waive within 24 h, audited.
- Substitute price differences are absorbed; the substitute vendor is paid on the original value (BR-08).
- A vendor cannot simply "block" a slot that has confirmed bookings; that path is refused and points to this flow.

### 5.8 Reschedule (new)

```mermaid
sequenceDiagram
    autonumber
    actor T as Traveller
    participant API as OXP API
    participant DB as PostgreSQL
    participant RZ as Razorpay

    T->>API: POST /bookings/id/reschedule/quote with new slot
    API->>API: Guards BR-06, CONFIRMED, count 0, at least 24 h, same listing and mode, within 90 days
    API-->>T: quoteId, delta value
    T->>API: POST /bookings/id/reschedule with quoteId
    alt delta is zero or negative
        API->>DB: Hold new slot, release old, move booking, count + 1, ticket version + 1
        API->>DB: Refund excess if paid online exceeds new value
        API-->>T: New ticket, NTF-04
    else delta is positive
        API->>DB: Hold new slot 10 min, T-07 RESCHEDULE_PENDING
        API->>RZ: Order for delta, purpose RESCHEDULE_DIFF
        API-->>T: Pay difference
        alt Paid
            RZ->>API: Webhook captured
            API->>DB: T-08 move to new slot, release old, ticket version + 1
        else Hold lapses, JOB-01
            API->>DB: T-08 stay on old slot, release new hold
        end
    end
```

The old ticket version becomes `SUPERSEDED`: rejected online and absent from new manifests. A second reschedule is a cancellation plus a new booking.

### 5.9 QR check-in, online and offline (new)

```mermaid
sequenceDiagram
    autonumber
    participant D as Vendor device PWA
    participant IDB as IndexedDB on device
    participant API as OXP API
    participant DB as PostgreSQL
    participant H as Hub ops board

    Note over D,API: From slot start - 60 min, while online
    D->>API: GET /public-keys/qr, current and next key
    D->>API: GET /vendor/slots/id/manifest every 5 min
    API->>DB: First device to fetch becomes check-in lead
    API-->>D: Refs, ticket versions, token hashes, guests, balance due, lead device id
    D->>IDB: Store manifest and keys

    alt Online scan
        D->>D: Verify Ed25519 signature locally
        D->>API: POST /checkins with token, deviceId, scannedAt
        API->>DB: Lock booking, check version, ACTIVE, slot, window
        API->>DB: Insert checkin ACCEPTED, T-14 BOARDED, ticket USED
        API-->>D: Green, guests, balance due
        D->>API: POST /checkins/id/balance with guests boarded, balance status
    else Offline scan, lead device only
        D->>D: Verify signature with cached key
        D->>IDB: Token hash in manifest, version matches, not in local scan log
        D->>IDB: Provisional check-in, client_scan_id, device time, guests, balance status
        D-->>D: Amber, provisional, sync pending
        Note over D,API: Connection returns, background sync
        D->>API: POST /checkins/sync with all provisional records and clock offset
        API->>DB: Per record, idempotent by client_scan_id
        API->>DB: First accepted per booking wins, later ones stored as DUPLICATE
        API->>H: Exception for duplicates
    end
    Note over API,DB: JOB-07 at slot end + 6 h flags CHECKIN_UNSYNCED, payout line ON_HOLD
```

Rules:
- QR payload has no personal data: booking id, slot id, ticket version, guest count, key id, slot end; signed with Ed25519 (FRS §15.5). Keys rotate monthly; the next key is published 7 days before use.
- Scan window: slot start − 60 min to slot end. No-show can be marked from start + grace (default 15 min) to end + 2 h.
- A non-lead device offline cannot scan, which stops two offline phones from boarding the same ticket. The owner can move the lead role while online.
- Database: `UNIQUE (client_scan_id)` and a partial `UNIQUE (booking_id) WHERE result = 'ACCEPTED'`. Merge rule: first accepted wins; an online accepted scan beats a later-synced offline scan even if the offline one has an earlier device time; both raise a Hub ops exception.
- A booking with `balance_due > 0` cannot reach `COMPLETED` without a balance status (`COLLECTED_UPI`, `COLLECTED_CASH`, `PAID_ONLINE`, `WAIVED` with reason). Receipt NTF-09 is sent to the guest.
- Revoking a device invalidates its tokens and flags its pending offline scans.

### 5.10 Reconciliation and vendor payout (new)

```mermaid
sequenceDiagram
    autonumber
    participant J as Scheduler
    participant W as Worker
    participant RZ as Razorpay
    participant DB as PostgreSQL
    actor FM as Finance maker
    actor FC as Finance checker
    participant P as Payout provider
    actor V as Vendor

    J->>W: JOB-12 daily 09:00 IST
    W->>RZ: Fetch previous day settlements and fees
    W->>DB: Match settlement items to payments and refunds
    W->>DB: Mismatch opens recon item, holds payout lines of that booking
    FM->>DB: Review and close the day
    J->>W: JOB-13 Wednesday 08:00 IST
    W->>DB: Draft payout run, eligible lines per BR-13, holds per BR-14
    FM->>DB: Review exceptions, submit run
    FC->>DB: Approve run, checker must differ from maker
    W->>P: Transfer per vendor, reference = payout line id
    P-->>W: Accepted or rejected
    P->>W: Transfer status
    W->>DB: Line PAID or FAILED, bookings T-20 or T-22 SETTLED
    W->>V: NTF-15 statement and amount
```

Payout rules [A-7]:
- Eligible: `payout_eligible_at ≤ run time` (completion + 48 h), completed by previous Sunday 23:59 IST, not `ON_HOLD`; plus cancellation vendor shares whose refunds are processed.
- `net = Σ OXP-collected owed to vendor − commission − GST on commission − TCS − TDS − penalties ± adjustments`. Negative net carries forward; after 30 days Finance invoices the vendor.
- Hold reasons (BR-14): booking disputed, check-in unsynced, vendor bank changed < 48 h ago, reconciliation mismatch, vendor suspended.
- Failed transfer: line `FAILED`, retried in the next run; the provider rejects a duplicate reference, and the worker checks status before any retry.

### 5.11 Affiliate attribution and statement (new)

```mermaid
sequenceDiagram
    autonumber
    actor G as Guest phone
    participant API as OXP API
    participant DB as PostgreSQL
    participant J as Scheduler
    actor A as Affiliate

    G->>API: Scan standee, GET /r/code
    API->>DB: referral_scan with salted hashes only
    API-->>G: Set oxp_ref cookie and local storage for 7 days, redirect to Explore
    G->>API: POST /holds, ref code sent from storage
    API->>DB: Latest scan within 7 days copied to booking affiliate_location_id
    G->>API: Checkout with verified phone
    API->>API: Self-referral check, guest phone in affiliate staff list or affiliate is the vendor
    API->>DB: Referral PENDING, or attribution removed
    Note over API,DB: Booking BOARDED then COMPLETED
    API->>DB: Referral EARNED, fee = 5 percent of value before vendor GST
    J->>DB: JOB-14 on the 1st, statement per affiliate, TDS
    A->>API: GST-registered affiliates upload invoice by the 5th
    J->>DB: Payout by the 10th if at least 500 rupees, referrals PAID
    Note over DB: Dispute upheld later, referral CLAWED_BACK, deducted next statement
```

### 5.12 Notification delivery and fallback (new)

```mermaid
flowchart TD
    E[Outbox event, for example NTF-01] --> P[Plan for event: always channels and primary]
    P --> AL[Send every channel marked always, for example email with ticket PDF]
    P --> T{Primary template APPROVED for locale}
    T -->|No| NX[Use next channel]
    T -->|Yes| S[Send primary, notification row QUEUED]
    NX --> S
    S --> R{Provider response}
    R -->|5xx or timeout| RT[Retry 30 s, 2 min, 10 min, then FAILED]
    R -->|Not a WhatsApp user| SMS[Send SMS fallback now]
    R -->|Accepted| C{DELIVERED or READ within 120 s}
    C -->|Yes| DONE[Done]
    C -->|No| FB[Send next fallback with fallback_of]
    RT --> FB
    FB --> CON[Failures listed in staff console with resend]
```

- Quiet hours 22:00–07:00 IST for non-urgent messages; cancellations and payment messages always go (BR-20).
- WhatsApp templates are utility category, in `en` and `ml`; a `PAUSED` or `REJECTED` template status webhook switches that event to its fallback automatically and alerts the tech lead.
- SMS templates carry their DLT template ID; no SMS is sent without one.
- Status only moves forward (`SENT < DELIVERED < READ`; `FAILED` terminal), keyed by `provider_message_id`.

### 5.13 Privacy request (new)

```mermaid
sequenceDiagram
    autonumber
    actor T as Traveller
    participant API as OXP API
    participant DB as PostgreSQL
    actor S as STAFF_SUPER

    T->>API: POST /me/privacy-requests type ACCESS, CORRECTION or ERASURE
    API->>DB: privacy_request with due date, acknowledgement email
    S->>API: Open request, re-verify identity by OTP to registered phone
    alt Access
        S->>API: Export JSON and PDF, logged in audit
    else Correction
        S->>API: Update fields, audit before and after
    else Erasure
        S->>API: Anonymise traveller, replace name, phone, email with tokens
        API->>DB: Keep invoices, payments, ledger under legal retention with pseudonymous id
    end
    API-->>T: Request closed with explanation of anything retained
```

Marketing consent withdrawal is instant and needs no staff step.

---

## 6. Database Design

### 6.1 Database standards

- PostgreSQL 16+, extensions `btree_gist`, `postgis`, `pgcrypto`.
- Primary keys: UUID v7 (time-ordered, index friendly). Public booking reference `OXP-{HUB}-{6 base32}`.
- `created_at`, `updated_at` on every table; `created_by` where a person acts.
- Timestamps `timestamptz` in UTC; slot times defined and displayed in `Asia/Kolkata`.
- **Money: `bigint` paise, never `NUMERIC` rupees or floats.** Rates: `integer` basis points. Rounding half-up per computed line (F-09).
- Status columns: `text` with `CHECK (status IN (...))` (simpler Flyway changes than PostgreSQL enums).
- Foreign keys everywhere; constraints are tested in Testcontainers.
- Finance and audit tables are append-only: the application DB role has no `UPDATE`/`DELETE` grant on `ledger_entry`, `booking_event`, `audit_log`, `webhook_event` payloads.
- Soft delete only for catalogue items (`archived_at`); never for finance records.
- Files: object keys and metadata only.
- Flyway for every change; migrations reviewed with the OpenAPI diff.

### 6.2 Entity relationship overview

```mermaid
erDiagram
    HUB ||--o{ VENDOR : "operates in"
    HUB ||--o{ LISTING : contains
    CATEGORY ||--o{ LISTING : classifies
    VENDOR ||--o{ VENDOR_DOCUMENT : uploads
    VENDOR ||--o{ ASSET : owns
    VENDOR ||--o{ LISTING : offers
    VENDOR ||--o{ APP_USER : "has staff"
    LISTING ||--o{ LISTING_ASSET : uses
    ASSET ||--o{ LISTING_ASSET : "used by"
    LISTING ||--o{ SLOT_RULE : schedules
    ASSET ||--o{ SLOT : runs
    LISTING ||--o{ SLOT : "sold as"
    SLOT ||--o{ BOOKING : holds
    TRAVELLER ||--o{ BOOKING : makes
    POLICY_VERSION ||--o{ BOOKING : "frozen on"
    BOOKING ||--o{ BOOKING_EVENT : logs
    BOOKING ||--o{ PAYMENT : "paid by"
    PAYMENT ||--o{ REFUND : "refunded by"
    BOOKING ||--o{ TICKET : issues
    TICKET ||--o{ CHECKIN : "scanned as"
    BOOKING ||--o{ LEDGER_ENTRY : "accounts in"
    PAYOUT_RUN ||--o{ PAYOUT_LINE : contains
    PAYOUT_LINE ||--o{ LEDGER_ENTRY : settles
    AFFILIATE ||--o{ AFFILIATE_LOCATION : has
    AFFILIATE_LOCATION ||--o{ REFERRAL_SCAN : records
    AFFILIATE_LOCATION ||--o{ BOOKING : "attributed to"
    BOOKING ||--o| REFERRAL : earns
    AFFILIATE_STATEMENT ||--o{ REFERRAL : lists
    BOOKING ||--o{ SUPPORT_TICKET : raises
    SUPPORT_TICKET ||--o| DISPUTE : escalates
    BOOKING ||--o{ NOTIFICATION : triggers
    TEMPLATE ||--o{ NOTIFICATION : renders
    TRAVELLER ||--o{ CONSENT : gives
    TRAVELLER ||--o{ PRIVACY_REQUEST : files
    CATEGORY ||--o{ COMMISSION_RULE : "applies to"
    WEATHER_STOP ||--o{ BOOKING : cancels
    BOOKING ||--o{ TAX_DOCUMENT : "invoiced in"
```

Changes from v0.1: `inventory_holds` removed (the booking is the hold); `booking_guests` replaced by lead-guest fields and counts; `commission_entries` and `vendor_ledger_entries` replaced by `ledger_entry`; `affiliate_codes` and `affiliate_attributions` replaced by `affiliate_location` and `referral`; `stay` tables removed; new `listing_asset`, `slot_rule`, `booking_event`, `checkin`, `device`, `payout_run`, `payout_line`, `policy_version`, `template`, `support_ticket`, `dispute`, `weather_stop`, `incident`, `privacy_request`, `tax_document`, `settlement_item`, `idempotency_key`, `webhook_event`, `outbox`.

### 6.3 Tables

Column lists show business columns; every table also has `id`, `created_at`, `updated_at`.

#### Identity and access

| Table | Key columns | Constraints | Change |
| --- | --- | --- | --- |
| `app_user` | type (`STAFF`, `VENDOR_OWNER`, `VENDOR_STAFF`, `AFFILIATE`), phone, email, name, vendor_id, affiliate_id, hub_ids uuid[], password_hash (staff, Argon2id), totp_secret_enc, disabled_at | unique(phone, type); staff require email + TOTP | Replaces `users` for non-travellers |
| `traveller` | phone, email, name, locale, anonymised_at | unique(phone) where anonymised_at is null | Separate so erasure is clean |
| `role`, `permission`, `role_permission`, `user_role` | codes from section 2.2 and 10.1 | unique pairs | Permissions added |
| `refresh_token` | subject_type, subject_id, device_id, token_hash, family_id, expires_at, revoked_at | unique(token_hash); reuse of a rotated token revokes the family | Rotation |
| `device` | owner_user_id, vendor_id, label, public_id, revoked_at, last_seen_at | — | **New** |
| `otp_challenge` | phone_hash, code_hash, purpose, attempts, expires_at | purged after 30 days | **New** |

#### Vendor and catalogue

| Table | Key columns | Constraints | Change |
| --- | --- | --- | --- |
| `vendor` | legal_name, trade_name, address, pan, gstin, gst_registered, tds_exempt_flag, bank_account_ref (token at payout provider), bank_verified_at, bank_changed_at, grievance_contact, status (`DRAFT`,`SUBMITTED`,`VERIFIED`,`RETURNED`,`SUSPENDED`,`CLOSED`), hub_id, agreement_version, agreement_signed_at, agreement_hash, language | unique(pan); PAN and GSTIN regex + checksum (VR-20, VR-21) | Tax, agreement; no raw bank numbers |
| `vendor_document` | vendor_id, asset_id null, doc_type, file_key, number, issued_on, expires_on, status (`PENDING`,`APPROVED`,`REJECTED`,`EXPIRED`), reviewed_by, reject_reason | index(expires_on) where status = 'APPROVED' | Asset-level docs |
| `hub` | code (`ALP`), name, polygon geography, timezone, active | unique(code) | Polygon |
| `category` | code, name, parent_id, gst_9_5 bool, instant_bookable bool, required_doc_types text[] | unique(code) | Tax and doc flags |
| `asset` | vendor_id, type, name, registration_no, capacity_units (1–60), safety_checklist jsonb, boarding_point geography, status | unique(vendor_id, registration_no) | No `activity_id` (F-02) |
| `listing` | vendor_id, hub_id, category_id, slug, title, description, inclusions text[], exclusions text[], safety_info, duration_min, modes_allowed, private_price, shared_price, min_guests_shared, cutoff_hours, grace_min, advance_allowed, status (`DRAFT`,`IN_REVIEW`,`PUBLISHED`,`PAUSED`,`BLOCKED`,`ARCHIVED`), reviewed_by, published_at | unique(slug); index(hub_id, category_id, status) | Prices on listing |
| `listing_asset` | listing_id, asset_id | pk(listing_id, asset_id) | **New** |
| `listing_photo` | listing_id, file_key, alt_text, sort | 3–15 per listing (VR-28, app check) | Renamed |
| `price_change_request` | listing_id, new_private_price, new_shared_price, effective_from, status, decided_by | — | **New** (UC-V11) |
| `slot_rule` | listing_id, asset_id, weekdays int[], start_times time[], valid_from, valid_to | — | **New** |
| `slot` | listing_id, asset_id, starts_at, ends_at, capacity_units, units_held, units_confirmed, sale_mode (`OPEN`,`SHARED`,`PRIVATE`), private_price, shared_price, status (`OPEN`,`CLOSED`,`BLOCKED`,`DEPARTED`,`ENDED`), vendor_confirmed_at, checkin_lead_device_id, blocked_reason | see 7.1: CHECK on counters, exclusion on asset time, unique(asset_id, starts_at) | Counters (F-01) |

#### Booking

| Table | Key columns | Constraints | Change |
| --- | --- | --- | --- |
| `booking` | ref, traveller_id null until OTP, device_id, slot_id, listing_id, vendor_id, hub_id, mode, adults, minors, units, state, value, amount_due_now, paid_online, balance_due, balance_status, plan, commission_bps, gst_bps, policy_version_id, hold_expires_at, decision_deadline, dispute_deadline, confirmed_at, boarded_at, guests_boarded, completed_at, payout_eligible_at, settled_at, reschedule_count, cancel_reason, cancelled_by, affiliate_location_id, channel (`WEB`,`ASSISTED`,`AFFILIATE_ASSISTED`), lead_name, lead_email, lead_is_adult, version, flags text[] | unique(ref); CHECK(units > 0, value ≥ 0, paid_online ≥ 0); index(state, hold_expires_at); index(slot_id, state); index(traveller_id, created_at desc); index(vendor_id, completed_at) | Single row from hold to settlement |
| `booking_event` | booking_id, from_state, to_state, transition_id, actor_type, actor_id, reason, request_id, payload jsonb | append-only; index(booking_id, created_at) | **New** |
| `policy_version` | version, cancellation_bands jsonb, reschedule jsonb, vendor_penalty_bps, effective_from | unique(version) | Replaces `cancellation_policies` |
| `quote` | booking_id, kind (`CANCEL`,`RESCHEDULE`), payload jsonb, expires_at, used_at | single use | **New** |

`booking_guests` is dropped: the BRD needs the lead guest only, minors as a count (VR-05) and an 18+ confirmation. If a regulator later requires a passenger list for boats, add it as a per-listing option with its own retention.

#### Payments, refunds and reconciliation

| Table | Key columns | Constraints | Change |
| --- | --- | --- | --- |
| `payment` | booking_id, purpose (`INITIAL`,`RESCHEDULE_DIFF`,`BALANCE`), rzp_order_id, rzp_payment_id, amount, status (`CREATED`,`AUTHORIZED`,`CAPTURED`,`FAILED`,`PARTIALLY_REFUNDED`,`REFUNDED`), method, fee, tax, captured_at, failure_reason | unique(rzp_order_id); unique(rzp_payment_id) | Purpose, fee, tax |
| `refund` | payment_id, booking_id, amount, reason, rzp_refund_id, status (`CREATED`,`PROCESSED`,`FAILED`,`NEEDS_MANUAL`,`PAID_MANUALLY`), attempts, manual_reference, approved_by | unique(rzp_refund_id); CHECK(Σ refunds ≤ payment amount) via trigger | Manual path |
| `webhook_event` | provider, event_id, type, signature_ok, received_at, processed_at, attempts, error, payload | pk(provider, event_id) | Async processing |
| `idempotency_key` | scope, key, request_hash, response_status, response_body, expires_at | pk(scope, key) | **New** |
| `settlement_item` | rzp_settlement_id, entity_type, entity_id, amount, fee, tax, settled_on, match_status, recon_day | unique(rzp_settlement_id, entity_id) | **New** |
| `recon_day` | date, status (`OPEN`,`CLOSED`), closed_by, mismatches | unique(date) | **New** |

#### Ledger, payouts and tax

| Table | Key columns | Constraints | Change |
| --- | --- | --- | --- |
| `commission_rule` | category_id, vendor_id null, valid_from, valid_to null, rate_bps (0–4000), specificity (generated), created_by | exclusion constraint: no overlapping range for same (category_id, vendor_id) | Overlap enforced in DB |
| `ledger_entry` | booking_id null, party (`VENDOR`,`AFFILIATE`,`OXP`,`GOVT`), party_id, type (`ADVANCE_COLLECTED`,`BALANCE_ONLINE`,`COMMISSION`,`GST_ON_COMMISSION`,`TCS`,`TDS`,`PENALTY`,`REFUND`,`ADJUSTMENT`,`AFFILIATE_FEE`,`GATEWAY_FEE`,`CASH_COLLECTED_MEMO`), amount (signed paise), payout_line_id null, reversal_of null, memo bool | append-only; unique(reversal_of) | Replaces two tables (F-11) |
| `payout_run` | kind (`VENDOR`,`AFFILIATE`), period_start, period_end, status (`DRAFT`,`SUBMITTED`,`APPROVED`,`PROCESSING`,`DONE`), maker_id, checker_id | CHECK(checker_id <> maker_id) | Maker-checker |
| `payout_line` | payout_run_id, party_id, amount, status (`PENDING`,`ELIGIBLE`,`IN_RUN`,`PAID`,`FAILED`,`ON_HOLD`), transfer_ref, failure_reason, hold_reasons text[] | unique(payout_run_id, party_id) | Hold reasons |
| `tax_document` | kind (`COMMISSION_INVOICE`,`CREDIT_NOTE`,`BOOKING_RECEIPT`,`TDS_CERTIFICATE`,`AFFILIATE_INVOICE`), party, party_id, number, period, amount, tax, file_key, checksum | unique(kind, number) with gapless series per financial year | **New** |

#### Affiliate

| Table | Key columns | Constraints | Change |
| --- | --- | --- | --- |
| `affiliate` | legal_name, pan, gstin, bank_account_ref, status, agreement_signed_at, staff_phones text[] | unique(pan) | Tax, staff list |
| `affiliate_location` | affiliate_id, name, address, code (8 base32), status | unique(code) | Replaces `affiliate_codes` |
| `referral_scan` | affiliate_location_id, device_hash, ip_hash, ua_hash, scanned_at | salted hashes only; purged after 90 days | Privacy-safe |
| `referral` | booking_id, affiliate_location_id, fee_base, fee_bps, fee_amount, status (`PENDING`,`EARNED`,`IN_STATEMENT`,`PAID`,`VOID`,`CLAWED_BACK`), statement_id | unique(booking_id) | No circular FK (F-20) |
| `affiliate_statement` | affiliate_id, month, total, tds, invoice_file_key, status, paid_at | unique(affiliate_id, month) | **New** |

#### Ticketing and check-in

| Table | Key columns | Constraints | Change |
| --- | --- | --- | --- |
| `ticket` | booking_id, version, token_hash, key_id, status (`ACTIVE`,`USED`,`VOID`,`SUPERSEDED`), issued_at, pdf_key | unique(booking_id, version); unique(token_hash); partial unique(booking_id) where status = 'ACTIVE' | Versions |
| `qr_key` | key_id, public_key, valid_from, valid_to, private_key_ref | unique(key_id) | **New** |
| `checkin` | ticket_id, booking_id, device_id, client_scan_id, scanned_at, clock_offset_ms, received_at, mode (`ONLINE`,`OFFLINE`), result (`ACCEPTED`,`DUPLICATE`,`REJECTED`), reject_reason, guests_boarded, balance_status | unique(client_scan_id); **unique(booking_id) where result = 'ACCEPTED'** | Replaces columns on tickets |

#### Notifications, support, operations, privacy, audit

| Table | Key columns | Constraints | Change |
| --- | --- | --- | --- |
| `template` | event_code, channel, locale, provider_template_name, status (`APPROVED`,`PENDING`,`REJECTED`,`PAUSED`), dlt_template_id | unique(event_code, channel, locale) | **New** |
| `notification` | event_code, booking_id, recipient_type, recipient_id, channel, template_id, status (`QUEUED`,`SENT`,`DELIVERED`,`READ`,`FAILED`), provider_message_id, attempt, fallback_of | unique(provider_message_id); index(status, created_at) | Fallback link |
| `vendor_alert` | vendor_id, booking_id, event, acknowledged_at, acknowledged_by | index(vendor_id, acknowledged_at) | **New** |
| `support_ticket` | booking_id, raised_by_type, raised_by_id, topic, priority, status, first_response_due, resolution_due, first_responded_at, resolved_at, assignee_id | index(status, priority, resolution_due) | **New** |
| `dispute` | support_ticket_id, booking_id, type, vendor_response_due, decision, decided_by, decided_at | unique(support_ticket_id) | **New** |
| `weather_stop` | hub_id, asset_ids uuid[], window tstzrange, reason, declared_by | CHECK(upper − lower ≤ 24 h) | **New** |
| `incident` | booking_id, asset_id, severity (`S1`–`S3`), description, photos text[], status | — | **New** |
| `review` | booking_id, rating, text, status, vendor_reply | unique(booking_id); only if `boarded_at` set, within 30 days | Boarded only |
| `enquiry` | type (`CUSTOM_TRIP`,`STAY`), phone, name, hubs, dates, notes, status, assignee_id | — | Stays here |
| `consent` | traveller_id, purpose (`BOOKING`,`MARKETING`), notice_version, given_at, withdrawn_at, source | — | Notice version |
| `privacy_request` | traveller_id, type, status, due_at, closed_at, notes | — | **New** |
| `audit_log` | actor_type, actor_id, action, entity, entity_id, before jsonb, after jsonb, ip, request_id | append-only, monthly partitions, no UPDATE/DELETE grant, kept 8 years | Partitioned |
| `outbox` | aggregate, aggregate_id, event_type, payload, available_at, published_at, attempts | index(published_at) where published_at is null | **New** |
| `job_lock` | ShedLock table | — | **New** |
| `config_value` | key, value jsonb, effective_from, changed_by | unique(key, effective_from) | Assumptions as data |

---

## 7. Database Constraints and Indexes

Constraints kept from v0.1 (unique email/phone, booking ref, provider event id, ticket token hash, review per booking, FKs, positive amounts, `ends_at > starts_at`) remain. The ones below are new or now expressed precisely.

### 7.1 Overselling and overlap prevention

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE slot
  ADD CONSTRAINT slot_counters_ok CHECK (
        units_held >= 0
    AND units_confirmed >= 0
    AND units_held + units_confirmed <= capacity_units),
  ADD CONSTRAINT slot_mode_ok CHECK (
        (sale_mode = 'OPEN'    AND units_held = 0 AND units_confirmed = 0)
     OR (sale_mode = 'SHARED')
     OR (sale_mode = 'PRIVATE' AND units_held + units_confirmed = capacity_units)),
  -- one physical asset can never be in two overlapping slots, across all listings
  ADD CONSTRAINT slot_asset_no_overlap EXCLUDE USING gist (
        asset_id WITH =,
        tstzrange(starts_at, ends_at + interval '15 minutes') WITH &&)
    WHERE (status <> 'BLOCKED');
```

Holds are a single conditional statement; zero rows means sold out. No `SELECT` first, no JPA save.

```sql
-- Shared hold of :n seats
UPDATE slot
   SET units_held = units_held + :n,
       sale_mode  = 'SHARED'
 WHERE id = :slot_id
   AND status = 'OPEN'
   AND starts_at > now() + make_interval(hours => :cutoff_hours)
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
RETURNING id;

-- Confirm (same transaction as booking state change, booking row already locked)
UPDATE slot
   SET units_held = units_held - :n,
       units_confirmed = units_confirmed + :n
 WHERE id = :slot_id;

-- Release (expiry or cancellation)
UPDATE slot
   SET units_held = units_held - :n_held,
       units_confirmed = units_confirmed - :n_confirmed,
       sale_mode = CASE WHEN units_held - :n_held = 0
                         AND units_confirmed - :n_confirmed = 0
                        THEN 'OPEN' ELSE sale_mode END
 WHERE id = :slot_id;
```

Even if a code path gets the arithmetic wrong, the `CHECK` raises and the transaction rolls back. Alert on any `slot_counters_ok` violation in production: it means a bug, not a sold-out slot.

### 7.2 Other new constraints

```sql
-- Double boarding impossible
CREATE UNIQUE INDEX checkin_one_accepted ON checkin (booking_id) WHERE result = 'ACCEPTED';
CREATE UNIQUE INDEX checkin_client_scan ON checkin (client_scan_id);

-- One active ticket version per booking
CREATE UNIQUE INDEX ticket_one_active ON ticket (booking_id) WHERE status = 'ACTIVE';

-- Commission rules: no overlap at the same specificity
ALTER TABLE commission_rule ADD CONSTRAINT commission_no_overlap EXCLUDE USING gist (
    category_id WITH =,
    (coalesce(vendor_id, '00000000-0000-0000-0000-000000000000'::uuid)) WITH =,
    daterange(valid_from, coalesce(valid_to, 'infinity'::date), '[)') WITH &&);

-- Payout maker-checker
ALTER TABLE payout_run ADD CONSTRAINT payout_four_eyes CHECK (checker_id IS NULL OR checker_id <> maker_id);

-- Payments: one row per gateway payment
ALTER TABLE payment ADD CONSTRAINT payment_rzp_payment_uq UNIQUE (rzp_payment_id);

-- Hold limits are checked in the service, backed by this index
CREATE INDEX booking_active_holds ON booking (device_id) WHERE state IN ('HELD', 'PAYMENT_PENDING');
```

### 7.3 Indexes

- `listing(hub_id, category_id, status)`, `listing(vendor_id, status)`
- `slot(listing_id, starts_at)`, `slot(asset_id, starts_at)`
- `booking(state, hold_expires_at)` (JOB-01), `booking(slot_id, state)`, `booking(traveller_id, created_at desc)`, `booking(vendor_id, completed_at)`, `booking(state, payout_eligible_at)`
- `payment(booking_id)`, `payment(status, created_at)` (JOB-03)
- `refund(status)` where status in (`FAILED`, `NEEDS_MANUAL`)
- `ledger_entry(party, party_id, created_at)`, `ledger_entry(booking_id)`, `ledger_entry(payout_line_id)`
- `referral_scan(affiliate_location_id, scanned_at)`, `referral(status)`
- `notification(status, created_at)`, `outbox(available_at) where published_at is null`
- `vendor_document(expires_on) where status = 'APPROVED'`
- `support_ticket(status, priority, resolution_due)`

Validate against real query plans in staging with production-like data.

---

## 8. API Architecture

### 8.1 Conventions

| Topic | Rule |
| --- | --- |
| Base | `/api/v1`, JSON, camelCase, money as integer paise with `currency` |
| Auth | Bearer JWT (15 min); refresh by httpOnly cookie `POST /auth/refresh` with rotation |
| Idempotency | Every `POST` that creates or changes money or state requires `Idempotency-Key`; same key + same body returns the stored response for 24 h; different body → `422 ERR-IDEMPOTENCY_MISMATCH` |
| Concurrency | Booking responses carry `ETag` (= version); cancel and reschedule send `If-Match`; mismatch → `412` |
| Pagination | Cursor (`limit`, `cursor`, `nextCursor`) |
| Errors | Envelope `{ error: { code, message, details, requestId, retryable } }`, codes per FRS §14.2 |
| Webhooks | Raw body preserved for HMAC; respond `200` fast; process async |
| Docs | OpenAPI 3.1 generated from code (springdoc), published per environment; CI fails on unreviewed spec diff; frontend client generated from it |
| Versioning | Breaking changes only in `/api/v2` |

### 8.2 Endpoint groups

The full catalogue is FRS §9.2 (61 endpoint groups). v0.1's illustrative names map as below; the FRS names win.

| Group | Main endpoints | Change from v0.1 |
| --- | --- | --- |
| Catalogue | `GET /hubs`, `GET /listings`, `GET /listings/{slug}`, `GET /listings/{id}/slots?date=` | `activities` → `listings` |
| Auth | `POST /auth/otp`, `POST /auth/otp/verify`, `POST /auth/refresh`, `POST /auth/logout`; staff `POST /auth/staff/login`, `POST /auth/staff/totp` | Staff 2FA |
| Holds and checkout | `POST /holds`, `DELETE /holds/{bookingId}`, `POST /bookings/{id}/checkout`, `POST /payments/verify` | One booking from hold; verify endpoint |
| Traveller bookings | `GET /bookings/{id}`, `GET /me/bookings`, `GET /bookings/{id}/ticket`, `POST /bookings/{id}/cancel/quote`, `/cancel`, `/reschedule/quote`, `/reschedule`, `/vendor-cancellation/decision`, `/balance-payment`, `/review` | Quotes, substitute choice |
| Support and privacy | `/support/tickets`, `POST /enquiries`, `GET /me/privacy`, `POST /me/consents/{purpose}/withdraw`, `POST /me/privacy-requests` | **New** |
| Webhooks | `POST /webhooks/razorpay`, `GET/POST /webhooks/whatsapp`, `POST /webhooks/sms` | Status webhooks |
| Affiliate scan | `GET /r/{code}` | **New** |
| Vendor | `/vendor/applications`, `/vendor/profile`, `/vendor/documents`, CRUD `/vendor/assets`, `/vendor/listings`, `/vendor/slot-rules`, `GET /vendor/calendar`, `POST /vendor/days/{date}/confirm`, `/vendor/slots/{id}/block`, `GET /vendor/events` (SSE), `GET /vendor/slots/{id}/manifest`, `POST /vendor/cancellations`, `POST /vendor/price-changes`, `/vendor/ledger`, `/vendor/statements`, `/vendor/tax-documents`, `/vendor/staff`, `/vendor/devices/{id}` | Expanded |
| Check-in | `POST /checkins`, `POST /checkins/sync`, `POST /checkins/{id}/balance`, `POST /vendor/bookings/{id}/no-show`, `GET /public-keys/qr` | Offline sync |
| Staff | `/admin/verification`, `/admin/hubs`, `/admin/categories`, `/admin/listings/{id}/decision`, `/admin/commission-rules`, `/admin/policies`, `/admin/hubs/{id}/live`, `/admin/weather-stops`, `/admin/bookings`, `/admin/refunds/{id}/approve`, `/admin/reconciliation`, `/admin/payout-runs`, `/admin/reports/{type}`, `/admin/notifications`, `/admin/assisted-bookings`, `/admin/privacy-requests`, `/admin/incidents`, `/admin/users`, `/admin/access-review`, `/admin/dashboard` | Sub-role scoped |
| Affiliate | `/partner/applications`, `/partner/dashboard`, `/partner/referrals`, `/partner/statements`, `/partner/statements/{id}/invoice`, `/partner/assisted-bookings`, `/partner/disputes` | Statements |

### 8.3 API security

- Public: catalogue, `GET /r/{code}`, `GET /public-keys/qr`, `POST /enquiries`, OTP endpoints, `POST /holds` (device token required, auth optional).
- OTP: 6 digits, hashed, 5 min TTL, 5 attempts then 15 min lock, 3 sends per 15 min per phone, 20 per hour per IP; WebOTP autofill on Android.
- Staff: email + Argon2id password + TOTP; re-auth for Finance approvals and exports; 12 h refresh.
- Vendors and affiliates: phone OTP, registered device, owner can revoke devices.
- Rate limits per IP, user and route (Redis token bucket), stricter on OTP, holds and check-ins.
- Webhook endpoints accept only valid signatures (`X-Razorpay-Signature`, `X-Hub-Signature-256`, SMS shared token).
- Hosted card entry only (PCI SAQ-A); CSP allows the Razorpay checkout frame only.
- Signed URLs (10 min) for documents and PDFs; malware scan on upload.

---

## 9. Non-Functional Requirements

| Area | Requirement | How it is met | Verification |
| --- | --- | --- | --- |
| Concurrency | Zero bookings above capacity | 7.1 counters + CHECK + exclusion | k6/JUnit: 50 parallel holds on last unit |
| Idempotency | No duplicate effect from retries | Idempotency keys, webhook inbox, outbox, unique refs | Replay every webhook sample twice in CI |
| API performance | p95 < 500 ms | Indexed slot queries, no N+1, read-only replicas later if needed | k6 at 10× expected peak |
| Mobile performance | LCP < 2.5 s on 4G | SSR + CloudFront 60 s for public pages, WebP/AVIF images | Lighthouse CI mobile |
| Booking speed | First-time 90 s, returning 45 s, Book → paid [A-12] | OTP autofill, prefilled returning traveller, UPI intent | Analytics funnel |
| Availability | 99.5 % monthly | 2+ API tasks, Multi-AZ RDS, health checks | Uptime monitor |
| Backup | RPO ≤ 24 h (≈ 5 min achievable with PITR), RTO ≤ 4 h | RDS PITR, daily snapshots copied to ap-south-2, weekly restore test (JOB-18) | Restore drill log |
| Offline | Ticket offline; vendor scan offline | Service worker, IndexedDB, Ed25519, background sync | Offline E2E in Playwright |
| Security | OWASP ASVS L2 | Section 8.3 and 10 | Pen test before launch |
| SEO | Rich results for listings | SSR, sitemap, JSON-LD `TouristAttraction`, `Offer`, `FAQPage` | Rich results test |
| Accessibility | WCAG 2.1 AA, 44 px targets, one-handed scanner | Design system | axe CI + manual |
| Language | English; Malayalam vendor portal and privacy notice | i18n catalogue | Native review |
| Data residency | All data and backups in India | 4.6 | Config audit |

### 9.1 Observability

- Structured JSON logs with `requestId`, `bookingId`; OpenTelemetry traces API → worker → provider.
- No personal, auth or card data in logs; phone numbers masked.
- Alerts:

| Alert | Threshold |
| --- | --- |
| Webhook processing failures | > 0 in 5 min |
| `PAYMENT_PENDING` older than 10 min | > 0 |
| `slot_counters_ok` violation | any (it is a bug) |
| Outbox backlog | > 500 rows or oldest > 2 min |
| Notification failure rate | > 5 % in 15 min per channel |
| WhatsApp template not `APPROVED` | any |
| Reconciliation mismatch unresolved | at 12:00 IST |
| Refund `NEEDS_MANUAL` | any |
| API p95 | > 800 ms for 10 min |

### 9.2 Scheduled jobs

FRS §13 JOB-01 to JOB-19 apply unchanged (hold expiry every 30 s, Razorpay poll every 2 min, completion every 15 min, reminders, vendor-cancellation deadline, check-in hygiene, daily manifest, slot generation, document expiry, settlement fetch, payout draft, affiliate statements, monthly invoices and tax data, retention, refund retry, backup check, QR key rotation). Implementation: Spring `@Scheduled` in the worker role with ShedLock so only one instance runs each job; job keys `{job}:{entity}:{window}` make reruns harmless.

---

## 10. Security, Privacy and Compliance

Architecture alone does not establish compliance. Qualified legal, CA and payment-provider confirmation is still needed; the items below are what the system must support either way.

### 10.1 Permission matrix

| Permission | TRAVELLER | VENDOR_OWNER | VENDOR_STAFF | AFFILIATE | HUBOPS | SUPPORT | FINANCE | VERIFY | SUPER |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `booking.read` | own | own listings | today, own assets | masked own referrals | own hubs | all | all | — | all |
| `booking.create` | yes | — | — | assisted (Should) | assisted | assisted | — | — | — |
| `booking.cancel` | own, policy | vendor cancel | — | — | policy | policy | — | — | yes |
| `checkin.create` | — | own | own | — | own hubs | — | — | — | — |
| `listing.write` | — | own | — | — | block slots in hub | — | — | — | yes |
| `listing.approve`, `vendor.verify` | — | — | — | — | — | — | — | yes | yes |
| `refund.create` | — | — | — | — | ≤ policy | ≤ policy | any | — | any |
| `commission.write`, `policy.write` | — | — | — | — | — | — | read | — | yes |
| `payout.prepare` / `approve` | — | — | — | — | — | — | maker / checker | — | read |
| `report.tax` | — | own docs | — | own statements | — | — | yes | — | read |
| `pii.export` | own | — | — | — | — | — | invoices | — | yes, logged |
| `user.manage` | — | own staff | — | — | — | — | — | — | yes |

Data masking: vendors see the lead's first name in manifests and the phone only from start − 24 h to end + 24 h via "Call guest"; affiliates never see names or phones and see masked refs (`OXP-ALP-7K****`).

### 10.2 GST, TCS and TDS (supports A-8; CA to confirm)

| Item | System behaviour |
| --- | --- |
| GST on OXP commission | 18 % line on every commission; monthly commission invoice per vendor; credit note on reversal |
| TCS by OXP as e-commerce operator | For GST-registered vendors, 0.5 % of taxable value; base `FULL_VALUE` or `OXP_COLLECTED_ONLY` by config (`tax.tcs_base`); GSTR-8 data export |
| Section 9(5) services | `category.gst_9_5 = true` makes the category non-instantly-bookable until the CA rules how OXP will discharge that GST |
| Income-tax TDS on e-commerce payments | 0.1 % of gross including amounts collected at the venue; 5 % if PAN missing or inoperative; exemption flag for small individual/HUF vendors with PAN |
| TDS on affiliate fees | Deducted on the monthly statement per threshold and rate set by the CA |
| Section references | The Income-tax Act, 2025 replaced the 1961 Act from 1 April 2026, so section numbers such as 194-O and 194H in the BRD and FRS need re-mapping by the CA. Rates and bases are configuration, so no code change is expected. |
| Invoices | Gapless number series per financial year; PDF with checksum stored; booking receipt for every payment and balance collection |

### 10.3 DPDP controls

The DPDP Rules, 2025 were notified on 14 November 2025 with most fiduciary obligations taking effect after an 18-month transition, so they apply around OXP's first operating year. Build them in now.

| Control | Implementation |
| --- | --- |
| Notice | Versioned privacy notice in English and Malayalam; version stored with each consent |
| Consent | Separate `BOOKING` and `MARKETING`; marketing never pre-ticked; checked at send time; withdrawal instant |
| Minimisation | Lead guest only, minors as counts, no guest list; referral scans as salted hashes; no raw IP in scans |
| Masking | Section 10.1 |
| Rights | Access, correction, erasure via privacy centre (5.13); grievance contact published |
| Retention [A-10] | Bookings, payments, invoices, ledger 8 years; support tickets 3 years; referral scans 90 days; OTP data 30 days; inactive travellers anonymised after 3 years with 48 h notice (JOB-16) |
| Breach | Runbook: contain, assess, inform affected users and the Data Protection Board without delay, detailed report to the Board within 72 h |
| Processors | DPAs with Razorpay, Meta, SMS, email, AWS, Google Maps, error tracking; register of processing regions |
| Location | All primary data and backups in India (4.6) |
| Security | Encryption at rest (KMS) and in transit; access reviews quarterly; audit of every PII export |

### 10.4 Other controls (kept and extended from v0.1)

- Vendor/operator licences and vessel registration/survey tracked as documents with expiry (VR-30, JOB-11).
- Insurance and liability: vendor agreement version e-signed and stored with hash.
- Safety: asset safety checklist, weather stop flow, incident flow with S1 auto-suspend of the asset.
- Minors: lead must confirm 18+; minors as counts only.
- SMS: DLT principal entity, header and templates registered before launch (lead time several weeks).
- WhatsApp: utility templates in `en` and `ml` submitted early; approval gates launch.

---

## 11. Risks and Mitigations

| Risk | Mitigation | Change |
| --- | --- | --- |
| Vendor fails to update availability | Daily "confirm the day" with 07:00 manifest, 08:00 reminder, 09:00 unconfirmed on hub board; one-tap block | Concrete |
| Vendor or guest bypasses platform | Balance at venue recorded per booking; TDS on gross including cash; repeat-guest monitoring; payout terms | Same |
| Monsoon / weather | Weather stop with preview, substitute or 100 % refund, no vendor penalty | Flow added |
| Safety incident | Verification, document expiry auto-block, incident S1 auto-suspend | Same |
| WhatsApp delivery failure | Template status sync, 120 s fallback to SMS, email always, ticket on screen and offline | Concrete |
| Duplicate or missed webhook | Event inbox, async processing, Razorpay poll every 2 min | Poll added |
| Late UPI payment after hold expiry | Hold extended at checkout; re-acquire or full refund | New |
| Overselling | Counter UPDATE + CHECK + exclusion constraint; concurrency tests in CI | Stronger |
| Hold flooding by bots | Hold limits per device, phone, IP; device token | New |
| Double boarding offline | Single lead device offline; partial unique index; merge rule | New |
| Settlement mismatch | Daily import, mismatches block payout lines, maker-checker | Concrete |
| Advance below commission | BR-03 floor; negative net carry-forward and invoicing | New |
| Unsupported framework | Spring Boot 4.1.x; upgrade budget each year | New |
| DLT/WhatsApp approval delays | Start registrations in Phase 0 | New |

---

## 12. Implementation Sequence

### Phase 0: Close decisions and long-lead items
- Sign off A-1 to A-14 or change their config values; resolve C-1 to C-4.
- Razorpay account: international cards, Route eligibility, payouts product.
- Start DLT registration and WhatsApp template submission; choose SMS and email providers.
- CA review of tax lines (10.2) and the Income-tax Act 2025 section mapping; lawyer review of VR-30 and retention.
- Approve this data model, the FRS API catalogue and the design pack.

### Phase 1: Platform foundation
- Next.js PWA shell with four route groups, service worker, i18n.
- Spring Boot artifact with API and worker roles; module boundaries tested.
- PostgreSQL (with `btree_gist`, PostGIS), Redis, Flyway, outbox, idempotency keys, webhook inbox, ShedLock.
- Identity: traveller OTP, vendor OTP and devices, staff password + TOTP, roles and permissions, audit.
- AWS Mumbai environments, CI/CD, OpenTelemetry, alerts.

### Phase 2: Supply
- Vendor onboarding with penny drop, documents, e-sign; verification queue.
- Hubs, categories, assets, listings, listing approval, slot rules, slot generation (JOB-10), calendar, confirm the day.
- Public explore and listing pages with SSR and JSON-LD.

### Phase 3: Booking and payment
- Holds with counters, hold limits, checkout, Razorpay orders, verify, webhooks, JOB-01, JOB-03.
- State machine T-01 to T-06, ticket v1 with Ed25519, notifications with fallback.
- Concurrency and idempotency test suites green before moving on.

### Phase 4: Changes and operations
- Cancellation quotes and refunds, reschedule, vendor cancellation, weather stop, substitutes.
- Manifest, online and offline check-in, balance status, no-show, completion job.
- Live hub board, incidents, support tickets and disputes with SLA timers.

### Phase 5: Money
- Ledger lines on every transition, commission resolution, tax lines.
- Daily reconciliation, payout runs with maker-checker, vendor statements, invoices and credit notes, tax exports.

### Phase 6: Affiliates and privacy
- Affiliate onboarding, standee codes, attribution, referrals, dashboard, statements and payouts.
- Privacy centre, privacy request handling, retention job.
- Should items as time allows: balance online, reviews, enquiries, assisted booking, staff logins.

### Phase 7: Alappuzha pilot
- Small group of verified vendors; real payments with low-value bookings.
- Run concurrency, refund, offline check-in and payout reconciliation drills.
- Restore drill; pen test findings closed.

---

## 13. Testing Strategy and Acceptance Criteria

### 13.1 Critical test scenarios

v0.1 scenarios 1–18 are kept. Added:

19. 50 concurrent private holds on one slot → exactly one `HELD`; 50 single-seat holds on 10 seats → exactly 10.
20. Two listings sharing one asset cannot create overlapping slots (exclusion constraint).
21. A direct SQL update that would push `units_held + units_confirmed` over capacity fails.
22. Payment captured after hold expiry with capacity free → `CONFIRMED`; sold out → full refund and NTF-12.
23. Second captured payment on a confirmed booking → refunded in full, Finance alerted.
24. Captured amount ≠ order amount → not confirmed, refunded.
25. Webhook lost → JOB-03 confirms within 5 minutes.
26. Cancellation quote crosses the 48 h or 24 h line before confirm → `ERR-BKG-QUOTE_STALE`.
27. Retained split amounts match the BRD worked example to the paisa.
28. Refund fails twice → `NEEDS_MANUAL`, traveller asked for UPI ID, manual payment recorded.
29. Rescheduled booking: old QR rejected online and absent from the new manifest.
30. Offline: lead device scans, non-lead device cannot; two syncs of the same `client_scan_id` give one check-in; an online scan and a later offline scan of the same ticket give one `ACCEPTED`, one `DUPLICATE` and a hub exception.
31. Unsynced offline scan at slot end + 6 h → `CHECKIN_UNSYNCED`, payout line on hold.
32. Vendor-fault cancellation creates a 10 % penalty line; weather does not.
33. Traveller does not answer a vendor cancellation by the deadline → automatic full refund.
34. Payout run: checker equal to maker is rejected; reconciliation mismatch holds the line; negative net carries forward.
35. Affiliate: scan 8 days before booking → no attribution; self-referral removed; fee only after boarded and completed; clawed back on upheld dispute.
36. WhatsApp template `PAUSED` → event goes straight to SMS; not delivered in 120 s → SMS fallback.
37. Hub ops user cannot see bookings outside assigned hubs; vendor staff cannot see ledger.
38. Erasure request anonymises the traveller and keeps invoices with a pseudonymous ID.
39. Advance plan: amount due now never below commission + GST + gateway floor.

### 13.2 Definition of done

v0.1 list kept, plus: transition and ledger lines covered by tests; every new POST has an idempotency test; every new table has its constraints tested against real PostgreSQL; Malayalam strings present for vendor screens; OpenAPI diff reviewed.

---

## 14. Decisions Required Before Estimates

| # | Decision | Default in this design | Owner |
| --- | --- | --- | --- |
| 1 | Backend stack (C-1) | Spring Boot 4.1 / Java 25 | Tech lead |
| 2 | Launch hubs (C-2) | Alappuzha only | Founder |
| 3 | Advance and plans (A-1, A-2) | max(30 %, cost floor); Advance or Full | Founder, CA |
| 4 | Cancellation, penalty, reschedule (A-4, A-5) | Bands in 5.6 | Founder, Lawyer |
| 5 | Payout cadence and method (A-7, A-13) | Weekly Wednesday bank payouts | Finance, CA |
| 6 | Affiliate terms (A-6) | 5 %, 7 days, boarded only | Founder, CA |
| 7 | Tax bases and 9(5) categories (A-8) | TCS on full value; 9(5) not instant | CA |
| 8 | Documents per category (A-11) | VR-30 list | Lawyer |
| 9 | Retention (A-10) | 15.7 of FRS | Lawyer |
| 10 | Stays (A-14) | Enquiry only | Founder |
| 11 | Hosting account and support ownership | AWS Mumbai, OXP-owned account | Founder, Tech lead |

---

## 15. Glossary

v0.1 terms kept. Added:

| Term | Meaning |
| --- | --- |
| Listing | What v0.1 called an activity: a sellable product on one or more assets |
| Sale mode | Whether a slot is currently being sold `SHARED`, `PRIVATE` or is still `OPEN` |
| Outbox | Table of side-effect events written in the same transaction as the business change and published after commit |
| Check-in lead device | The one vendor device allowed to scan a given slot while offline |
| Manifest | Per-slot list of valid ticket hashes and versions cached on the vendor device |
| Ticket version | Incremented on reschedule or substitute; older versions are rejected |
| Retained split | How a cancellation fee is divided between OXP, government and the vendor |
| Payout line | One party's amount in one payout run |
| Maker-checker | Two different Finance users must prepare and approve a payout |
| Paise / bps | Money in 1/100 rupee; rates in 1/100 percent |

---

## 16. Sources

- OXP Solution Architecture & Database Design v0.1, 12 Dec 2026 (this document's base).
- OXP Web Application BRD v2 (four user roles), 13 Dec 2026, decision log D-1 to D-23.
- OXP Functional and Technical Specification (FRS) 1.0 draft, 13 Dec 2026: state machine (§5), rules BR-01 to BR-20 (§6), data model (§8), API catalogue (§9), integrations (§10), concurrency (§11), notifications (§12), jobs (§13), security and privacy (§15), assumptions A-1 to A-14 (§18).
- Spring Boot support dates: Spring Boot 3.5 OSS support ended 30 June 2026; 4.0 ends 31 Dec 2026 (spring.io release notes and endoflife trackers, checked 13 Dec 2026).
- DPDP Rules, 2025, notified 14 Nov 2025 with phased commencement (PIB backgrounder).

**This is a proposed technical design, not a final implementation contract.** Provider event names, headers and tax section references must be re-checked against current provider documentation and CA advice at build time.
