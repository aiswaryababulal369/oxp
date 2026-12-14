/**
 * In-memory router used ONLY by the single-file demo build (artifact preview).
 * The real app uses Next.js App Router; these shims let the same pages run inside a sandboxed frame
 * where path-based navigation is not available.
 */
import { useSyncExternalStore } from "react";

const KEY = "oxp.demo.path";
let current = (() => {
  try {
    return sessionStorage.getItem(KEY) || "/";
  } catch {
    return "/";
  }
})();
const subs = new Set<() => void>();
const stack: string[] = [];

function normalise(href: string) {
  const [path, query = ""] = href.split("?");
  let p = path || "/";
  if (!p.startsWith("/")) p = "/" + p;
  if (!p.endsWith("/")) p += "/";
  return query ? `${p}?${query}` : p;
}

export function navigate(href: string, replace = false) {
  const next = normalise(href);
  if (!replace) stack.push(current);
  current = next;
  try {
    sessionStorage.setItem(KEY, current);
  } catch {}
  subs.forEach((s) => s());
  try {
    window.scrollTo(0, 0);
  } catch {}
}

export function back() {
  const prev = stack.pop();
  if (prev) navigate(prev, true);
}

export function useLocationString() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => current,
    () => current,
  );
}
