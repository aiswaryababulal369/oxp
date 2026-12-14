/**
 * Single-file demo entry: the same OXP pages and mock adapter, routed in memory.
 * Built by scripts/demo-artifact/build.mjs. Not used by the Next.js app.
 */
import { createRoot } from "react-dom/client";
import type { ComponentType, ReactNode } from "react";
import { Providers } from "@/components/providers";
import { useLocationString } from "./router";

import Home from "@/app/page";
import { LoginScreen } from "@/app/login/login-screen";
import TravellerLayout from "@/app/(traveller)/layout";
import Explore from "@/app/(traveller)/explore/page";
import { ListingDetailScreen } from "@/app/(traveller)/x/[slug]/listing-detail";
import { CheckoutScreen } from "@/app/(traveller)/checkout/checkout-screen";
import Trips from "@/app/(traveller)/trips/page";
import { TripDetail } from "@/app/(traveller)/trips/view/trip-detail";
import { HelpScreen } from "@/app/(traveller)/help/help-screen";
import PrivacyCentre from "@/app/(traveller)/privacy-centre/page";
import PlanMyTrip from "@/app/(traveller)/plan-my-trip/page";

import VendorLayout from "@/app/vendor/layout";
import VendorToday from "@/app/vendor/today/page";
import VendorScan from "@/app/vendor/scan/page";
import VendorCalendar from "@/app/vendor/calendar/page";
import VendorLedger from "@/app/vendor/ledger/page";
import VendorAssets from "@/app/vendor/assets/page";
import VendorListings from "@/app/vendor/listings/page";
import VendorDocuments from "@/app/vendor/documents/page";
import VendorStaff from "@/app/vendor/staff/page";
import VendorHelp from "@/app/vendor/help/page";
import VendorMore from "@/app/vendor/more/page";

import AdminLayout from "@/app/admin/layout";
import AdminDashboard from "@/app/admin/dashboard/page";
import AdminVerification from "@/app/admin/verification/page";
import AdminCatalogue from "@/app/admin/catalogue/page";
import AdminPolicy from "@/app/admin/policy/page";
import { LiveBoardScreen } from "@/app/admin/hubs/[hub]/live/live-board";
import AdminBookings from "@/app/admin/bookings/page";
import AdminTickets from "@/app/admin/tickets/page";
import AdminRecon from "@/app/admin/finance/reconciliation/page";
import AdminPayouts from "@/app/admin/finance/payouts/page";
import AdminRefunds from "@/app/admin/finance/refunds/page";
import AdminTax from "@/app/admin/finance/tax/page";
import AdminAffiliates from "@/app/admin/affiliates/page";
import AdminNotifications from "@/app/admin/notifications/page";
import AdminUsers from "@/app/admin/users/page";
import AdminPrivacy from "@/app/admin/privacy/page";

import PartnerLayout from "@/app/partner/layout";
import PartnerDashboard from "@/app/partner/page";
import PartnerReferrals from "@/app/partner/referrals/page";
import PartnerStandees from "@/app/partner/standees/page";
import PartnerStatements from "@/app/partner/statements/page";
import PartnerProfile from "@/app/partner/profile/page";
import PartnerAssist from "@/app/partner/assist/page";

type Route = [RegExp, (m: RegExpMatchArray) => ReactNode, ComponentType<{ children: ReactNode }> | null];
// eslint-disable-next-line react/display-name
const R = (C: ComponentType) => () => <C />;

const routes: Route[] = [
  [/^\/$/, R(Home), null],
  [/^\/login$/, R(LoginScreen), null],
  [/^\/explore$/, R(Explore), TravellerLayout],
  [/^\/x\/([^/]+)$/, (m) => <ListingDetailScreen slug={m[1]} />, TravellerLayout],
  [/^\/checkout$/, R(CheckoutScreen), TravellerLayout],
  [/^\/trips$/, R(Trips), TravellerLayout],
  [/^\/trips\/view$/, R(TripDetail), TravellerLayout],
  [/^\/help$/, R(HelpScreen), TravellerLayout],
  [/^\/privacy-centre$/, R(PrivacyCentre), TravellerLayout],
  [/^\/plan-my-trip$/, R(PlanMyTrip), TravellerLayout],
  [/^\/vendor(\/today)?$/, R(VendorToday), VendorLayout],
  [/^\/vendor\/scan$/, R(VendorScan), VendorLayout],
  [/^\/vendor\/calendar$/, R(VendorCalendar), VendorLayout],
  [/^\/vendor\/ledger$/, R(VendorLedger), VendorLayout],
  [/^\/vendor\/assets$/, R(VendorAssets), VendorLayout],
  [/^\/vendor\/listings$/, R(VendorListings), VendorLayout],
  [/^\/vendor\/documents$/, R(VendorDocuments), VendorLayout],
  [/^\/vendor\/staff$/, R(VendorStaff), VendorLayout],
  [/^\/vendor\/help$/, R(VendorHelp), VendorLayout],
  [/^\/vendor\/more$/, R(VendorMore), VendorLayout],
  [/^\/admin(\/dashboard)?$/, R(AdminDashboard), AdminLayout],
  [/^\/admin\/verification$/, R(AdminVerification), AdminLayout],
  [/^\/admin\/catalogue$/, R(AdminCatalogue), AdminLayout],
  [/^\/admin\/policy$/, R(AdminPolicy), AdminLayout],
  [/^\/admin\/hubs\/([^/]+)\/live$/, (m) => <LiveBoardScreen key={m[1]} hubId={m[1]} />, AdminLayout],
  [/^\/admin\/bookings$/, R(AdminBookings), AdminLayout],
  [/^\/admin\/tickets$/, R(AdminTickets), AdminLayout],
  [/^\/admin\/finance(\/payouts)?$/, R(AdminPayouts), AdminLayout],
  [/^\/admin\/finance\/reconciliation$/, R(AdminRecon), AdminLayout],
  [/^\/admin\/finance\/refunds$/, R(AdminRefunds), AdminLayout],
  [/^\/admin\/finance\/tax$/, R(AdminTax), AdminLayout],
  [/^\/admin\/affiliates$/, R(AdminAffiliates), AdminLayout],
  [/^\/admin\/notifications$/, R(AdminNotifications), AdminLayout],
  [/^\/admin\/users$/, R(AdminUsers), AdminLayout],
  [/^\/admin\/privacy$/, R(AdminPrivacy), AdminLayout],
  [/^\/partner$/, R(PartnerDashboard), PartnerLayout],
  [/^\/partner\/referrals$/, R(PartnerReferrals), PartnerLayout],
  [/^\/partner\/standees$/, R(PartnerStandees), PartnerLayout],
  [/^\/partner\/statements$/, R(PartnerStatements), PartnerLayout],
  [/^\/partner\/profile$/, R(PartnerProfile), PartnerLayout],
  [/^\/partner\/assist$/, R(PartnerAssist), PartnerLayout],
];

function App() {
  const loc = useLocationString();
  const path = loc.split("?")[0].replace(/\/$/, "") || "/";
  for (const [re, render, Layout] of routes) {
    const m = path.match(re);
    if (m) return Layout ? <Layout key={Layout.name}>{render(m)}</Layout> : <>{render(m)}</>;
  }
  return <LoginScreen />;
}

createRoot(document.getElementById("root")!).render(
  <Providers>
    <App />
  </Providers>,
);
