"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { homeFor } from "@/lib/auth/session";
import { useSession } from "@/lib/auth/use-session";
import { Spinner } from "@/components/ui";

/** Entry: signed-in users go to their role home; everyone else to the login page. */
export default function Home() {
  const session = useSession();
  const router = useRouter();
  useEffect(() => {
    if (session === undefined) return;
    router.replace(session ? homeFor(session.user) : "/login/");
  }, [session, router]);
  return <Spinner label="Opening OXP" />;
}
