/**
 * Client-side session holder.
 * Prototype: keeps the (mock) access token and user in localStorage so the demo survives reloads.
 * Production (architecture v0.2 §3, §8.3): access JWT kept in memory only (15 min),
 * refresh token in an httpOnly cookie rotated by POST /auth/refresh. Swap the storage here only.
 */
import type { Role, RoleArea, Session, SessionUser } from "../api/types";

const KEY = "oxp.session.v1";
const DEVICE_KEY = "oxp.device.v1";
const listeners = new Set<() => void>();

function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

let cached: Session | null | undefined;

export function getSession(): Session | null {
  if (cached !== undefined) return cached;
  const raw = safeStorage()?.getItem(KEY);
  try {
    cached = raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    cached = null;
  }
  return cached;
}

export function setSession(s: Session | null) {
  cached = s;
  const st = safeStorage();
  if (st) {
    if (s) st.setItem(KEY, JSON.stringify(s));
    else st.removeItem(KEY);
  }
  listeners.forEach((l) => l());
}

export function subscribeSession(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getAccessToken = () => getSession()?.accessToken ?? null;
export const getCurrentUser = (): SessionUser | null => getSession()?.user ?? null;

export function getDeviceId(): string {
  const st = safeStorage();
  let id = st?.getItem(DEVICE_KEY);
  if (!id) {
    id = `dev_${Math.random().toString(36).slice(2, 8)}`;
    st?.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function areaForRoles(roles: Role[]): RoleArea {
  if (roles.some((r) => r.startsWith("STAFF_"))) return "admin";
  if (roles.some((r) => r.startsWith("VENDOR_"))) return "vendor";
  if (roles.includes("AFFILIATE")) return "partner";
  return "traveller";
}

export const HOME_BY_AREA: Record<RoleArea, string> = {
  admin: "/admin/dashboard",
  vendor: "/vendor/today",
  partner: "/partner",
  traveller: "/explore",
};

export const homeFor = (user: SessionUser) => HOME_BY_AREA[areaForRoles(user.roles)];
