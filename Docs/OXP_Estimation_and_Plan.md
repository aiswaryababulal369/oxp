# OXP Phase 1: Estimation and Delivery Plan

**Product:** OXP, Kerala experiences booking PWA (Traveller, Vendor, OXP Admin/hub staff, Affiliate)
**Version:** 0.1 draft, 13 December 2026
**Inputs:** BRD v2 (decision log D-1 to D-23), FRS 1.0 draft (47 use cases, 61 API groups, A-1 to A-14), Solution Architecture v0.2 (Spring Boot 4.1 / Java 25 modular monolith, Next.js PWA, PostgreSQL, Redis, Razorpay, WhatsApp; flaws F-01 to F-27; conflicts C-1 to C-4), UX design pack (40 screens across 4 roles)
**Status:** Planning estimate. Every figure rests on the assumptions in section 1.3 and the open decisions in section 10. Cost figures are labelled assumptions, not quotes.

---

## 0. Summary

| Item | Figure |
| --- | --- |
| Delivery effort, PERT expected (Must + Should) | **766 person-days** (Must 723, Should 43) |
| Delivery effort with 20% contingency | **919 person-days** |
| Plus management and leadership effort (PM/BA, tech lead non-coding, ongoing design) | ≈ 317 person-days |
| **Total planning effort** | **≈ 1,240 person-days (≈ 59 person-months)** |
| Assumed team (baseline) | **11 full-time** (tech lead, 4 backend, 3 frontend, 2 QA, 1 PM/BA) **+ 2 half-time** (DevOps, UI/UX) |
| Build duration (baseline) | Sprint 0 + 12 two-week sprints, 4 January to 2 July 2027 |
| UAT and hardening, pilot | 5 to 30 July 2027; Alappuzha pilot 2 to 27 August 2027 |
| **Target go-live (baseline)** | **Monday 6 September 2027**, ahead of the October to March peak season |
| Indicative people cost, baseline (assumption) | ₹1.7 to 2.7 crore in-house loaded, or ₹0.9 to 1.5 crore through an Indian agency |
| Smaller team (7) | Go-live ≈ early January 2028 (+4 months), cost about the same |
| Larger team (15) | Go-live ≈ 9 August 2027 (−4 weeks), cost about +15%, and it lands in the monsoon low season |
| Tightest discipline | Backend Java (BE load ≈ 103% of baseline capacity) |
| Biggest schedule risks | Hiring and notice periods, DLT/WhatsApp approvals, Razorpay Route answer, vendor supply for the pilot, offline check-in complexity |

**Recommendation:** staff the baseline team, start the long-lead external items (Razorpay, GST registration, DLT, Meta verification, legal drafting, hiring) this week, close C-1 to C-4 and the D-decisions in section 10 by the end of Sprint 0 (15 January 2027), and build the Should items in parallel with UAT and the pilot so they ship at go-live without extending the timeline.

---

## 1. Basis of estimate

### 1.1 Scope estimated

Everything in architecture v0.2 section 2.1 (Phase 1 scope), the FRS use cases UC-T01 to UC-T15, UC-SYS1/2, UC-V01 to UC-V13, UC-A01 to UC-A14 and UC-F01 to UC-F06, the 61 API groups in FRS 9.2, the 19 scheduled jobs in FRS 13, the integrations in FRS 10 and the NFRs in FRS 16. Should items are estimated separately and flagged.

**Not estimated:** native apps, stays inventory (enquiry only, A-14), jeeps and cabs (A-14), Kochi hub operations (C-2, assumed Alappuzha only), Aadhaar e-sign, marketing site and campaigns, field operations staff, customer-support staffing after launch.

### 1.2 Method

1. Each work package (WP) is estimated as a three-point estimate in ideal person-days: **O** optimistic, **M** most likely, **P** pessimistic.
2. Expected effort **E = (O + 4M + P) / 6** (PERT).
3. A **20% contingency** is added on top of E. A fully correlated P85 (E + 1.04 × Σσ) gives +14%; the remaining 6% covers integration unknowns (Razorpay, Meta, DLT), rework from late decisions, and estimator optimism on a greenfield team. Open-decision scope changes are **not** inside the contingency; they are priced separately in section 10.
4. Capacity: 10 working days per sprint × **0.8 focus factor** (ceremonies, reviews, support) = 8 productive days per person per sprint. A team-size efficiency factor covers communication overhead: 1.0 for 7 people, 0.9 for 11, 0.8 for 15.
5. Management and leadership roles (PM/BA, tech lead non-coding time, ongoing design) are level-of-effort: allocation × duration.

### 1.3 Estimating assumptions

| ID | Assumption |
| --- | --- |
| EA-1 | Backend is Spring Boot 4.1 on Java 25 (architecture v0.2, C-1). The FRS §2 NestJS/BullMQ text is replaced by outbox + ShedLock in the same Java artifact. |
| EA-2 | Launch hub is Alappuzha only (C-2). Hub is a column everywhere, so Kochi later is data, not code. |
| EA-3 | Published listings return to review on material edits (C-3); this is included in SUPY-1. |
| EA-4 | Instant confirmation, no vendor accept step (C-4, A-3, D-4). |
| EA-5 | All A-1 to A-14 defaults are built as configuration. A different value changes config and tests, not effort, unless section 10 says otherwise. |
| EA-6 | Vendor payouts by bank transfer from OXP's payouts account (A-13). Razorpay Route is not built unless D-2 says so. |
| EA-7 | The design pack is low-fidelity; hi-fi UI for 40 screens is included (UX-1). |
| EA-8 | Developers are mid to senior, experienced in Spring Boot and Next.js. A junior-heavy team adds 20 to 30%. |
| EA-9 | The team is in place on 4 January 2027. Each month of hiring slip moves every date by a month. |
| EA-10 | External pen test, Malayalam translation and legal/CA advice are bought in; only internal support effort is in the WBS. |
| EA-11 | One production region (AWS Mumbai) with DR copies in Hyderabad, as in architecture 4.6. |
| EA-12 | Kerala public holidays (Vishu, Easter, Eid, Onam) and leave are absorbed by the 0.8 focus factor; there is no December build. |

---

## 2. Assumed team (baseline)

| Role | Count (FTE) | Hands-on share | Main work |
| --- | --- | --- | --- |
| Tech lead / architect (Java) | 1 | 50% backend coding | Architecture ownership, code review, outbox, state machine, payments, security |
| Senior backend engineer (Java, Spring) | 2 | 100% | Payments, booking, ledger, payouts, check-in sync |
| Backend engineer (Java, Spring) | 2 | 100% | Supply, notifications, admin, affiliate, tax exports |
| Senior frontend engineer (Next.js, PWA) | 1 | 100% | PWA shell, service worker, offline ticket and scanner |
| Frontend engineer (Next.js) | 2 | 100% | Traveller, vendor, admin and partner screens |
| QA engineer (automation) | 1 | 100% | Playwright E2E incl. offline, k6, CI test gates |
| QA engineer (functional) | 1 | 100% from Sprint 3 | Test design, execution, UAT, accessibility |
| DevOps / SRE | 0.5 | 100% | AWS, Terraform, CI/CD, observability, DR |
| UI/UX designer | 0.5 | 100% | Hi-fi screens, Malayalam layouts, usability checks |
| Product manager / business analyst | 1 | n/a | Backlog, decisions, external dependencies, UAT, vendor and legal liaison |
| **Total** | **11 full-time + 2 half-time** | | Delivery capacity per sprint: BE 4.5 × 8 × 0.9 = 32.4 pd; FE 3 × 8 × 0.9 = 21.6 pd; QA ≈ 10.8 to 14.4 pd |

Business-side roles not costed here but needed: Founder (decisions), CA, lawyer, Ops lead (vendor onboarding drive), Finance (reconciliation and payout UAT), hub ops and support staff for the pilot.

---

## 3. Work breakdown structure

The WBS is grouped by the user role each module serves, then by module (codes from FRS §3). Disciplines: **BE** backend Java, **FE** frontend Next.js, **QA**, **DevOps**, **Design**, **Content** (translation), **BA**. Figures are person-days.

### 3.1 Platform and shared services (all roles)

| ID | Work package | Discipline | Pri. | O | M | P | E (PERT) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| PLT-1 | AWS envs (dev/staging/prod) via Terraform: Fargate, RDS PITR, ElastiCache, S3+KMS, DR copy to Hyderabad | DevOps | Must | 8 | 12 | 18 | 12.3 |
| PLT-2 | CI/CD in GitHub Actions: build, tests, SAST, dependency scan, OpenAPI diff gate | DevOps | Must | 4 | 6 | 9 | 6.2 |
| PLT-3 | Observability: OpenTelemetry, CloudWatch/Grafana, Sentry (no PII), alert set from FRS §16 | DevOps | Must | 4 | 6 | 10 | 6.3 |
| PLT-4 | Spring Boot 4.1 skeleton: module boundaries, error envelope, OpenAPI, Flyway, Testcontainers harness | BE | Must | 6 | 8 | 12 | 8.3 |
| PLT-5 | Transactional outbox, worker role, ShedLock, idempotency keys, webhook inbox | BE | Must | 6 | 9 | 14 | 9.3 |
| PLT-6 | Audit log, config keys for A-1..A-14, policy versioning base | BE | Must | 4 | 6 | 9 | 6.2 |
| PLT-7 | Next.js PWA shell: 4 route groups, generated API client, service worker, i18n en/ml | FE | Must | 7 | 10 | 15 | 10.3 |
| PLT-8 | Kayal design-system components (shadcn/Radix), a11y baseline, Storybook | FE | Must | 8 | 12 | 18 | 12.3 |
| IAM-1 | Phone OTP send/verify, rate limits, Redis attempt counters | BE | Must | 4 | 6 | 9 | 6.2 |
| IAM-2 | JWT + rotating refresh cookie, device registry, logout and revoke | BE | Must | 4 | 6 | 9 | 6.2 |
| IAM-3 | Staff password + TOTP, 9 roles, RBAC + ownership + hub scoping, permission-matrix tests | BE | Must | 6 | 9 | 14 | 9.3 |
| IAM-4 | Staff user admin and quarterly access review (UC-A14) | BE | Must | 2 | 3 | 5 | 3.2 |
| IAM-5 | Sign-in screens for all roles, TOTP enrolment, staff user admin UI | FE | Must | 4 | 6 | 9 | 6.2 |
| NTF-1 | Template registry, WhatsApp Cloud API send, status and template-status webhooks | BE | Must | 5 | 7 | 11 | 7.3 |
| NTF-2 | SMS (DLT) and email providers, delivery webhooks, 120 s fallback JOB-02, quiet hours | BE | Must | 5 | 7 | 11 | 7.3 |
| NTF-3 | Notification console and resend (UC-A10) | BE | Must | 2 | 3 | 5 | 3.2 |
| NTF-4 | Notification console UI | FE | Must | 2 | 4 | 6 | 4 |
| | **Subtotal** | | | **81** | **120** | **184** | **124.2** |

### 3.2 Traveller

| ID | Work package | Discipline | Pri. | O | M | P | E (PERT) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| CAT-1 | Hubs, categories, search API, slot availability API, indexes | BE | Must | 5 | 7 | 11 | 7.3 |
| CAT-2 | Explore, listing detail, slot picker; SSR, JSON-LD, sitemap, image CDN, Maps | FE | Must | 8 | 12 | 18 | 12.3 |
| CAT-3 | Performance budget (LCP < 2.5 s on 4G) with Lighthouse CI | FE | Must | 2 | 4 | 6 | 4 |
| PAY-1 | Holds on slot counters (UPDATE+CHECK), hold limits BR-17, device token, JOB-01, concurrency tests | BE | Must | 6 | 9 | 14 | 9.3 |
| PAY-2 | Pricing and advance BR-01/03, Razorpay orders, verify, async webhooks, JOB-03 poll, late/duplicate/mismatch rules | BE | Must | 10 | 14 | 22 | 14.7 |
| PAY-3 | Checkout UI: inline OTP, Razorpay Checkout, hold timer, pending/failed states | FE | Must | 6 | 9 | 13 | 9.2 |
| PAY-4 | Balance payment online (UC-T12, Should) | BE | Should | 2 | 3 | 5 | 3.2 |
| PAY-5 | Balance payment UI (Should) | FE | Should | 1 | 2 | 3 | 2 |
| BKG-1 | 14-state machine, T-01..T-22 guards, booking_event, optimistic version | BE | Must | 6 | 8 | 12 | 8.3 |
| BKG-2 | Ticket: Ed25519 signing, key rotation JOB-19, public keys, PDF with static map | BE | Must | 5 | 7 | 11 | 7.3 |
| BKG-3 | Confirmation, ticket, My Trips, offline ticket cache | FE | Must | 5 | 7 | 10 | 7.2 |
| BKG-4 | Cancellation quote/confirm, fee bands, retained split, refund state machine, JOB-17 | BE | Must | 7 | 10 | 15 | 10.3 |
| BKG-5 | Reschedule, RESCHEDULE_PENDING, ticket versions, difference payment | BE | Must | 5 | 8 | 12 | 8.2 |
| BKG-6 | Vendor-cancellation decision (refund or substitute), JOB-06 | BE | Must | 4 | 6 | 9 | 6.2 |
| BKG-7 | Traveller cancel, reschedule and decision screens | FE | Must | 5 | 7 | 10 | 7.2 |
| BKG-8 | Completion and reminders JOB-04/05 | BE | Must | 2 | 3 | 5 | 3.2 |
| PRV-1 | Consent versions, privacy requests (export/correct/erase), retention JOB-16, masking matrix | BE | Must | 6 | 8 | 12 | 8.3 |
| PRV-2 | Privacy centre and admin privacy-request screens | FE | Must | 3 | 5 | 7 | 5 |
| REV-1 | Reviews (Should) | BE | Should | 2 | 3 | 4 | 3 |
| REV-2 | Review UI (Should) | FE | Should | 2 | 3 | 4 | 3 |
| ENQ-1 | Custom trip and stay enquiries (Should) | BE | Should | 1 | 2 | 3 | 2 |
| ENQ-2 | Plan-my-trip form (Should) | FE | Should | 2 | 3 | 4 | 3 |
| | **Subtotal** | | | **95** | **140** | **210** | **144.2** |

### 3.3 Vendor

| ID | Work package | Discipline | Pri. | O | M | P | E (PERT) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| VON-1 | Vendor application, PAN/GSTIN checks, penny drop, documents (S3), click-wrap e-sign | BE | Must | 7 | 10 | 15 | 10.3 |
| VON-2 | Vendor onboarding wizard (en/ml) and document upload | FE | Must | 6 | 9 | 13 | 9.2 |
| VON-3 | Verification queue, per-document decisions, listing approval, JOB-11 expiry | BE | Must | 4 | 6 | 9 | 6.2 |
| VON-4 | Verification queue and listing review screens | FE | Must | 4 | 6 | 9 | 6.2 |
| SUPY-1 | Assets, listings, listing_asset, slot rules, JOB-10, GiST exclusion, re-review on material edit (C-3) | BE | Must | 9 | 13 | 20 | 13.5 |
| SUPY-2 | Asset, listing and slot-rule editors, photos, map pin with hub polygon | FE | Must | 8 | 12 | 18 | 12.3 |
| SUPY-3 | Calendar, confirm the day, block/unblock, JOB-09 | BE | Must | 3 | 5 | 8 | 5.2 |
| SUPY-4 | Vendor calendar and Today confirm-day UI | FE | Must | 4 | 6 | 9 | 6.2 |
| SUPY-5 | Price-change request and approval (UC-V11, Should) | BE | Should | 2 | 3 | 5 | 3.2 |
| SUPY-6 | Price-change UI (Should) | FE | Should | 1 | 2 | 3 | 2 |
| CHK-1 | Manifest API, online check-in txn, offline sync merge, lead device, JOB-07 | BE | Must | 7 | 10 | 15 | 10.3 |
| CHK-2 | Scanner PWA: zxing, local Ed25519 verify, IndexedDB manifest, offline log, background sync, Today screen | FE | Must | 10 | 15 | 25 | 15.8 |
| CHK-3 | Balance status, no-show with photo, receipts | BE | Must | 2 | 4 | 6 | 4 |
| CHK-4 | Balance status and no-show UI | FE | Must | 2 | 3 | 5 | 3.2 |
| VOP-1 | Booking alert via SSE, acknowledgement, unacked list | BE | Must | 3 | 4 | 7 | 4.3 |
| VOP-2 | Full-screen alert with sound, ack UI | FE | Must | 3 | 4 | 7 | 4.3 |
| VOP-3 | Vendor slot/asset cancellation with penalty BR-09 | BE | Must | 3 | 5 | 8 | 5.2 |
| VOP-4 | Vendor cancellation UI | FE | Must | 2 | 4 | 6 | 4 |
| VOP-5 | Vendor staff and devices (UC-V13, Should) | BE | Should | 3 | 4 | 6 | 4.2 |
| VOP-6 | Vendor staff UI (Should) | FE | Should | 2 | 3 | 5 | 3.2 |
| | **Subtotal** | | | **85** | **128** | **199** | **132.7** |

### 3.4 OXP Admin and hub staff

| ID | Work package | Discipline | Pri. | O | M | P | E (PERT) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| HUB-1 | Live hub board API (30 s), exceptions, weather/safety stop, incidents | BE | Must | 8 | 12 | 18 | 12.3 |
| HUB-2 | Live board, weather-stop preview/confirm, incident screens | FE | Must | 8 | 11 | 17 | 11.5 |
| SUP-1 | Tickets, disputes, vendor evidence, SLA timers, payout hold, exceptional refund | BE | Must | 8 | 11 | 16 | 11.3 |
| SUP-2 | Help and dispute screens (traveller, vendor) and support queue (admin) | FE | Must | 7 | 10 | 15 | 10.3 |
| LED-1 | Ledger entries per transition, commission rule resolution, TCS/TDS lines, reversals | BE | Must | 8 | 12 | 18 | 12.3 |
| LED-2 | Daily settlement import JOB-12, matching, mismatch blocks payout | BE | Must | 5 | 8 | 12 | 8.2 |
| LED-3 | Payout runs maker-checker, bank payouts (default) , retries, negative carry-forward | BE | Must | 8 | 12 | 18 | 12.3 |
| LED-4 | Vendor ledger, statements PDF/CSV, tax documents | BE | Must | 3 | 5 | 8 | 5.2 |
| LED-5 | Finance screens: reconciliation, payout runs; vendor ledger screens | FE | Must | 8 | 11 | 16 | 11.3 |
| TAX-1 | Commission invoices and credit notes, JOB-15 | BE | Must | 4 | 6 | 10 | 6.3 |
| TAX-2 | GSTR-8, 9(5), TDS 194-O and affiliate TDS exports | BE | Must | 4 | 6 | 10 | 6.3 |
| TAX-3 | Tax report screens | FE | Must | 1 | 2 | 3 | 2 |
| ADM-1 | Hubs, categories, commission rules, policy versions, booking search, KPI dashboard | BE | Must | 9 | 13 | 19 | 13.3 |
| ADM-2 | Admin catalogue, policy, booking search, dashboard screens | FE | Must | 10 | 14 | 20 | 14.3 |
| ADM-3 | Staff assisted booking (UC-A11, Should) | BE | Should | 1 | 2 | 3 | 2 |
| ADM-4 | Staff assisted booking UI (Should) | FE | Should | 2 | 3 | 4 | 3 |
| | **Subtotal** | | | **94** | **138** | **207** | **142.2** |

### 3.5 Affiliate

| ID | Work package | Discipline | Pri. | O | M | P | E (PERT) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| AFF-1 | Affiliate application, standee codes, printable QR, /r/{code} attribution, self-referral, referral states | BE | Must | 8 | 12 | 18 | 12.3 |
| AFF-2 | Affiliate statements, invoice upload, monthly payouts JOB-14 | BE | Must | 4 | 6 | 9 | 6.2 |
| AFF-3 | Partner area: apply, dashboard, referrals, statements, standees | FE | Must | 8 | 12 | 18 | 12.3 |
| AFF-4 | Assisted booking and attribution disputes (Should) | BE | Should | 3 | 5 | 7 | 5 |
| AFF-5 | Assisted booking and dispute UI (Should) | FE | Should | 3 | 4 | 6 | 4.2 |
| | **Subtotal** | | | **26** | **39** | **58** | **40** |

### 3.6 Cross-cutting: design, quality, release

| ID | Work package | Discipline | Pri. | O | M | P | E (PERT) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| UX-1 | Hi-fi UI for 40 screens from the design pack, Malayalam layouts, handoff | Design | Must | 20 | 30 | 45 | 30.8 |
| QA-1 | Test strategy, test data, environment readiness | QA | Must | 4 | 5 | 8 | 5.3 |
| QA-2 | Functional test design and execution for 47 use cases | QA | Must | 30 | 40 | 55 | 40.8 |
| QA-3 | Playwright E2E automation incl. offline check-in and PWA | QA | Must | 20 | 28 | 40 | 28.7 |
| QA-4 | Performance test with k6 at 10x peak | QA | Must | 4 | 6 | 9 | 6.2 |
| QA-5 | Accessibility audit WCAG 2.1 AA (axe + manual) | QA | Must | 3 | 5 | 7 | 5 |
| QA-6 | UAT support and regression cycles | QA | Must | 8 | 10 | 15 | 10.5 |
| QA-7 | Concurrency, idempotency and webhook-replay suites | BE | Must | 6 | 8 | 12 | 8.3 |
| QA-8 | Security hardening: ASVS checklist, pen-test fixes | BE | Must | 6 | 9 | 14 | 9.3 |
| OPS-1 | Production readiness: runbooks, breach runbook, DR and restore drill, on-call | DevOps | Must | 4 | 6 | 9 | 6.2 |
| OPS-2 | Pilot support and hypercare (4 weeks) | BE | Must | 10 | 15 | 20 | 15 |
| OPS-3 | Pilot support and hypercare (4 weeks) | DevOps | Must | 3 | 5 | 8 | 5.2 |
| OPS-4 | Malayalam translation and review of UI, templates, legal notices | Content | Must | 4 | 6 | 9 | 6.2 |
| OPS-5 | Notification template content: 22 events x en/ml x channels; WhatsApp and DLT submissions | BA | Must | 3 | 5 | 8 | 5.2 |
| | **Subtotal** | | | **125** | **178** | **259** | **182.7** |
### 3.7 Effort by module and discipline (E, person-days)

| Module | BE | FE | QA | DevOps | Design | Content | BA | Total E | With 20% contingency |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| PLT | 23.8 | 22.7 | – | 24.8 | – | – | – | 71.3 | 85.6 |
| IAM | 24.8 | 6.2 | – | – | – | – | – | 31 | 37.2 |
| CAT | 7.3 | 16.3 | – | – | – | – | – | 23.7 | 28.4 |
| VON | 16.5 | 15.3 | – | – | – | – | – | 31.8 | 38.2 |
| SUPY | 21.8 | 20.5 | – | – | – | – | – | 42.3 | 50.8 |
| PAY | 27.2 | 11.2 | – | – | – | – | – | 38.3 | 46 |
| BKG | 43.5 | 14.3 | – | – | – | – | – | 57.8 | 69.4 |
| NTF | 17.8 | 4 | – | – | – | – | – | 21.8 | 26.2 |
| CHK | 14.3 | 19 | – | – | – | – | – | 33.3 | 40 |
| VOP | 13.7 | 11.5 | – | – | – | – | – | 25.2 | 30.2 |
| HUB | 12.3 | 11.5 | – | – | – | – | – | 23.8 | 28.6 |
| SUP | 11.3 | 10.3 | – | – | – | – | – | 21.7 | 26 |
| LED | 38 | 11.3 | – | – | – | – | – | 49.3 | 59.2 |
| TAX | 12.7 | 2 | – | – | – | – | – | 14.7 | 17.6 |
| AFF | 23.5 | 16.5 | – | – | – | – | – | 40 | 48 |
| PRV | 8.3 | 5 | – | – | – | – | – | 13.3 | 16 |
| ADM | 15.3 | 17.3 | – | – | – | – | – | 32.7 | 39.2 |
| REV | 3 | 3 | – | – | – | – | – | 6 | 7.2 |
| ENQ | 2 | 3 | – | – | – | – | – | 5 | 6 |
| UX | – | – | – | – | 30.8 | – | – | 30.8 | 37 |
| QA | 17.7 | – | 96.5 | – | – | – | – | 114.2 | 137 |
| OPS | 15 | – | – | 11.3 | – | 6.2 | 5.2 | 37.7 | 45.2 |
| **Total** | **370** | **221** | **96.5** | **36.2** | **30.8** | **6.2** | **5.2** | **765.8** | **919** |
### 3.8 Effort by user role served

| Area | O | M | P | E | E + 20% |
| --- | ---: | ---: | ---: | ---: | ---: |
| Platform and shared services | 81 | 120 | 184 | 124.2 | 149 |
| Traveller | 95 | 140 | 210 | 144.2 | 173 |
| Vendor | 85 | 128 | 199 | 132.7 | 159 |
| OXP Admin and hub staff | 94 | 138 | 207 | 142.2 | 171 |
| Affiliate | 26 | 39 | 58 | 40.0 | 48 |
| Cross-cutting (design, QA, release) | 125 | 178 | 259 | 182.7 | 219 |
| **Total** | **506** | **743** | **1,117** | **765.8** | **919** |

---

## 4. Effort summary and contingency

| Line | Person-days | Notes |
| --- | ---: | --- |
| Must items, PERT E | 723 | 50% confidence if estimates were independent; they are not |
| Should items, PERT E | 43 | SUPY-5/6, PAY-4/5, VOP-5/6, AFF-4/5, ADM-3/4, REV, ENQ |
| **Delivery E (Must + Should)** | **766** | |
| Fully correlated P85 (E + 1.04 Σσ) | 872 | +14% |
| **Contingency 20%** | **153** | Integration unknowns, decision rework, greenfield team |
| **Delivery planning figure** | **919** | |
| PM / BA, 1.0 FTE × ≈ 8.5 months | ≈ 178 | Level of effort, includes Phase 0 in December |
| Tech lead non-coding 50% | ≈ 89 | Architecture, reviews, vendor calls |
| UI/UX beyond UX-1 | ≈ 50 | Design QA, usability, pilot fixes |
| **Total planning effort** | **≈ 1,236** | ≈ 59 person-months at 21 days |

Split of delivery effort by discipline (E + 20%): BE 444, FE 265, QA 116, DevOps 43, Design 37, Content 7, BA 6.

The modules most likely to overrun, in order: **CHK** (offline scan and sync on low-end Android phones), **PAY** (late, duplicate and mismatched UPI payments), **LED** (ledger lines for every transition plus payouts), **BKG** (refund state machine and reschedule), and **NTF** (template rejections drive rework). Their P values are 50 to 70% above M.

---

## 5. Team cost (assumption)

These are **planning assumptions for the Indian market in 2027**, not quotes. They assume monthly CTC for Kochi, Thiruvananthapuram or Bengaluru hires and must be checked against live offers and agency bids. Loaded cost adds 25% for benefits, equipment, office or co-working, tools and recruitment.

### 5.1 Monthly CTC ranges used (₹ lakh per month)

| Role | Low | High |
| --- | ---: | ---: |
| Tech lead / architect (Java, 10+ years) | 3.0 | 4.5 |
| Senior backend (Java, 5 to 8 years) | 1.8 | 2.6 |
| Backend (Java, 3 to 5 years) | 1.1 | 1.7 |
| Senior frontend (Next.js / PWA) | 1.6 | 2.4 |
| Frontend (Next.js, 2 to 5 years) | 1.0 | 1.5 |
| QA engineer (automation or functional) | 0.8 | 1.4 |
| DevOps / SRE (full-time equivalent) | 1.6 | 2.4 |
| UI/UX designer (full-time equivalent) | 1.1 | 1.8 |
| Product manager / BA | 1.6 | 2.6 |
| Agency blended day rate (India, mixed seniority) | ₹7,000 / day | ₹12,000 / day |

### 5.2 Baseline cost

| Item | Low | High |
| --- | ---: | ---: |
| Team monthly CTC (11 + 2 × 0.5) | ₹17.0 L | ₹26.0 L |
| Duration (January to early September 2027 incl. pilot) | 8.2 months | 8.2 months |
| People cost, CTC | ₹1.39 Cr | ₹2.13 Cr |
| **People cost, loaded (+25%)** | **₹1.74 Cr** | **₹2.67 Cr** |
| Alternative: agency, ≈ 1,236 person-days | ₹0.87 Cr | ₹1.48 Cr |

### 5.3 Non-people costs through go-live (assumption)

| Item | Low | High |
| --- | ---: | ---: |
| AWS dev, staging, prod, DR (≈ 8 months, Multi-AZ RDS from UAT) | ₹4 L | ₹10 L |
| External pen test (web + API + PWA) | ₹2 L | ₹5 L |
| CA and lawyer (tax mapping, agreements, DPDP notice, policies) | ₹3 L | ₹8 L |
| Malayalam translation and review | ₹0.5 L | ₹1.5 L |
| Tools (GitHub, Sentry, Figma, test devices: 4 low-end Android phones) | ₹1.5 L | ₹3 L |
| Messaging, Maps and gateway test usage during UAT and pilot | ₹0.5 L | ₹1.5 L |
| **Total** | **₹11.5 L** | **₹29 L** |

Per-message WhatsApp and SMS prices, Razorpay MDR and Maps pricing change often; check the providers' current India rate cards before budgeting run costs.

---

## 6. Timeline (baseline team)

### 6.1 Calendar

- **Phase 0, long-lead items:** from Monday 14 December 2026 (PM, founder, CA, lawyer, tech lead). No build in December.
- **Sprint 0:** 4 to 15 January 2027. Environments, skeletons, backlog, decisions closed.
- **Build:** 12 two-week sprints, 18 January to 2 July 2027.
- **Hardening and UAT:** 5 to 30 July 2027 (pen test 5 to 16 July, UAT 12 to 30 July).
- **Alappuzha pilot:** 2 to 27 August 2027, 10 to 15 vendors, real low-value bookings.
- **Pilot review and fixes:** 30 August to 3 September.
- **Go-live:** Monday 6 September 2027, then 4 weeks of hypercare.
- **Should items** are built by the same team from 5 July in parallel with UAT and the pilot, and ship with go-live (D-24).

### 6.2 Sprint plan

| Sprint | Dates (2027) | Backend focus | Frontend focus | Exit |
| --- | --- | --- | --- | --- |
| S0 | 4–15 Jan | PLT-4 skeleton, PLT-1/2 environments and CI | PLT-7 PWA shell starts; UX-1 hi-fi starts | Decisions closed (M0) |
| S1 | 18–29 Jan | PLT-5 outbox/worker, PLT-6 audit/config, IAM-1/2 | PLT-7, PLT-8 design system | |
| S2 | 1–12 Feb | IAM-3/4 roles, TOTP; CAT-1 search; PLT-3 observability | PLT-8, IAM-5 sign-in | Foundation done (M1) |
| S3 | 15–26 Feb | VON-1 onboarding, ADM-1 hubs, categories, commission rules | CAT-2 explore and listing, VON-2 wizard | |
| S4 | 1–12 Mar | VON-3 verification, SUPY-1 assets/listings/slots | VON-4 queue, SUPY-2 editors | Supply in staging (M2) |
| S5 | 15–26 Mar | SUPY-3 calendar, PAY-1 holds, BKG-1 state machine | SUPY-4 calendar, CAT-3 perf | |
| S6 | 29 Mar–9 Apr | PAY-2 Razorpay, NTF-1 WhatsApp | PAY-3 checkout | |
| S7 | 12–23 Apr | BKG-2 ticket, NTF-2 SMS/email fallback, BKG-8, QA-7 concurrency suite | BKG-3 ticket and My Trips | First paid booking end to end (M3); vendor portal early access in production |
| S8 | 26 Apr–7 May | BKG-4 cancel/refund, BKG-5 reschedule, BKG-6 vendor-cancel decision | BKG-7, NTF-4, CHK-2 scanner starts | |
| S9 | 10–21 May | CHK-1 manifest/sync, CHK-3, VOP-1, VOP-3 | CHK-2 offline scanner, CHK-4, VOP-2, VOP-4 | |
| S10 | 24 May–4 Jun | HUB-1 board/weather/incidents, SUP-1, LED-1 ledger | HUB-2, SUP-2 | Operations complete (M4) |
| S11 | 7–18 Jun | LED-2 reconciliation, LED-3 payouts, LED-4, TAX-1 | LED-5 finance, ADM-2 admin | |
| S12 | 21 Jun–2 Jul | TAX-2, AFF-1/2, PRV-1, QA-8 hardening | AFF-3 partner area, PRV-2, TAX-3 | Code complete (M5) |
| H | 5–30 Jul | Pen-test fixes, perf (QA-4), restore drill, Should items | Accessibility fixes, Should items | Go/no-go for pilot (M6) |
| Pilot | 2–27 Aug | OPS-2 hypercare, drills | Pilot fixes | Pilot exit criteria met (M7) |
| Go-live | 6 Sep | | | Public launch (M8) |

QA runs inside every sprint (QA-2, QA-3). The QA automation engineer joins in S0, the functional QA engineer from S3.

### 6.3 Milestones

| # | Milestone | Date | Exit criteria |
| --- | --- | --- | --- |
| M0 | Decisions closed | 15 Jan 2027 | C-1 to C-4 and the section 10 "by S0" decisions signed off; A-1 to A-14 accepted or changed |
| M1 | Platform foundation | 12 Feb 2027 | Three environments, CI gates, outbox, auth with all roles, observability live |
| M2 | Supply in staging | 12 Mar 2027 | Vendor can onboard, be verified, create assets, listings and slots; public explore pages render |
| M3 | First paid booking E2E | 23 Apr 2027 | Hold, OTP, Razorpay test payment, webhook, ticket on WhatsApp/SMS/email; concurrency suite green; vendor portal live in production behind a booking flag |
| M4 | Operations complete | 4 Jun 2027 | Cancel, refund, reschedule, vendor/weather cancellation, online and offline check-in, hub board, disputes |
| M5 | Code complete | 2 Jul 2027 | Ledger, reconciliation, payouts, tax exports, affiliates, privacy; all Must use cases pass in staging |
| M6 | Pilot go/no-go | 30 Jul 2027 | Pen test highs closed, k6 at 10× peak passed, restore drill done, UAT signed, live Razorpay keys, templates approved, ≥ 10 vendors verified with live listings |
| M7 | Pilot exit | 27 Aug 2027 | One full weekly payout cycle reconciled, offline check-in drill passed, no Sev-1 open, booking-speed target A-12 measured |
| M8 | Go-live | 6 Sep 2027 | Founder sign-off, support rota in place, hypercare plan |

### 6.4 Gantt chart

```mermaid
gantt
    title OXP Phase 1 baseline plan (11 + 2 half-time)
    dateFormat YYYY-MM-DD
    axisFormat %d %b

    section External and business
    Hiring and notice periods            :crit, hire, 2026-12-14, 2027-01-04
    Decisions C-1..C-4 and D-n           :crit, dec, 2026-12-14, 2027-01-15
    GST registration as e-commerce operator :gst, 2026-12-14, 30d
    Razorpay KYC and live activation     :rzp, 2026-12-21, 21d
    Razorpay Route application (D-2)     :route, 2027-01-04, 2027-05-07
    Payouts account activation           :pyt, 2027-04-01, 2027-05-28
    DLT entity, header, templates        :dlt, 2026-12-21, 2027-02-26
    Meta business verification           :meta, 2026-12-21, 21d
    WhatsApp templates en and ml         :wat, 2027-03-29, 2027-06-04
    Legal drafts, agreements, DPDP notice :legal, 2026-12-21, 2027-02-26
    CA tax mapping sign-off              :ca, 2027-01-18, 2027-05-07
    Vendor onboarding drive (field)      :vend, 2027-04-26, 2027-07-30
    External pen test                    :pent, 2027-07-05, 2027-07-16

    section Build
    Sprint 0 setup                       :crit, s0, 2027-01-04, 2027-01-15
    S1-S2 Platform and IAM               :crit, s1, 2027-01-18, 2027-02-12
    S3-S4 Onboarding and supply          :crit, s3, 2027-02-15, 2027-03-12
    S5-S7 Holds, payments, tickets, notifications :crit, s5, 2027-03-15, 2027-04-23
    S8-S10 Changes, check-in, operations :crit, s8, 2027-04-26, 2027-06-04
    S11-S12 Money, tax, affiliates, privacy :crit, s11, 2027-06-07, 2027-07-02
    UX hi-fi screens                     :ux, 2027-01-04, 2027-03-26
    Should items                         :should, 2027-07-05, 2027-08-27

    section Release
    Hardening and pen-test fixes         :crit, hard, 2027-07-05, 2027-07-16
    UAT                                  :crit, uat, 2027-07-12, 2027-07-30
    Alappuzha pilot                      :crit, pilot, 2027-08-02, 2027-08-27
    Pilot review and fixes               :crit, rev, 2027-08-30, 2027-09-03
    Go-live                              :milestone, crit, live, 2027-09-06, 0d
    Hypercare                            :hc, 2027-09-06, 2027-10-01

    section Milestones
    M0 Decisions closed                  :milestone, m0, 2027-01-15, 0d
    M1 Foundation                        :milestone, m1, 2027-02-12, 0d
    M2 Supply in staging                 :milestone, m2, 2027-03-12, 0d
    M3 First paid booking                :milestone, m3, 2027-04-23, 0d
    M4 Operations complete               :milestone, m4, 2027-06-04, 0d
    M5 Code complete                     :milestone, m5, 2027-07-02, 0d
    M6 Pilot go/no-go                    :milestone, m6, 2027-07-30, 0d
```

### 6.5 Seasonality

- Kerala's peak tourist season is roughly October to March; June to September is the monsoon low season. A September go-live gives one month of stable running before the peak, and the pilot runs when volumes are low, which is safer.
- The Nehru Trophy Boat Race in Alappuzha is usually held on the second Saturday of August (14 August 2027 if the pattern holds; confirm). It falls inside the pilot. Either cap pilot inventory that weekend or use it as a controlled load test with hub ops on site.
- Onam falls in late August or September; confirm the 2027 dates and put a release freeze around them during hypercare.

---

## 7. Team size scenarios

All three use the same scope (Must, with Should built during UAT/pilot), the same 20% contingency and the same external dependencies.

| Scenario | Team | BE capacity / sprint | FE capacity / sprint | Build sprints | Code complete | Go-live | Duration | People cost, loaded (assumption) |
| --- | --- | ---: | ---: | ---: | --- | --- | --- | --- |
| **Lean (7)** | Tech lead (50% coding), 2 BE, 2 FE, 1 QA, 1 PM/BA; DevOps and design contracted at 25% | 20 pd | 16 pd | 20 | 22 Oct 2027 | ≈ 10 Jan 2028 | ≈ 12.5 months | ₹1.8 to 2.8 Cr |
| **Baseline (11 + 2 × 0.5)** | Section 2 | 32.4 pd | 21.6 pd | 12 | 2 Jul 2027 | **6 Sep 2027** | ≈ 8.2 months | ₹1.7 to 2.7 Cr |
| **Large (15 + 0.5)** | Tech lead, 6 BE, 4 FE, 2 QA, 1 DevOps, 1 PM/BA; design 50% | 41.6 pd | 25.6 pd | 10 | 4 Jun 2027 | ≈ 9 Aug 2027 | ≈ 7.2 months | ₹2.0 to 3.1 Cr |

What the scenarios show:

- **Lean is not cheaper.** The fixed roles (tech lead, PM/BA, part-time DevOps and design) run for 4 more months, so total cost is about the same as baseline, and launch moves past the start of the peak season. Lean only makes sense if cash per month, not total cost, is the constraint. A middle option (tech lead, 3 BE, 2 FE, 1 QA, PM/BA = 8) needs about 15 build sprints and goes live around mid-October 2027, just after the season starts.
- **Large buys about 4 weeks for about 15% more money.** Gains flatten because the backend critical path (foundation → holds and payments → booking changes → check-in → ledger and payouts) has a floor of about 9 to 10 sprints however many people join, and because external lead times (Route answer, WhatsApp templates, vendor supply) do not shrink. An August go-live also lands in the low season, so the extra speed earns little.
- **Backend is the constraint in every scenario.** If one hire is added to the baseline, make it a fifth backend engineer from S5; that removes the 3% overload and protects M4.
- Each scenario is ±1 sprint at the 20% contingency level; a P85 view with contingency fully used adds about 2 sprints to lean and 1 to baseline.

---

## 8. Dependencies and critical path

### 8.1 Internal critical path

```mermaid
flowchart LR
  D[M0 decisions<br/>C-1..C-4, D-n] --> P[Platform: outbox,<br/>IAM, CI, envs]
  P --> S[Supply: assets,<br/>listings, slots]
  S --> H[Holds and<br/>Razorpay payments]
  H --> B[State machine,<br/>tickets, NTF]
  B --> C[Cancel, refund,<br/>reschedule]
  C --> K[Offline<br/>check-in]
  K --> L[Ledger, reconciliation,<br/>payouts]
  L --> U[Hardening<br/>and UAT]
  U --> PI[Pilot]
  PI --> GL((Go-live))
  RZ[Razorpay live keys,<br/>payouts account] --> U
  WA[WhatsApp templates<br/>and DLT approved] --> U
  V[≥ 10 vendors verified<br/>with listings] --> PI
  GST[GST registration<br/>as ECO] --> PI
  RT[Route decision D-2] --> L
  CA[CA sign-off<br/>tax lines] --> L
```

The internal chain has **no float**: a slip in any of these modules moves go-live. Work off the path (affiliate, privacy, admin dashboard, tax exports, Should items) has 2 to 6 weeks of float and is where the team absorbs overruns.

### 8.2 External dependencies

Lead times are typical planning values from provider documentation and industry experience; they vary by entity and must be confirmed when each application is filed.

| # | Dependency | Typical lead time (assumption) | Start by | Needed by | Float | Owner | If late |
| --- | --- | --- | --- | --- | --- | --- | --- |
| X-1 | Legal entity, PAN, current bank account in OXP's name | Exists, or 2 to 4 weeks | Now | 21 Dec 2026 (gates X-2 to X-5) | None | Founder | Every gateway and DLT application slips with it |
| X-2 | **GST registration as an e-commerce operator** (needed to collect TCS; compulsory regardless of turnover) | 2 to 4 weeks | 14 Dec 2026 | Before first live payment, 2 Aug 2027 | ≈ 6 months | Founder, CA | No live payments; pilot cannot start |
| X-3 | Razorpay account KYC and live activation (Orders, Checkout, Refunds; international cards if D-3) | 1 to 3 weeks | 21 Dec 2026 | Test keys by S5 (15 Mar); live keys by UAT (12 Jul) | ≈ 5 months | Founder, Finance | Payment build continues on test keys; live smoke test blocked |
| X-4 | **Razorpay Route eligibility** (marketplace split settlement, D-2, A-13) | 2 to 6 weeks for review, outcome uncertain | 4 Jan 2027 | Answer by S9 start (10 May) | ≈ 3 months | Finance, CA | Build bank payouts (default, EA-6); no schedule impact if decided by 10 May; +1 sprint if Route is chosen after LED-3 starts |
| X-5 | Payouts account (e.g. RazorpayX on OXP's current account) and penny-drop verification | Penny drop 1 to 2 weeks; payouts account 2 to 4 weeks | Penny drop 4 Jan; payouts account 1 Apr 2027 | Penny drop by S3 (15 Feb); payouts live by first pilot payout (Wed 11 Aug) | Penny drop ≈ 2 weeks; payouts ≈ 2 months | Finance | Onboarding cannot verify banks; pilot payouts manual |
| X-6 | **TRAI DLT**: entity, sender header, OTP and fallback templates via chosen SMS provider | 2 to 6 weeks incl. template rework | 21 Dec 2026 | OTP live in staging by S5; all templates by UAT | ≈ 4 months | PM | No SMS OTP means no sign-in for anyone; this is the hardest external block |
| X-7 | **Meta Business verification, WhatsApp number and display name** | 1 to 3 weeks | 21 Dec 2026 | S6 (29 Mar) for integration | ≈ 2 months | PM | NTF-1 tested against the test number only |
| X-8 | **WhatsApp utility templates**, 22 events × en/ml = 44 | Individual review is often fast, but rejections and re-categorisation to marketing take iterations; plan 4 to 6 weeks | 29 Mar 2027 (after D-17 wording is final) | Approved by UAT (12 Jul) | ≈ 3 weeks | PM, BA | Tickets go by SMS and email only; FRS fallback covers it but WhatsApp is the main channel |
| X-9 | Legal drafts: traveller terms, cancellation policy, vendor and affiliate agreements, DPDP privacy notice, consent text | 6 to 10 weeks | 21 Dec 2026 | Vendor agreement by S3 (onboarding e-sign); all by UAT | ≈ 2 weeks for vendor agreement | Lawyer | Onboarding launches with draft text; legal sign-off gates M3 vendor early access |
| X-10 | CA sign-off on tax lines: TCS (GST), TDS 194-O equivalent under the Income-tax Act 2025, 9(5) categories, invoice and credit-note formats | 4 to 8 weeks | 18 Jan 2027 | Before LED-1 (24 May) | ≈ 2 weeks | CA | LED/TAX built on assumptions; rework +5 to 15 pd |
| X-11 | Vendor document list per category and Kerala permits (boat registration and licences, insurance) (A-11, D-23) | 3 to 5 weeks | 4 Jan 2027 | S3 (15 Feb) | ≈ 2 weeks | Lawyer, Ops lead | Verification checklist incomplete at vendor early access |
| X-12 | **Vendor supply for pilot**: ≥ 10 to 15 Alappuzha vendors recruited, documents collected, verified, listings live | 10 to 14 weeks field effort | Recruitment from Feb; onboarding in prod from 26 Apr (M3) | 30 Jul (M6) | ≈ 1 week | Ops lead | Pilot with too few vendors proves nothing; pilot slips |
| X-13 | SMS, email and penny-drop provider selection and contracts | 1 to 2 weeks | 14 Dec 2026 | 21 Dec (DLT needs the provider) | None | Tech lead, PM | Delays X-6 |
| X-14 | AWS organisation account owned by OXP, India billing | 1 week | 14 Dec 2026 | S0 (4 Jan) | ≈ 2 weeks | Founder, Tech lead | Sprint 0 environments slip |
| X-15 | Google Maps Platform billing account and restricted keys | 1 week | S0 | S3 | Large | Tech lead | Map pin in vendor editor blocked |
| X-16 | External pen-test vendor booked | 4 to 6 weeks to book | 1 May 2027 | 5 Jul 2027 | ≈ 3 weeks | Tech lead | M6 slips week for week |
| X-17 | **Hiring**: Indian notice periods are often 30 to 90 days | 1 to 3 months | Now | 4 Jan 2027 | None | Founder | Every date moves; see R-01 |

**Long-lead items to file this week:** X-1, X-2, X-3, X-6 (with X-13), X-7, X-9, X-14, X-17. Route (X-4) is filed with Razorpay as soon as the account is active.

---

## 9. Risk register

Probability (P) and impact (I) on a 1 to 5 scale; score = P × I. **High** ≥ 15, **Medium** 8 to 14, **Low** ≤ 7.

| ID | Risk | P | I | Score | Mitigation | Owner | Trigger to watch |
| --- | --- | ---: | ---: | ---: | --- | --- | --- |
| R-01 | Team not in place by 4 Jan 2027 (notice periods, Java/Next.js competition) | 4 | 5 | **20 High** | Start hiring now; use an agency or contractors for the first 2 to 3 months with handover to hires; recruit the tech lead first | Founder | < 70% of seats signed by 20 Dec |
| R-02 | DLT registration or SMS template approval delayed; no OTP means no sign-in | 3 | 5 | **15 High** | File in December; register OTP template first; keep email OTP for staff as a fallback in staging; choose a provider with DLT help | PM | Entity not approved by 15 Jan |
| R-03 | WhatsApp templates rejected or re-categorised as marketing | 3 | 4 | **12 Med** | Write strictly transactional utility wording; submit early in both languages; FRS fallback to SMS and email; ticket always on screen and offline | PM, BA | > 20% rejected on first submission |
| R-04 | Razorpay Route not granted or slow; payouts account activation slow | 3 | 3 | 9 Med | Default to bank payouts (EA-6); decide D-2 by 10 May; file payouts account in April | Finance | No Route answer by 30 Apr |
| R-05 | Offline check-in harder than estimated on low-end Android (camera, IndexedDB, background sync, battery saver) | 3 | 4 | **12 Med** | Spike in S5 on 4 real low-end phones; senior FE owns it; keep the manual manifest list as a fallback | Senior FE | Spike fails on any target phone |
| R-06 | Not enough vendors verified with live listings for the pilot | 3 | 5 | **15 High** | Ops lead starts recruiting in February; vendor portal early access in production at M3; assisted onboarding by hub staff; target 15 to get 10 | Ops lead | < 5 vendors verified by 15 Jun |
| R-07 | Late or changing business decisions (A-1 to A-14, C-1 to C-4) cause rework | 4 | 3 | 12 Med | Rules are config (EA-5); decision deadlines in section 10; change control for anything outside config | Founder, PM | Any section 10 decision past its date |
| R-08 | GST/TCS/TDS treatment changes after build (CA review, Income-tax Act 2025 renumbering, 9(5) scope) | 3 | 4 | **12 Med** | CA sign-off before LED-1; tax lines driven by config and versioned; exports built late (S12) | CA | CA sign-off not received by 7 May |
| R-09 | Backend capacity overrun (BE at ≈ 103% of capacity) | 4 | 3 | 12 Med | Fifth backend engineer from S5, or move AFF-2 and TAX-2 into the UAT window; protect the critical path first | Tech lead | Burn-down > 10% behind at S6 |
| R-10 | Oversell or double payment defects in production | 2 | 5 | 10 Med | DB constraints as the final guard (F-01, F-02); concurrency and webhook-replay suites in CI (QA-7); JOB-03 poll; alerts from FRS 16 | Tech lead | Any constraint-violation alert beyond expected rejections |
| R-11 | Pen test finds high-severity issues late | 3 | 3 | 9 Med | ASVS checklist per sprint; SAST and dependency scan in CI; book the pen test early; 2 weeks of fix time before UAT ends | Tech lead | > 3 highs in the report |
| R-12 | DPDP obligations (consent, notice, breach reporting) not met at launch | 2 | 4 | 8 Med | PRV module in Must; lawyer reviews notice and consent text; breach runbook in OPS-1 | Lawyer | Privacy notice not signed off by M5 |
| R-13 | Pilot clashes with Nehru Trophy weekend and monsoon cancellations | 3 | 2 | 6 Low | Cap inventory or treat as load test; weather stop flow (UC-A04) already in scope | Ops lead | Event date confirmed inside pilot |
| R-14 | Spring Boot 4.1 / Java 25 ecosystem gaps (libraries not yet compatible) | 2 | 3 | 6 Low | Pin versions in S0; Java 21 fallback is allowed (architecture 3); avoid early-adopter libraries | Tech lead | A required library lacks Boot 4 support |
| R-15 | Malayalam UI breaks layouts or reads poorly for vendors | 3 | 2 | 6 Low | Designer tests Malayalam strings in hi-fi; native reviewer; usability test with 3 vendors in S6 | Designer | Usability test failures |
| R-16 | Key-person dependency on the tech lead or senior FE (offline) | 3 | 4 | **12 Med** | Pairing on payments and offline; ADRs in repo; documented runbooks | Tech lead | Any single owner of a critical module |
| R-17 | Vendors or guests bypass the platform after first contact | 3 | 3 | 9 Med | Business controls from architecture 11 (balance recording, TDS on gross, monitoring); not a build risk but affects pilot metrics | Founder | Repeat guests disappearing |
| R-18 | Cloud cost overrun from Multi-AZ, DR and observability | 2 | 2 | 4 Low | Single-AZ in dev/staging; budgets and alerts; right-size after pilot | DevOps | Monthly bill > ₹1.5 L before go-live |

---

## 10. Open decisions that block or change estimates

C-1 to C-4 come from architecture v0.2; D-1 to D-23 are the BRD v2 decision log; **D-24 onward are new planning decisions** proposed for the same log. "Effect" is the change to the delivery estimate if the decision goes against the default.

| ID | Decision | Default used in this estimate | Effect if different | Owner | Needed by |
| --- | --- | --- | --- | --- | --- |
| **C-1** | Backend stack | Spring Boot 4.1 / Java 25 | NestJS: similar effort, but hiring profile changes and the Java-specific design (ShedLock, jOOQ) is redone; +3 to 5 pd to re-baseline; FRS §2 update either way (2 pd) | Tech lead | 20 Dec 2026 (hiring) |
| **C-2** | Launch hubs | Alappuzha only | Alappuzha + Kochi at launch: +6 to 10 pd (hub polygons, data, test), doubled vendor onboarding effort, Kochi hub ops staff; pilot risk R-06 rises | Founder | 15 Jan 2027 (S0) |
| **C-3** | Re-review of published listings after material edits | Yes, included in SUPY-1 | No re-review: −4 pd; re-review with live-while-in-review versioning: +5 to 8 pd | Product lead | 12 Feb 2027 (S2) |
| **C-4** / D-4 / A-3 | Vendor accept step | Instant confirmation, alert with acknowledgement | Accept step: +18 to 25 pd (new state, accept SLA timer, auto-refund, notifications, vendor UI, tests), about +1 sprint on the critical path; conflicts with booking-speed target A-12 | Product lead | 15 Jan 2027 (S0) |
| D-1 / D-15 (A-1, A-2) | Advance formula and payment plans | max(30%, cost floor); Advance or Full | 50% plan: +2 to 3 pd; per-vendor advance: +5 pd | Founder, CA | 12 Mar 2027 (before S5) |
| D-2 (A-13) | Vendor settlement method | Bank payouts from OXP's account | Route only: +6 to 10 pd; both modes behind a flag: +12 to 15 pd | Finance, CA | 7 May 2027 (before S9) |
| D-3 | International cards | Off at launch | On: ≈ 1 pd plus Razorpay approval and higher fees | Founder | 15 Jan 2027 (Razorpay application) |
| D-5, D-6, D-10, D-11 (A-14) | Categories: e-bikes in, jeeps and cabs out, stays enquiry only | As stated | Cabs or jeeps bookable: +25 to 40 pd (route/vehicle inventory model); stays bookable: +40 to 60 pd | Founder | 15 Jan 2027 |
| D-17 (A-4, A-5) | Cancellation bands, vendor penalty, reschedule | Bands in A-4, one free reschedule | Different bands: config only; per-vendor or per-category policies: +8 to 10 pd | Founder, Lawyer | 26 Mar 2027 (template and legal text) |
| D-18 (A-6) | Affiliate fee and attribution | 5%, 7-day last scan, boarded only | Tiered or per-affiliate rates: +3 to 5 pd | Founder, CA | 21 May 2027 |
| D-19 (A-8) | Tax bases; section 9(5) categories | TCS on full value; 9(5) categories not instantly bookable | OXP sells 9(5) categories as deemed supplier: +15 to 20 pd (OXP tax invoice to traveller, GST on full value, returns) | CA | 7 May 2027 |
| D-20 (A-7) | Payout cadence | Vendors weekly Wednesday; affiliates monthly by the 10th | Config only | Founder, Finance | 7 May 2027 |
| D-21 (A-9) | Support hours and SLAs | 06:00–21:00 IST daily | No build change; affects pilot staffing | Ops lead | 2 Jul 2027 |
| D-22, D-23 (A-10, A-11) | Retention periods; documents per category | FRS 15.7; VR-30 | Config and data only | Lawyer | 12 Feb 2027 |
| **D-24** | Should items in Phase 1 | Built during UAT and pilot, shipped at go-live | Built inside the 12 sprints: +1 sprint; dropped: −43 pd (−51 with contingency) | Founder, Product lead | 15 Jan 2027 |
| **D-25** | Team size and sourcing (in-house, agency, mixed) | Baseline 11 + 2 half-time, in-house | See section 7 | Founder | 20 Dec 2026 |
| **D-26** | Target go-live and pilot window | Pilot August, go-live 6 Sep 2027 | Earlier launch needs the large team; later launch misses early peak season | Founder | 15 Jan 2027 |
| **D-27** | Malayalam scope | Vendor portal, notifications and privacy notice | Full traveller UI in Malayalam: +6 to 10 pd plus translation | Product lead | 12 Feb 2027 |
| **D-28** | Vendor portal early access in production at M3 (bookings off) | Yes, from 26 Apr 2027 | No: vendor onboarding compresses into July and R-06 becomes likely | Founder, Ops lead | 9 Apr 2027 |
| **D-29** | SMS, email, penny-drop and WhatsApp access (direct Cloud API vs BSP) | Direct Cloud API; providers chosen in Phase 0 | BSP: −2 pd integration, higher per-message cost | Tech lead, PM | 21 Dec 2026 |
| **D-30** | Hosting account ownership and support model (architecture 14 #11) | AWS Mumbai, OXP-owned account | Agency-owned account: transfer effort at handover (+3 to 5 pd) | Founder, Tech lead | 21 Dec 2026 |
| **D-31** | Pen-test vendor and budget | External test 5 to 16 Jul | Internal only: not recommended for a payments product | Founder | 1 May 2027 |

---

## 11. Next steps (next 10 working days)

1. Founder: decide D-25 (team model) and C-1, then start hiring and agency conversations (R-01).
2. Founder and CA: confirm entity and bank account (X-1), file GST registration as an e-commerce operator (X-2).
3. Finance: open Razorpay and start KYC (X-3); ask about Route eligibility once active (X-4).
4. PM: choose SMS provider and start DLT (X-6, X-13); start Meta Business verification (X-7).
5. Lawyer: start the vendor agreement first, then traveller terms, cancellation policy and DPDP notice (X-9).
6. Tech lead: create the AWS organisation account (X-14); update FRS §2 to the Java stack (C-1).
7. PM: put C-1 to C-4 and D-24 to D-31 into the BRD decision log with the dates above; book the S0 decision workshop for the week of 4 January.

---

## Appendix A. Sources and references

- Project documents: BRD v2 (Claude doc), `oxp-brd/FRS.md`, `oxp-architecture/OXP_Solution_Architecture_v0.2.md`, `oxp-design/design-pack.html`, `oxp-design/prototype.html`.
- Razorpay Route documentation: https://razorpay.com/docs/payments/route/ and FAQs https://razorpay.com/docs/payments/route/faqs
- TRAI DLT overviews from SMS providers (lead times vary): https://www.plivo.com/docs/sms/concepts/dlt-registration-process , https://msg91.com/guide/steps-for-dlt-process-registration , TRAI advice to senders https://trai.gov.in/advice-to-senders
- WhatsApp business verification and template review overviews: https://respond.io/help/whatsapp/meta-business-verification , https://support.telnyx.com/en/articles/13986483-whatsapp-message-templates-guide
- Salary references to check the section 5 assumptions against: https://www.glassdoor.co.in/Salaries/java-spring-boot-developer-salary-SRCH_KO0,26_P4.htm , https://in.jooble.org/salary/java-spring-boot-developer/Kochi

Lead times, rates and costs in sections 5 and 8 are planning assumptions. Confirm each one when the application is filed or the offer is made, and update this plan.
