# OXP frontend (client demo prototype)

Next.js App Router + TypeScript + Tailwind CSS prototype of **OXP**, the Kerala experience booking PWA
(shikaras, kayaks, e-bike tours, houseboat day cruises in Alappuzha and Kochi).

It follows the frontend section of *OXP Solution Architecture v0.2* (§3, §4.5), the screens and rules in
the *FRS*, and the "Kayal" design system from the UX design pack (plum `#3D0066`, marigold `#F2A900`,
vendor teal `#0B5C6B`, Plus Jakarta Sans + Noto Sans + Noto Sans Malayalam).

Everything runs on **mock data in the browser** until the client approves and the backend is built.
All data access goes through one typed API client, so the backend plugs in without rewriting the UI.

---

## Run it

Requires Node.js 20.9+ (tested on Node 22).

```bash
npm install
cp .env.example .env.local      # already defaults to mock mode
npm run dev                      # http://localhost:3000
```

Production build: `npm run build && npm start`.

### Demo accounts (mock mode only)

| Role | Email | Lands on |
| --- | --- | --- |
| OXP admin | `oxp.admin@gmail.com` | `/admin/dashboard` |
| Vendor (Punnamada Heritage Shikara) | `oxp.vendor@gmail.com` | `/vendor/today` |
| Traveller (Anand Krishnan) | `oxp.user@gmail.com` | `/explore` |
| Affiliate (Lakeview Homestay) | `oxp.affiliate@gmail.com` | `/partner` |

Password for all four: `oxptest@369`. The login page also shows one-tap demo account cards.

Each role is kept in its own area: opening another role's URL sends you back to your own home with a
notice. Use **Reset demo data** in the user menu to return to the starting state.

### Other scripts

| Script | What it does |
| --- | --- |
| `npm run export` | Static export to `out/` (mock mode). Host on any static server. |
| `npm run demo:html` | Single self-contained `demo-dist/oxp-demo.html` (in-memory routing) for sharing as a preview. |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint. |

---

## What's in the demo

**Traveller** (mobile-first): explore with hub and category filters, listing detail with date picker,
shared vs private, guests, live slot availability and the cheaper-mode hint (BR-02), 10-minute hold,
checkout with advance or full plan (BR-03) and a simulated Razorpay sheet, QR boarding pass that works
offline, My Trips (upcoming, past, cancelled), cancel with quote (BR-05), one free reschedule (BR-06),
weather-cancellation choice (free swap or 100% refund), review, help and tickets, privacy centre (DPDP
consents and requests), custom trip / stay enquiry.

**Vendor** (teal, English and Malayalam toggle): Today with confirm-the-day, live stats, alerts and slot
manifests (balance collected by cash or UPI, no-show, cancel slot with penalty warning); Scan with
accept / duplicate / reject results and offline queue + sync; calendar with block / reopen and confirm
ahead; ledger with commission, GST, TCS, TDS lines, holds and weekly payouts; assets, listings with price
change requests, documents with expiry, staff and lead devices, help.

**Admin** (all five staff sub-roles combined for the demo): KPI dashboard, live hub board (30 s refresh,
exceptions, incidents) with weather/safety stop preview and confirm, booking search, tickets and
disputes, verification queue, catalogue and commission rules, policies and config keys, gateway
reconciliation, maker-checker payout runs, exceptional refunds, tax reports, affiliates,
notifications with resend, staff and access (TOTP), privacy requests.

**Affiliate**: dashboard (scans, bookings, conversion, pending / earned / paid fees), masked referrals
and attribution disputes, printable standee QR codes, monthly statements with invoice upload, assisted
booking that sends the guest a payment link, profile.

Rules that are still proposals in BRD v2 are tagged in the UI with a dashed **Proposed · A-n** label.

---

## Code layout (architecture v0.2 §4.5)

```text
src/
├── app/
│   ├── login/                  sign-in + demo account cards
│   ├── (traveller)/            explore, x/[slug], checkout, trips, trips/view, help, privacy-centre, plan-my-trip
│   ├── vendor/                 today, scan, calendar, ledger, assets, listings, documents, staff, help, more
│   ├── admin/                  dashboard, verification, catalogue, policy, hubs/[hub]/live, bookings, tickets,
│   │                           finance/(reconciliation|payouts|refunds|tax), affiliates, notifications, users, privacy
│   └── partner/                dashboard, referrals, standees, statements, profile, assist
├── components/
│   ├── ui.tsx                  Kayal primitives (Button, Card, Badge, Modal, Tabs, Table, Toast…)
│   ├── shells/                 one shell per role area + user menu + demo banner
│   ├── role-guard.tsx          client-side area guard
│   └── listing-art.tsx         inline SVG illustrations (no remote images)
└── lib/
    ├── api/
    │   ├── types.ts            DTOs matching FRS §9 (camelCase, money in paise)
    │   ├── client.ts           OxpApi interface: the only thing the UI calls
    │   ├── http-adapter.ts     real backend: every method mapped to its /api/v1 endpoint
    │   ├── index.ts            picks the adapter from NEXT_PUBLIC_API_MODE
    │   └── mock/               mock adapter, Kerala seed data, rules, demo accounts
    ├── auth/                   session store + hook
    ├── format.ts               ₹ / IST date helpers
    └── i18n.ts                 en / ml catalogue for the vendor portal
```

Server state uses TanStack Query; forms validate with Zod; QR codes use `qrcode.react`; icons are Lucide.

---

## Plugging in the backend

1. Set `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL=https://api.oxp.in/api/v1` (or local).
2. `src/lib/api/http-adapter.ts` already maps each method to the FRS endpoint, sends `Authorization:
   Bearer`, `Idempotency-Key` on state-changing POSTs, `X-Device-Id`, and parses the FRS §14.1 error
   envelope into `ApiError`. Adjust paths there if the OpenAPI spec differs.
3. When springdoc publishes the OpenAPI 3.1 spec, generate types (for example with `openapi-typescript`)
   and replace `types.ts`, keeping the same names so pages compile unchanged.
4. Auth: replace the demo password sign-in with phone OTP (`/auth/otp`, `/auth/otp/verify`) for
   travellers, vendors and affiliates, and email + password + TOTP for staff. Keep the access token in
   memory and the refresh token in an httpOnly cookie; only `src/lib/auth/session.ts` changes.
5. Add a server-side check (Next.js proxy/middleware on the session cookie) in front of `/admin`,
   `/vendor` and `/partner`. The client `RoleGuard` is UX only; the API must enforce every rule.
6. Delete `src/lib/api/mock/demo-accounts.ts` and the demo account cards once real auth is live.

### Known prototype shortcuts

- Demo sign-in is email + password for all four roles, mock only. No real secrets anywhere.
- Ticket and checkout pages use `?ref=` / `?hold=` query params instead of `/trips/{ref}` and
  `/checkout/{holdId}` so the static demo can open records created at runtime. Switch back to dynamic
  segments when running on a Node server.
- Traveller pages require sign-in in the demo; in production Explore and listing pages are public (SSR).
- Service worker, IndexedDB offline cache, camera QR scanning, Razorpay Checkout, Google Maps and
  shadcn/ui are not wired yet; the UI shows where each goes.
- Malayalam strings are a draft and need native review.
