# OXP --- Solution Architecture & Database Design

**Document type:** Technical Design / Architecture Specification\
**Product:** OXP --- Kerala Experiences & Activities Marketplace\
**Version:** 0.1 --- Draft for review\
**Prepared:** 12 December 2026\
**Launch scope:** Alappuzha, Kerala\
**Status:** Proposed architecture; business decisions and compliance
items are identified separately.

------------------------------------------------------------------------

## 1. Purpose

This document translates the OXP business requirements and the decisions
made during clarification into a proposed solution architecture and
logical database design. It is intended to guide UX/API design,
implementation, estimation and development handover.

OXP is a multi-vendor marketplace where travellers discover and book
verified tourism activities and stays. Vendors manage their offerings
and availability. OXP administrators control vendor onboarding, activity
approvals, bookings, commissions, refunds and platform operations.

### 1.1 Design principles

1.  Build a reliable MVP for Alappuzha before expanding to other hubs.
2.  Use a **modular monolith** rather than microservices for Phase 1.
3.  Keep all business rules and authorization checks in the backend.
4.  Treat PostgreSQL transactions and constraints as the final
    protection against overselling.
5.  Make payment processing and webhook handling idempotent.
6.  Preserve a snapshot of price, commission and cancellation policy for
    each booking.
7.  Keep customer, vendor and admin experiences separate at the UI level
    while sharing one backend.
8.  Design APIs so future mobile applications can reuse them.
9.  Record important administrative and financial actions in an audit
    trail.
10. Clearly separate confirmed business decisions from assumptions
    requiring approval.

------------------------------------------------------------------------

## 2. Product Scope and Users

### 2.1 Phase 1 scope

-   Launch hub: **Alappuzha only**.
-   Customer marketplace for tourism activities.
-   Vendor portal to manage activities, assets, capacity, slots and
    bookings.
-   Admin portal to manage vendors, activity approvals, bookings,
    commissions and operations.
-   Affiliate tracking and dashboard, subject to final partner and
    payout rules.
-   Shared and private activity bookings.
-   Stay offerings are intended to be included, but their booking model
    must be finalized before implementation.
-   Online payment, booking confirmation, QR ticket and notifications.
-   Custom trip enquiry captured as a lead, with WhatsApp/phone
    follow-up where applicable.

### 2.2 User roles

  -----------------------------------------------------------------------
  Role                    Main responsibilities   Access boundary
  ----------------------- ----------------------- -----------------------
  CUSTOMER                Discover, book, pay,    Own profile and
                          view tickets,           bookings
                          cancel/reschedule under 
                          policy, review          
                          completed experiences   

  VENDOR                  Manage own profile,     Own vendor account and
                          documents, activities,  resources only
                          assets, availability,   
                          bookings, check-in and  
                          payout ledger           

  ADMIN                   Verify vendors, approve Platform-wide,
                          activities, manage      controlled by
                          catalogue, bookings,    permissions
                          refunds, commissions,   
                          affiliates and reports  

  AFFILIATE               View own referral       Own affiliate data;
                          scans, attributed       read-only operational
                          bookings and earnings   access
  -----------------------------------------------------------------------

**Admin structure:** One Admin role is planned initially. The system
should allow future permission-based admin subroles without requiring a
redesign.

### 2.3 Confirmed business decisions

  -----------------------------------------------------------------------
  ID                      Decision                Current outcome
  ----------------------- ----------------------- -----------------------
  DEC-01                  Activity publishing     Vendor creates activity
                                                  → Admin approves →
                                                  activity becomes
                                                  visible to customers

  DEC-02                  Vendor catalogue        One vendor can create
                                                  multiple activities

  DEC-03                  Marketplace catalogue   Multiple vendors may
                                                  offer the same or
                                                  similar activity

  DEC-04                  Booking confirmation    Instant confirmation
                                                  after successful
                                                  payment verification
                                                  and capacity validation

  DEC-05                  Booking type            Both shared and private
                                                  bookings

  DEC-06                  Admin structure         One Admin initially;
                                                  future subroles may be
                                                  added

  DEC-07                  Commission              Configurable by
                          configuration           category, vendor and
                                                  effective date

  DEC-08                  Stays                   Intended to be
                                                  included; stay-specific
                                                  booking model remains
                                                  to be defined

  DEC-09                  Launch geography        Alappuzha only
  -----------------------------------------------------------------------

### 2.4 Open decisions --- do not treat as final requirements

  -----------------------------------------------------------------------
  ID                      Topic                   Current position /
                                                  action
  ----------------------- ----------------------- -----------------------
  OPEN-01                 Advance payment         Configurable approach
                                                  preferred. Decide
                                                  whether Admin sets a
                                                  platform range and
                                                  vendors choose within
                                                  it

  OPEN-02                 Vendor settlement       Split settlement is
                                                  preferred, but provider
                                                  eligibility and
                                                  affiliate payout
                                                  treatment need
                                                  confirmation

  OPEN-03                 Affiliate eligibility   Potential partners
                                                  include hotels,
                                                  hostels, cafes, travel
                                                  agencies and local
                                                  partners; research and
                                                  approve categories

  OPEN-04                 Stay booking model      Decide between
                                                  inventory-based room
                                                  booking and
                                                  enquiry-only / phased
                                                  implementation

  OPEN-05                 Cancellation policy     BRD policy is proposed
                                                  and requires
                                                  business/legal approval

  OPEN-06                 Legal/compliance        Confirm operator
                                                  licensing,
                                                  vessel/activity rules,
                                                  insurance, liability,
                                                  GST/TCS/TDS, DPDP,
                                                  minors and safety
                                                  requirements

  OPEN-07                 Payment provider        Razorpay is the
                                                  proposed Phase 1
                                                  provider; confirm
                                                  commercial terms,
                                                  international-card
                                                  support and Route
                                                  eligibility

  OPEN-08                 Exact pricing model     Confirm pricing unit,
                                                  guest limits, duration,
                                                  shared/private price
                                                  rules and balance
                                                  collection

  OPEN-09                 Affiliate commission    Confirm rate,
                                                  attribution window,
                                                  payout cycle, fraud
                                                  controls and invoicing

  OPEN-10                 Stay commissions and    Confirm separately from
                          taxes                   activity commissions
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 3. Recommended Technology Stack

The following is the proposed stack based on the product requirements
and the team's preferred Java/Spring Boot backend.

  -----------------------------------------------------------------------
  Layer                   Technology              Responsibility
  ----------------------- ----------------------- -----------------------
  Frontend framework      Next.js + React         Customer, Vendor and
                                                  Admin web applications

  Language                TypeScript              Frontend type safety

  Styling                 Tailwind CSS            Responsive styling

  UI components           shadcn/ui or Material   Reusable accessible
                          UI                      components; choose one
                                                  primary library

  Forms                   React Hook Form + Zod   Form state and
                                                  validation

  Server state            TanStack Query          API fetching, caching
                                                  and mutations

  Backend language        Java 17 or 21 LTS       Backend implementation;
                                                  select and standardize
                                                  one version

  Backend framework       Spring Boot 3.x         Versioned REST API and
                                                  business services

  Security                Spring Security         Authentication and
                                                  authorization

  Authentication token    JWT access token +      API session management
                          refresh-token strategy  

  Persistence             Spring Data JPA +       ORM and repository
                          Hibernate               layer

  Database                PostgreSQL              Primary transactional
                                                  database

  Cache / temporary       Redis                   Cache and temporary
  coordination                                    booking-hold
                                                  coordination

  DB migrations           Flyway                  Version-controlled
                                                  schema changes

  API documentation       OpenAPI / Swagger       API contract and
                                                  documentation

  Payments                Razorpay (proposed)     UPI/card payment
                                                  collection

  Notifications           WhatsApp Business Cloud Booking messages, OTP
                          API, email and SMS      and fallback
                          provider                notifications

  File storage            AWS S3 or compatible    Activity photos, vendor
                          object storage          documents and generated
                                                  files

  Maps                    Google Maps Platform    Boarding points and map
                          (proposed)              links

  QR                      Server-generated signed Ticket validation and
                          QR token                check-in

  Containerization        Docker                  Consistent build and
                                                  deployment

  Cloud                   AWS or another          Application hosting and
                          India-region provider   managed services

  CI/CD                   GitHub Actions or       Build, test and
                          Bitbucket Pipelines     deployment automation

  Backend tests           JUnit 5, Mockito,       Unit and integration
                          Testcontainers          tests

  Frontend tests          Playwright              End-to-end browser
                                                  testing

  API testing             Postman / automated API Contract and
                          tests                   integration checks

  Monitoring              CloudWatch or           Logs, metrics and
                          equivalent              alerts
  -----------------------------------------------------------------------

**Stack decisions still to finalize:** exact Java version, UI component
library, cloud provider/region, email/SMS provider, payment provider
commercial setup and CI/CD platform.

Avoid introducing Kubernetes, microservices or a message broker in the
first MVP unless a demonstrated operational need justifies them.

------------------------------------------------------------------------

## 4. High-Level Solution Architecture

### 4.1 Logical architecture

``` mermaid
flowchart TB
    C[Customer Web / PWA]
    V[Vendor Portal]
    A[Admin Portal]
    F[Affiliate Dashboard]

    C --> API[Spring Boot REST API /api/v1]
    V --> API
    A --> API
    F --> API

    API --> AUTH[Authentication & Authorization]
    API --> MOD[Modular Monolith Business Modules]

    MOD --> PG[(PostgreSQL)]
    MOD --> REDIS[(Redis)]
    MOD --> S3[Object Storage]

    MOD --> PAY[Razorpay / Payment Gateway]
    MOD --> MSG[WhatsApp / Email / SMS]
    MOD --> MAP[Maps API]

    PAY -->|Webhook| API
```

### 4.2 Application channels

**Customer web/PWA** - Browse and search activities. - Filter by hub,
category, date, slot and shared/private type. - View listing
information, availability, safety and cancellation terms. - Hold a slot,
pay and receive a ticket. - View bookings and tickets, including offline
ticket viewing where supported. - Cancel/reschedule under the published
policy. - Review only completed bookings.

**Vendor portal** - Register and submit business information and
verification documents. - Create and edit activities. - Submit
activities for Admin approval. - Manage assets, capacity, slots,
availability and maintenance blocks. - View bookings and receive
alerts. - Scan QR tickets and record boarding once. - Record balance
collected at the venue and issue/trigger a receipt. - View payout ledger
and cancellation history.

**Admin portal** - Dashboard for bookings, gross booking value, take
rate, utilization, cancellations and failed notifications. - Vendor
verification, approval, suspension and document expiry monitoring. -
Activity review, approval, rejection and delisting. - Manage hubs,
categories and listings. - Manage bookings, cancellations, refunds and
disputes. - Configure commissions with effective dates and audit
history. - Manage affiliate partners, QR codes, attribution and
earnings. - Manage invoices, reconciliation and reports. - View audit
logs and platform configuration.

**Affiliate dashboard** - View own QR codes and referral links. - View
scans and attributed bookings. - View earnings and payout status. - No
access to customer payment credentials or other affiliates' data.

### 4.3 Backend architecture --- modular monolith

All modules are deployed as one Spring Boot application initially.
Modules have clear responsibilities and communicate through service
interfaces/domain events rather than directly accessing one another's
repositories.

  -----------------------------------------------------------------------
  Module                              Responsibilities
  ----------------------------------- -----------------------------------
  identity                            Login, OTP integration, users,
                                      roles, permissions, refresh tokens

  customer                            Customer profile, contact details
                                      and consent

  vendor                              Vendor profile, onboarding,
                                      documents, verification and status

  catalogue                           Hubs, categories, activities,
                                      images, descriptions and
                                      publication

  inventory                           Assets, capacity, slots,
                                      availability and maintenance blocks

  booking                             Holds, booking lifecycle, guest
                                      details, cancellation and
                                      rescheduling

  payment                             Payment orders, gateway references,
                                      webhook processing, refunds

  pricing                             Activity price rules,
                                      advance/balance rules and price
                                      snapshots

  commission                          Commission rules, calculation and
                                      booking-level snapshots

  settlement                          Vendor ledger, collections, payouts
                                      and reconciliation

  affiliate                           Affiliate profiles, QR codes,
                                      referral attribution and earnings

  ticketing                           QR token generation, signature
                                      validation and check-in

  notification                        WhatsApp, email, SMS, templates,
                                      delivery status and retries

  review                              Ratings and reviews after completed
                                      bookings

  stay                                Accommodation-specific inventory
                                      and booking rules, once confirmed

  enquiry                             Custom trip enquiries and lead
                                      tracking

  reporting                           Operational and financial reports

  audit                               Administrative and sensitive
                                      business action history
  -----------------------------------------------------------------------

### 4.4 Suggested backend package structure

``` text
com.oxp
├── OxpApplication.java
├── common
│   ├── config
│   ├── exception
│   ├── response
│   ├── security
│   ├── audit
│   └── util
├── identity
│   ├── controller
│   ├── service
│   ├── repository
│   ├── entity
│   └── dto
├── vendor
├── catalogue
├── inventory
├── booking
├── payment
├── pricing
├── commission
├── settlement
├── affiliate
├── ticketing
├── notification
├── review
├── stay
├── enquiry
└── reporting
```

Each business module should own its entities, repositories, services,
DTOs and controllers. Avoid a single giant `common` package containing
business logic.

### 4.5 Suggested frontend structure

A single Next.js codebase can host separate route groups and layouts
initially.

``` text
src/
├── app/
│   ├── (customer)/
│   │   ├── page.tsx
│   │   ├── activities/
│   │   ├── stays/
│   │   ├── checkout/
│   │   └── my-bookings/
│   ├── vendor/
│   │   ├── dashboard/
│   │   ├── activities/
│   │   ├── assets/
│   │   ├── availability/
│   │   ├── bookings/
│   │   └── payouts/
│   ├── admin/
│   │   ├── dashboard/
│   │   ├── vendors/
│   │   ├── activity-approvals/
│   │   ├── bookings/
│   │   ├── payments/
│   │   ├── commissions/
│   │   ├── affiliates/
│   │   └── reports/
│   └── affiliate/
│       ├── dashboard/
│       ├── referrals/
│       └── earnings/
├── components/
├── features/
│   ├── activities/
│   ├── booking/
│   ├── vendor/
│   └── payments/
├── lib/
│   ├── api/
│   ├── auth/
│   └── validation/
├── hooks/
├── types/
└── styles/
```

Use shared UI components and API types, but enforce role and ownership
checks in Spring Boot. Hiding a menu item in Next.js is not
authorization.

------------------------------------------------------------------------

## 5. Key End-to-End Workflows

### 5.1 Vendor onboarding and activity approval

``` mermaid
flowchart TD
    A[Vendor registers] --> B[Submits profile, bank and compliance documents]
    B --> C[Admin reviews vendor]
    C -->|Reject| D[Vendor receives reason and corrects details]
    D --> C
    C -->|Approve| E[Vendor becomes approved]
    E --> F[Vendor creates activity]
    F --> G[Activity status: Pending Review]
    G --> H[Admin reviews activity]
    H -->|Reject| I[Vendor receives reason and edits]
    I --> G
    H -->|Approve| J[Activity published]
    J --> K[Customer can discover and book]
```

Rules: - Only approved vendors can submit activities for publication. -
Newly created activities are not visible to customers until approved. -
Admin can reject with a reason. - Material edits to published activities
should be defined as either immediately visible or requiring reapproval.
Recommended: changes to price, safety, inclusions, capacity or location
require review; minor text corrections may not. - Suspended vendors and
expired mandatory documents must prevent affected listings from
accepting new bookings. - Admin can unpublish an activity at any time,
with an audit record.

### 5.2 Customer booking and payment

``` mermaid
sequenceDiagram
    participant Customer
    participant API as Spring Boot API
    participant DB as PostgreSQL
    participant Gateway as Payment Gateway
    participant Vendor

    Customer->>API: Select activity, slot and guest count
    API->>DB: Validate availability and create 10-minute hold
    DB-->>API: Hold created
    API-->>Customer: Checkout and payment details
    Customer->>Gateway: Complete payment
    Gateway->>API: Payment webhook
    API->>API: Verify signature and idempotency
    API->>DB: Transactionally revalidate capacity and confirm booking
    DB-->>API: Booking confirmed
    API-->>Customer: Booking confirmation and ticket
    API-->>Vendor: New booking notification
```

Business rules: 1. Customer selects an activity, slot, booking type and
guest count. 2. Backend validates the slot and creates a 10-minute hold.
3. Customer completes payment through the hosted gateway checkout. 4.
Backend verifies the gateway webhook signature. 5. Backend checks
webhook idempotency and payment state. 6. Backend confirms the booking
only if payment succeeds and capacity remains available. 7. Backend
generates a signed QR ticket and sends notifications. 8. If the hold
expires before payment arrives, the backend may reconfirm only if
capacity is still available; otherwise initiate a refund. 9. Duplicate
webhooks must not create duplicate bookings, tickets or payouts.

### 5.3 Shared and private inventory

-   **Shared booking:** consumes seats/units from the asset's slot
    capacity.
-   **Private booking:** consumes the entire asset for the slot.
-   One asset cannot be sold as both shared and private for the same
    slot.
-   Capacity must never be exceeded, even when two customers attempt to
    book the last available unit simultaneously.
-   A database transaction/constraint is the final guard. Redis may
    assist with coordination but is not the sole concurrency control.

### 5.4 Booking state model

  State       Meaning
  ----------- ------------------------------------------------
  HELD        Checkout inventory hold is active
  EXPIRED     Hold expired without successful confirmation
  CONFIRMED   Payment verified and capacity secured
  BOARDED     Vendor has scanned and accepted the ticket
  COMPLETED   Activity has ended
  CANCELLED   Booking cancelled by customer, vendor or Admin
  NO_SHOW     Customer did not attend, according to policy

Allowed transitions should be validated in the booking service. A ticket
may be boarded only once. Cancelled, expired, already-used or invalid
tickets must be rejected.

### 5.5 Payment, balance and settlement

-   Support UPI and card through a hosted payment page/checkout.
-   Support advance payment or full payment, subject to the final
    payment policy.
-   If a balance is collected at the venue, vendor records the
    collection and a receipt is created.
-   Freeze price, commission and applicable policy snapshots at
    payment/confirmation.
-   Keep gateway payments, refunds, cash balance collections,
    commissions and vendor payable amounts in a ledger.
-   Reconcile internal ledger totals against gateway settlement reports
    and recorded cash.
-   Split settlement is a preferred direction, not a confirmed
    implementation dependency. Confirm provider eligibility and
    legal/accounting treatment first.
-   The BRD indicates affiliate payout may need a separate invoiced
    payout rather than payment-gateway route splitting. Validate this
    with the payment provider and accountant.

### 5.6 QR ticket and check-in

-   QR should contain an opaque or signed token, not sensitive customer
    data.
-   Backend stores the ticket record and validates its status.
-   Scan operation must be atomic to prevent double boarding.
-   Store `checked_in_at`, `checked_in_by` and scan result.
-   Offline vendor check-in needs a carefully designed fallback and
    later synchronization; duplicate/offline conflicts must be handled
    explicitly.
-   Customer should be able to view an already-issued ticket offline
    where supported.

------------------------------------------------------------------------

## 6. Database Design

### 6.1 Database standards

-   Database: PostgreSQL.
-   Primary keys: UUID recommended for externally exposed business
    entities.
-   Use `created_at`, `updated_at` and, where relevant, `created_by`,
    `updated_by`.
-   Store timestamps as `TIMESTAMPTZ` in UTC; render in the relevant
    local timezone in the UI.
-   Store money as `NUMERIC(12,2)` or a suitable precision; never use
    floating-point for currency.
-   Store currency as ISO currency code (initially INR).
-   Use explicit status columns backed by enums or lookup tables; choose
    one consistent strategy.
-   Use foreign keys and database constraints for integrity.
-   Use soft deletion only where operational/legal requirements justify
    it; do not soft-delete financial records.
-   Store file object keys/URLs and metadata, not binary images, in the
    relational database.
-   Use Flyway migrations for every schema change.

### 6.2 Core entity relationship overview

``` mermaid
erDiagram
    USERS ||--o| CUSTOMER_PROFILES : has
    USERS ||--o| VENDOR_PROFILES : has
    USERS ||--o| AFFILIATE_PROFILES : has
    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : contains

    VENDOR_PROFILES ||--o{ ACTIVITIES : creates
    HUBS ||--o{ ACTIVITIES : contains
    CATEGORIES ||--o{ ACTIVITIES : classifies
    ACTIVITIES ||--o{ ACTIVITY_IMAGES : has
    ACTIVITIES ||--o{ ASSETS : uses
    ASSETS ||--o{ SLOTS : schedules
    SLOTS ||--o{ INVENTORY_HOLDS : held
    SLOTS ||--o{ BOOKINGS : booked

    CUSTOMER_PROFILES ||--o{ BOOKINGS : makes
    BOOKINGS ||--o{ BOOKING_GUESTS : includes
    BOOKINGS ||--o{ PAYMENTS : paid_by
    BOOKINGS ||--o{ TICKETS : issues
    BOOKINGS ||--o{ REFUNDS : may_have
    BOOKINGS ||--o| COMMISSION_ENTRIES : calculates
    VENDOR_PROFILES ||--o{ VENDOR_LEDGER_ENTRIES : receives

    AFFILIATE_PROFILES ||--o{ AFFILIATE_CODES : owns
    AFFILIATE_CODES ||--o{ AFFILIATE_ATTRIBUTIONS : tracks
    BOOKINGS ||--o| AFFILIATE_ATTRIBUTIONS : attributed
```

This is a logical starting point, not a final physical schema. Stay
inventory may require separate room, room-type and stay-booking tables.

### 6.3 Proposed tables

#### Identity and access

**users** - `id` UUID PK - `full_name` - `email` nullable, unique where
present - `phone` nullable, unique where present - `password_hash`
nullable if OTP-only login is used - `status` (ACTIVE, PENDING,
BLOCKED) - `email_verified_at` - `phone_verified_at` - `created_at`,
`updated_at`

**roles** - `id` UUID PK - `code` (CUSTOMER, VENDOR, ADMIN, AFFILIATE) -
`name` - `description`

**user_roles** - `user_id` FK → users - `role_id` FK → roles - Composite
unique key `(user_id, role_id)`

**refresh_tokens** (if using refresh tokens) - `id` UUID PK - `user_id`
FK - `token_hash` - `expires_at` - `revoked_at` - `created_at`

Authorization must also verify resource ownership, not only the user's
role.

#### Customer

**customer_profiles** - `id` UUID PK - `user_id` FK → users, unique -
`preferred_name` - `created_at`, `updated_at`

**customer_consents** - `id` UUID PK - `customer_id` FK -
`consent_type` - `policy_version` - `consented_at` - `withdrawn_at`

#### Vendor

**vendor_profiles** - `id` UUID PK - `user_id` FK → users -
`business_name` - `business_type` - `contact_name` - `contact_phone` -
`contact_email` - `address` - `hub_id` FK → hubs, if vendor is
associated with a primary hub - `verification_status` (PENDING,
APPROVED, REJECTED, SUSPENDED) - `approved_by` FK → users, nullable -
`approved_at` - `rejection_reason` - `created_at`, `updated_at`

**vendor_documents** - `id` UUID PK - `vendor_id` FK → vendor_profiles -
`document_type` - `file_key` - `document_number` nullable - `issued_at`
nullable - `expires_at` nullable - `verification_status` - `verified_by`
FK → users, nullable - `verified_at` nullable - `rejection_reason`
nullable

**vendor_bank_accounts** - `id` UUID PK - `vendor_id` FK -
`account_holder_name` - `bank_name` - `account_number_encrypted` (or
provider token; never store plaintext) - `ifsc_encrypted` or protected
representation - `verification_status` - `created_at`, `updated_at`

Access to bank data must be tightly restricted and audited.

#### Catalogue

**hubs** - `id` UUID PK - `name` - `slug` unique - `description` -
`city` - `state` - `country` - `latitude`, `longitude` - `status`

Initial active hub: Alappuzha.

**categories** - `id` UUID PK - `name` - `slug` unique - `description` -
`parent_id` FK → categories, nullable - `status`

Potential categories from the BRD include boats/shikaras, canoes/kayaks,
e-bike trails and village experiences. Confirm final category list.

**activities** - `id` UUID PK - `vendor_id` FK → vendor_profiles -
`hub_id` FK → hubs - `category_id` FK → categories - `title` - `slug` -
`short_description` - `description` - `duration_minutes` -
`boarding_point` - `latitude`, `longitude` - `inclusions` JSONB or
normalized child table - `exclusions` JSONB or normalized child table -
`safety_information` - `cancellation_policy_id` FK, nullable -
`publication_status` (DRAFT, PENDING_REVIEW, APPROVED, REJECTED,
UNPUBLISHED) - `approved_by` FK → users, nullable - `approved_at` -
`rejection_reason` - `published_at` - `created_at`, `updated_at`

Recommended unique constraint: `(vendor_id, slug)`.

**activity_images** - `id` UUID PK - `activity_id` FK - `file_key` -
`alt_text` - `display_order` - `created_at`

**activity_price_rules** - `id` UUID PK - `activity_id` FK -
`booking_type` (SHARED, PRIVATE) - `price_unit` (PER_PERSON, PER_ASSET,
PER_SLOT --- final unit must be confirmed) - `amount` - `currency` -
`valid_from` - `valid_to` nullable - `is_active`

Do not overwrite old prices used by existing bookings. Create a new
price rule/version for future bookings.

#### Assets and availability

**assets** - `id` UUID PK - `vendor_id` FK - `activity_id` FK -
`asset_name` - `asset_type` - `capacity` - `registration_or_asset_code`
nullable - `status` (ACTIVE, MAINTENANCE, INACTIVE) - `created_at`,
`updated_at`

Examples: a specific shikara, kayak, canoe or e-bike.

**slots** - `id` UUID PK - `asset_id` FK - `starts_at` TIMESTAMPTZ -
`ends_at` TIMESTAMPTZ - `capacity` - `shared_enabled` -
`private_enabled` - `status` (OPEN, BLOCKED, CLOSED) - `created_at`,
`updated_at`

Add a database rule to prevent overlapping active slots for the same
asset where the business model requires non-overlap. The exact
constraint/index strategy should be validated during physical design.

**maintenance_blocks** - `id` UUID PK - `asset_id` FK - `starts_at`,
`ends_at` - `reason` - `created_by` FK → users - `created_at`

#### Booking and inventory

**inventory_holds** - `id` UUID PK - `slot_id` FK - `customer_id` FK -
`booking_type` (SHARED, PRIVATE) - `quantity` - `status` (ACTIVE,
CONVERTED, EXPIRED, RELEASED) - `expires_at` - `created_at`

A hold expires after 10 minutes unless the business confirms a different
duration. Expiry should be enforced by backend logic and a scheduled
cleanup process; correctness must not depend only on cleanup timing.

**bookings** - `id` UUID PK - `booking_reference` unique,
customer-facing reference - `customer_id` FK - `vendor_id` FK -
`activity_id` FK - `slot_id` FK - `hold_id` FK, nullable -
`booking_type` (SHARED, PRIVATE) - `guest_count` - `quantity` -
`status` - `currency` - `gross_amount` - `advance_amount` -
`balance_amount` - `commission_amount_snapshot` -
`tax_amount_snapshot` - `policy_snapshot` JSONB - `price_snapshot`
JSONB - `affiliate_attribution_id` FK, nullable - `confirmed_at` -
`cancelled_at` - `cancellation_reason` - `created_at`, `updated_at`

The snapshot fields preserve what the customer agreed to at purchase
time. A later price or commission change must not silently alter an
existing booking.

**booking_guests** - `id` UUID PK - `booking_id` FK - `guest_name` -
`age_band` or required age field only if legally/business necessary -
`special_requirements` nullable

Collect only personal information necessary to operate the booking.

**cancellation_policies** - `id` UUID PK - `name` - `rules` JSONB -
`is_active` - `created_at`, `updated_at`

The cancellation policy must be versioned/snapshotted on each booking.

#### Payments and refunds

**payments** - `id` UUID PK - `booking_id` FK - `provider` -
`provider_order_id` - `provider_payment_id` nullable - `amount` -
`currency` - `status` (CREATED, PENDING, SUCCEEDED, FAILED, REFUNDED,
PARTIALLY_REFUNDED) - `idempotency_key` unique - `paid_at` nullable -
`created_at`, `updated_at`

**payment_webhook_events** - `id` UUID PK - `provider_event_id` unique -
`event_type` - `payload_reference` or securely stored minimal payload -
`signature_verified` - `processing_status` - `received_at` -
`processed_at` - `failure_reason`

Do not trust a browser redirect as proof of payment. Verify signed
provider callbacks/webhooks and, where needed, query the provider API.

**refunds** - `id` UUID PK - `booking_id` FK - `payment_id` FK -
`provider_refund_id` nullable - `amount` - `reason` - `status` -
`requested_by` FK → users, nullable - `processed_at` - `created_at`

#### Commission, vendor ledger and payout

**commission_rules** - `id` UUID PK - `category_id` FK, nullable -
`vendor_id` FK, nullable - `rate_percent` - `effective_from` -
`effective_to` nullable - `priority` or explicit precedence field -
`status` - `created_by` FK → users - `created_at`

Define precedence where category and vendor rules overlap. Recommended:
vendor-specific rule overrides category default; effective dates must
not overlap ambiguously.

**commission_entries** - `id` UUID PK - `booking_id` FK, unique -
`vendor_id` FK - `gross_amount` - `commission_rate_snapshot` -
`commission_amount` - `tax_amount` - `net_vendor_amount` - `status` -
`created_at`

**vendor_ledger_entries** - `id` UUID PK - `vendor_id` FK - `booking_id`
FK, nullable - `entry_type` (BOOKING_CREDIT, COMMISSION, TAX,
CASH_COLLECTED, REFUND, PAYOUT, ADJUSTMENT) - `debit_amount` -
`credit_amount` - `reference` - `description` - `created_at`

**vendor_payouts** - `id` UUID PK - `vendor_id` FK - `amount` -
`currency` - `provider_payout_reference` nullable - `status` -
`requested_at` - `processed_at` - `failure_reason`

Financial records should be append-only where practical. Corrections
should be represented by adjustment/reversal entries rather than
silently editing history.

#### Affiliate

**affiliate_profiles** - `id` UUID PK - `user_id` FK - `partner_type` -
`business_name` - `contact_details` - `status` (PENDING, APPROVED,
REJECTED, SUSPENDED) - `approved_by` FK → users, nullable -
`approved_at`

**affiliate_codes** - `id` UUID PK - `affiliate_id` FK - `code` unique -
`target_url` - `status` - `created_at`

**affiliate_scans** - `id` UUID PK - `affiliate_code_id` FK -
`session/reference identifier` (privacy-safe) - `scanned_at` -
`attribution_status`

Avoid collecting unnecessary device or location identifiers.

**affiliate_attributions** - `id` UUID PK - `affiliate_id` FK -
`affiliate_code_id` FK - `booking_id` FK, unique where one affiliate
attribution per booking is permitted - `attributed_at` -
`commission_rate_snapshot` - `commission_amount` - `status`

Affiliate attribution window, last-click/first-click policy and payout
rules remain to be finalized.

#### Ticketing, notifications, reviews and audit

**tickets** - `id` UUID PK - `booking_id` FK - `token_hash` or
signed-token reference - `status` (ACTIVE, USED, CANCELLED, EXPIRED) -
`issued_at` - `used_at` nullable - `checked_in_by` FK → users, nullable

**notification_logs** - `id` UUID PK - `booking_id` FK, nullable -
`recipient` - `channel` (WHATSAPP, EMAIL, SMS) - `template_code` -
`provider_message_id` - `status` - `attempt_count` - `sent_at` -
`failure_reason`

**reviews** - `id` UUID PK - `booking_id` FK, unique - `customer_id`
FK - `activity_id` FK - `rating` - `comment` - `status` - `created_at`

Enforce that only customers with completed bookings can submit a review.

**audit_logs** - `id` UUID PK - `actor_user_id` FK → users, nullable for
system actions - `action` - `entity_type` - `entity_id` - `before_data`
JSONB, where appropriate - `after_data` JSONB, where appropriate -
`ip_reference` where justified and lawfully retained - `created_at`

Do not place passwords, access tokens, full bank details or payment-card
data in audit logs.

#### Stays --- separate model required

The BRD identifies a mismatch between stay listings and activity/charter
booking logic. Do not force stays into the activity `assets` and `slots`
model without deciding the rules.

If inventory-based stay booking is approved, consider: - `properties` -
`room_types` - `rooms` or room inventory counts - `stay_rate_plans` -
`stay_availability` - `stay_bookings` - `stay_guests` -
`stay_booking_payments`

A stay booking generally needs check-in date, check-out date, room
count, room type, adults/children, occupancy rules and date-range
availability. If Phase 1 uses enquiry-only stays, implement
`stay_enquiries` instead and defer inventory booking.

------------------------------------------------------------------------

## 7. Important Database Constraints and Indexes

Recommended constraints to implement and test:

1.  Unique user email/phone where values are present.
2.  Unique booking reference.
3.  Unique provider event ID to prevent duplicate webhook processing.
4.  Unique payment idempotency key.
5.  Unique QR ticket token hash.
6.  Unique review per booking.
7.  Foreign keys for all core relationships.
8.  Positive capacity, quantity, price and monetary amounts.
9.  `ends_at > starts_at` for slots and maintenance blocks.
10. Valid effective date ranges for commission and price rules.
11. Prevent one asset from having conflicting shared and private
    allocation in the same slot.
12. Prevent confirmed inventory from exceeding capacity.
13. Ensure a ticket can transition to USED only once.
14. Prevent multiple active holds from consuming more than available
    inventory.

### 7.1 Overselling prevention

Use a transaction-based booking service. The exact SQL strategy will be
selected during implementation, but it must lock or atomically update
the relevant inventory row and verify remaining capacity before
confirming a booking.

Illustrative approach:

``` sql
BEGIN;

-- Lock the slot row while allocating capacity.
SELECT id, capacity
FROM slots
WHERE id = :slot_id
FOR UPDATE;

-- Recalculate confirmed and active-held inventory inside the transaction.
-- Validate shared/private exclusivity and available capacity.

-- Insert/convert hold and confirm booking only if validation passes.

COMMIT;
```

This is illustrative pseudocode, not a complete production query. The
implementation must account for hold expiry, private/shared exclusivity,
retries and concurrent transactions. Redis locks may support
coordination but cannot replace database integrity.

### 7.2 Suggested indexes

-   `activities(hub_id, category_id, publication_status)`
-   `activities(vendor_id, publication_status)`
-   `slots(asset_id, starts_at, ends_at, status)`
-   `bookings(customer_id, created_at DESC)`
-   `bookings(vendor_id, status, created_at DESC)`
-   `bookings(slot_id, status)`
-   `inventory_holds(slot_id, status, expires_at)`
-   `payments(provider_order_id)`
-   `payment_webhook_events(provider_event_id)`
-   `commission_rules(category_id, vendor_id, effective_from, effective_to)`
-   `affiliate_codes(code)`
-   `affiliate_attributions(affiliate_id, attributed_at)`
-   `notification_logs(status, created_at)`

Validate indexes against real query patterns and PostgreSQL query plans.

------------------------------------------------------------------------

## 8. API Architecture

### 8.1 API conventions

-   Base path: `/api/v1`
-   REST/JSON for application APIs.
-   Use DTOs; do not expose JPA entities directly.
-   Validate input at the API boundary and enforce business rules in
    services.
-   Use consistent error response format.
-   Use pagination, filtering and sorting for catalogue and admin lists.
-   Use idempotency keys for payment/booking operations where retries
    are possible.
-   Document endpoints using OpenAPI from the first sprint.
-   Secure all endpoints and verify ownership/permissions on the server.

### 8.2 Proposed endpoint groups

  ------------------------------------------------------------------------------------
  Module                              Example endpoints
  ----------------------------------- ------------------------------------------------
  Auth                                `POST /api/v1/auth/otp/request`,
                                      `POST /api/v1/auth/otp/verify`,
                                      `POST /api/v1/auth/refresh`

  Customer                            `GET /api/v1/customers/me`,
                                      `PATCH /api/v1/customers/me`

  Catalogue                           `GET /api/v1/activities`,
                                      `GET /api/v1/activities/{id}`,
                                      `GET /api/v1/hubs`

  Vendor                              `POST /api/v1/vendors/register`,
                                      `GET /api/v1/vendors/me`,
                                      `POST /api/v1/vendors/documents`

  Vendor activities                   `POST /api/v1/vendor/activities`,
                                      `PATCH /api/v1/vendor/activities/{id}`,
                                      `GET /api/v1/vendor/activities`

  Admin review                        `GET /api/v1/admin/activity-approvals`,
                                      `POST /api/v1/admin/activities/{id}/approve`,
                                      `POST /api/v1/admin/activities/{id}/reject`

  Inventory                           `GET /api/v1/activities/{id}/slots`,
                                      `POST /api/v1/vendor/assets`,
                                      `POST /api/v1/vendor/slots`

  Booking                             `POST /api/v1/bookings/holds`,
                                      `POST /api/v1/bookings`,
                                      `GET /api/v1/bookings/{reference}`

  Payment                             `POST /api/v1/payments/orders`,
                                      `POST /api/v1/webhooks/razorpay`

  Ticket                              `GET /api/v1/bookings/{reference}/ticket`,
                                      `POST /api/v1/vendor/tickets/scan`

  Cancellation                        `POST /api/v1/bookings/{reference}/cancel`,
                                      `POST /api/v1/bookings/{reference}/reschedule`

  Commission                          `GET /api/v1/admin/commission-rules`,
                                      `POST /api/v1/admin/commission-rules`

  Affiliate                           `GET /api/v1/affiliate/dashboard`,
                                      `POST /api/v1/admin/affiliates`,
                                      `POST /api/v1/admin/affiliate-codes`

  Reports                             `GET /api/v1/admin/reports/bookings`,
                                      `GET /api/v1/admin/reports/reconciliation`
  ------------------------------------------------------------------------------------

Endpoint names are illustrative and should be finalized in API design.

### 8.3 API security

-   Public endpoints only for public catalogue and explicitly public
    content.
-   OTP-based authentication for customers and vendors as required by
    the BRD.
-   Admin login must use stronger authentication, including second
    factor.
-   Enforce role-based authorization and vendor/customer ownership
    checks.
-   Rate-limit OTP, login, booking and webhook-related public endpoints.
-   Verify payment webhook signatures.
-   Use signed/opaque QR tokens and server-side validation.
-   Keep secrets in a managed secret store/environment configuration,
    never source control.
-   Use HTTPS throughout.
-   Never store card numbers or CVV; use hosted gateway payment
    collection.

------------------------------------------------------------------------

## 9. Non-Functional Requirements

The following targets are from the BRD and should be validated during
acceptance testing.

  -----------------------------------------------------------------------
  Area                                Requirement
  ----------------------------------- -----------------------------------
  Concurrency                         Zero confirmed bookings above
                                      slot/asset capacity

  API performance                     p95 API response under 500 ms
                                      (proposed target in BRD)

  Mobile performance                  Largest Contentful Paint under 2.5
                                      seconds on mobile 4G

  Availability                        99.5% monthly target

  Backups                             Daily backups with tested restore

  Security                            HTTPS, RBAC, hosted card entry,
                                      signed QR and audit logs

  Offline support                     Customer ticket view offline;
                                      vendor check-in fallback with later
                                      sync

  SEO                                 Server-side rendering and
                                      structured data for public listings

  Accessibility                       WCAG 2.1 AA target

  Language                            English at launch; Malayalam vendor
                                      portal

  API documentation                   OpenAPI maintained from the first
                                      sprint
  -----------------------------------------------------------------------

### 9.1 Observability

-   Structured application logs with correlation/request IDs.
-   Metrics for API latency, error rates, payment failures, booking
    failures and notification delivery.
-   Alerts for payment webhook failures, inventory conflicts, refund
    failures and settlement mismatches.
-   Do not log sensitive personal, authentication or financial data.

### 9.2 Backup and recovery

-   Automated database backups.
-   Define recovery point objective (RPO) and recovery time objective
    (RTO) with the business.
-   Test database restoration before launch and periodically thereafter.
-   Store uploaded files with appropriate backup/versioning and access
    controls.

------------------------------------------------------------------------

## 10. Security, Privacy and Compliance

The BRD identifies material legal and operational questions.
Architecture alone does not establish compliance. Obtain qualified
legal, accounting and payment-provider confirmation before launch.

Checklist: - Vendor/operator registration and activity-specific
licences. - Vessel registration/survey requirements where applicable. -
Insurance coverage and liability allocation. - Safety information, life
jackets, weather stop rules and incident reporting. - Guest waivers and
rules for minors. - GST registration, invoicing, TCS and any applicable
section 9(5) treatment. - TDS on vendor payments. - Payment settlement,
refunds and cash-balance accounting. - DPDP Act consent, retention,
deletion and data-subject processes. - Secure storage and restricted
access to vendor identity and bank documents. - Data retention and
deletion schedule. - Incident response and breach handling.

------------------------------------------------------------------------

## 11. Risks and Mitigations

  -----------------------------------------------------------------------
  Risk                                Proposed mitigation
  ----------------------------------- -----------------------------------
  Vendor fails to update availability Daily availability confirmation,
                                      one-tap block, conflict monitoring
                                      and clear vendor terms

  Vendor or guest bypasses platform   Transparent pricing, guest
                                      protection, payout terms and
                                      repeat-booking monitoring

  Monsoon/off-season demand           Weather cancellation policy and
                                      seasonal operations plan

  Safety incident                     Vendor verification, insurance,
                                      safety checks, automatic delisting
                                      for expired documents

  WhatsApp delivery failure           Email, SMS and in-app/on-screen
                                      ticket fallback

  Duplicate payment webhook           Unique provider event IDs and
                                      idempotent processing

  Overselling                         Transactional PostgreSQL allocation
                                      and concurrency tests

  Vendor document expiry              Expiry tracking and automatic
                                      listing restriction

  Settlement mismatch                 Append-only ledger and regular
                                      gateway/cash reconciliation
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 12. Implementation Sequence

### Phase 0 --- Close design and compliance decisions

-   Confirm advance-payment rules.
-   Confirm payment provider and settlement approach.
-   Finalize stay booking/enquiry model.
-   Finalize affiliate eligibility and commission/payout rules.
-   Confirm cancellation policy, pricing units and safety/legal
    requirements.
-   Approve data model, API contracts and UX flows.

### Phase 1 --- Platform foundation

-   Create Next.js applications/route groups.
-   Create Spring Boot modular monolith.
-   Configure PostgreSQL, Redis and Flyway.
-   Implement identity, roles, security and audit foundations.
-   Set up CI/CD, environments, logging and API documentation.

### Phase 2 --- Vendor and catalogue

-   Vendor registration and document submission.
-   Admin vendor verification.
-   Hub/category setup.
-   Activity creation and Admin approval workflow.
-   Activity images and public catalogue/search.

### Phase 3 --- Inventory, booking and payment

-   Assets, slots and maintenance blocks.
-   Shared/private inventory rules.
-   10-minute holds.
-   Booking lifecycle.
-   Payment order and webhook processing.
-   QR ticket generation and notification.
-   Cancellation/refund flow.

### Phase 4 --- Operations and financial controls

-   Vendor booking dashboard and QR check-in.
-   Balance collection and receipts.
-   Commission rules and snapshots.
-   Vendor ledger and payout/reconciliation.
-   Admin reporting and dispute operations.

### Phase 5 --- Affiliate and stays

-   Affiliate onboarding, QR codes and attribution.
-   Affiliate dashboard and approved payout process.
-   Implement the confirmed stay model.
-   Validate all reporting and financial reconciliation.

### Phase 6 --- Alappuzha pilot

-   Onboard a small group of verified vendors.
-   Test real booking and payment flows.
-   Run concurrency and refund tests.
-   Verify vendor check-in and settlement reconciliation.
-   Collect operational feedback before wider launch.

------------------------------------------------------------------------

## 13. Testing Strategy and Acceptance Criteria

### 13.1 Critical test scenarios

1.  Two customers attempt to book the last available seat
    simultaneously; only one may be confirmed.
2.  Two customers attempt to book the same asset privately in the same
    slot; only one may be confirmed.
3.  A shared booking and private booking cannot conflict for the same
    asset and slot.
4.  A hold expires after 10 minutes and inventory becomes available
    again.
5.  A payment webhook arrives after hold expiry; booking is reconfirmed
    only if capacity remains, otherwise refunded.
6.  Duplicate webhook events do not create duplicate bookings, tickets,
    commission entries or payouts.
7.  Invalid webhook signatures are rejected.
8.  A used, cancelled or invalid QR ticket is rejected.
9.  A QR ticket cannot be boarded twice.
10. A vendor cannot access another vendor's activities, assets, bookings
    or ledger.
11. A customer cannot access another customer's booking.
12. A pending/rejected activity is not visible in public catalogue
    results.
13. An expired required vendor document blocks affected listings
    according to policy.
14. Price and commission changes affect new bookings only; existing
    booking snapshots remain unchanged.
15. Vendor cash-balance collection is recorded and reconciled.
16. Gateway settlements, refunds, cash collections and vendor ledger
    totals reconcile.
17. Affiliate referral attribution is correctly linked to eligible
    bookings and payout calculations.
18. A failed WhatsApp message falls back to another available
    notification channel.

### 13.2 Definition of done for a feature

-   Business rules and acceptance criteria are documented.
-   API contract is documented.
-   Database migration is committed.
-   Backend authorization and validation are implemented.
-   Unit and integration tests pass.
-   Frontend validation and error states are implemented.
-   Loading, empty and failure states are handled.
-   Audit and observability requirements are addressed.
-   Relevant accessibility checks pass.
-   No sensitive data is exposed in logs or API responses.

------------------------------------------------------------------------

## 14. Decisions Required Before Development Estimates

The following items materially affect data modelling, integrations and
effort. They should be resolved before committing to delivery dates or
budget.

1.  Advance payment: platform-wide percentage, vendor choice within
    limits, or fully vendor-controlled.
2.  Payment gateway: confirm Razorpay account eligibility, fees,
    refunds, international cards and split settlement.
3.  Vendor settlement: gateway split or platform collection followed by
    payout.
4.  Affiliate settlement: commission percentage, attribution window and
    separate payout process.
5.  Stays: real-time room inventory booking or enquiry-only.
6.  Activity pricing: per person, per asset, per slot or another model.
7.  Shared/private capacity and pricing rules.
8.  Cancellation/refund policy and weather-related substitutions.
9.  Vendor document types and expiry rules by activity category.
10. Affiliate partner eligibility and onboarding requirements.
11. Legal, tax, insurance and safety approvals.
12. Exact hosting provider, deployment environment and operational
    ownership.

------------------------------------------------------------------------

## 15. Glossary

  -----------------------------------------------------------------------
  Term                                Meaning
  ----------------------------------- -----------------------------------
  Asset                               Physical unit used to deliver an
                                      activity, such as a boat, kayak or
                                      e-bike

  Slot                                A scheduled time window in which an
                                      asset can be booked

  Shared booking                      Customer reserves a number of
                                      seats/units within an asset's
                                      capacity

  Private booking                     Customer reserves the entire asset
                                      for a slot

  Hold                                Temporary reservation of inventory
                                      during checkout

  Booking snapshot                    Immutable copy of price, commission
                                      and policy terms agreed at booking
                                      time

  Webhook                             Server-to-server event notification
                                      from an external provider

  Idempotency                         Processing the same request/event
                                      repeatedly without duplicating its
                                      effect

  Affiliate attribution               Linking a booking to a partner
                                      referral code or link

  Modular monolith                    One deployable application
                                      organized into independently
                                      structured business modules
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 16. Source and Assumption Notes

This document is based on: - OXP Web Application --- Business
Requirements Document, dated 11 December 2026. - Business clarifications
recorded in the OXP architecture discussion.

Where the BRD and later business clarification differ, the latest
explicit business clarification is reflected and the difference is
called out. In particular: - The BRD listed Alappuzha and Kochi for the
initial scope; the latest decision here is **Alappuzha only**. - The BRD
discussed a vendor approval approach that differed from the latest
clarification; this document uses **Admin approval for each activity
before publication**. - The BRD's stay model is unresolved; inclusion is
intended, but the booking design remains open. - The BRD's payment,
cancellation, tax and settlement recommendations are not treated as
legally or commercially approved until confirmed.

**This is a proposed technical design, not a final implementation
contract.** Final schema, API contracts, provider integrations and
compliance controls must be reviewed and approved before production
development.
