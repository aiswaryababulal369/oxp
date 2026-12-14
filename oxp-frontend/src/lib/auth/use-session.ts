"use client";
import { useSyncExternalStore } from "react";
import { getSession, subscribeSession } from "./session";
import type { Session } from "../api/types";

/** Returns undefined during SSR/hydration, then the session (or null). */
export function useSession(): Session | null | undefined {
  return useSyncExternalStore(
    (cb) => {
      const off = subscribeSession(cb);
      return () => void off();
    },
    () => getSession(),
    () => undefined,
  );
}
