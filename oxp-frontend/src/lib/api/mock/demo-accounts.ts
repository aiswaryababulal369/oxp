/**
 * DEMO ACCOUNTS: mock adapter only.
 * These exist so the client can click through each role area before the backend exists.
 * They are never sent anywhere, are not real credentials, and this file is only imported by
 * the mock adapter (NEXT_PUBLIC_API_MODE=mock). Delete it when the real auth service is live.
 */
import type { SessionUser } from "../types";

export const DEMO_PASSWORD = "oxptest@369";

export const DEMO_ACCOUNTS: { email: string; label: string; blurb: string; user: SessionUser }[] = [
  {
    email: "oxp.admin@gmail.com",
    label: "OXP Admin",
    blurb: "Super admin: hubs, verification, finance, payouts",
    user: {
      id: "usr_admin_meera",
      name: "Meera Nair",
      email: "oxp.admin@gmail.com",
      roles: ["STAFF_SUPER", "STAFF_HUBOPS", "STAFF_FINANCE", "STAFF_SUPPORT", "STAFF_VERIFY"],
      hubIds: ["hub_alp", "hub_cok"],
      locale: "en",
    },
  },
  {
    email: "oxp.vendor@gmail.com",
    label: "Vendor",
    blurb: "Punnamada Heritage Shikara, Alappuzha",
    user: {
      id: "usr_vendor_rajan",
      name: "Rajan Thomas",
      email: "oxp.vendor@gmail.com",
      phone: "+919847012345",
      roles: ["VENDOR_OWNER"],
      vendorId: "ven_punnamada",
      locale: "en",
    },
  },
  {
    email: "oxp.user@gmail.com",
    label: "Traveller",
    blurb: "Anand Krishnan, booking a Kerala weekend",
    user: {
      id: "usr_trav_anand",
      name: "Anand Krishnan",
      email: "oxp.user@gmail.com",
      phone: "+919847011223",
      roles: ["TRAVELLER"],
      locale: "en",
    },
  },
  {
    email: "oxp.affiliate@gmail.com",
    label: "Affiliate",
    blurb: "Lakeview Homestay, standee partner",
    user: {
      id: "usr_aff_priya",
      name: "Priya Joseph",
      email: "oxp.affiliate@gmail.com",
      phone: "+919895055667",
      roles: ["AFFILIATE"],
      affiliateId: "aff_lakeview",
      locale: "en",
    },
  },
];
