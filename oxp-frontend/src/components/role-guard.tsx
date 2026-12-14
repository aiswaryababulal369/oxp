"use client";
/**
 * Client-side role guard for each role area. It keeps users in their own area.
 * This is UX only: the API (mock adapter now, Spring Security later) repeats every check.
 * With a real backend, add a server-side check (proxy / middleware on the session cookie) as well.
 */
import { useRouter, usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { RoleArea } from "@/lib/api/types";
import { areaForRoles, homeFor } from "@/lib/auth/session";
import { useSession } from "@/lib/auth/use-session";
import { Spinner } from "./ui";

export function RoleGuard({ area, children, allowAnonymous = false }: { area: RoleArea; children: ReactNode; allowAnonymous?: boolean }) {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const userArea = session ? areaForRoles(session.user.roles) : null;

  useEffect(() => {
    if (session === undefined) return;
    if (!session) {
      if (!allowAnonymous) router.replace(`/login/?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (userArea !== area) router.replace(`${homeFor(session.user)}?denied=${area}`);
  }, [session, userArea, area, allowAnonymous, router, pathname]);

  if (session === undefined) return <Spinner label="Checking your session" />;
  if (!session && !allowAnonymous) return <Spinner label="Redirecting to sign in" />;
  if (session && userArea !== area) return <Spinner label="Taking you to your own area" />;
  return <>{children}</>;
}
