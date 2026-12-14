import { useMemo } from "react";
import { back, navigate, useLocationString } from "./router";

export function useRouter() {
  return useMemo(
    () => ({
      push: (h: string) => navigate(h),
      replace: (h: string) => navigate(h, true),
      back,
      forward: () => {},
      refresh: () => {},
      prefetch: () => {},
    }),
    [],
  );
}

export function usePathname() {
  return useLocationString().split("?")[0].replace(/\/$/, "") || "/";
}

export function useSearchParams() {
  const loc = useLocationString();
  return useMemo(() => new URLSearchParams(loc.split("?")[1] ?? ""), [loc]);
}

export function redirect(h: string): never {
  navigate(h, true);
  throw new Error("redirect");
}
