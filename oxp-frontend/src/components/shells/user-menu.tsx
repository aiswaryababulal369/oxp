"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LogOut, RotateCcw } from "lucide-react";
import { api, API_MODE } from "@/lib/api";
import { setSession } from "@/lib/auth/session";
import { useSession } from "@/lib/auth/use-session";
import { resetMockData } from "@/lib/api/mock/adapter";
import { cx, useToast } from "../ui";

export function UserMenu({ dark = false, roleLabel }: { dark?: boolean; roleLabel: string }) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  if (!session) return null;
  const initials = session.user.name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className={cx("flex min-h-11 items-center gap-2 rounded-xl px-2 text-left", dark ? "hover:bg-white/10" : "hover:bg-plum-tint")}>
        <span className="grid size-9 place-items-center rounded-full bg-marigold text-sm font-bold text-ink">{initials}</span>
        <span className="hidden leading-tight md:block">
          <span className={cx("block text-sm font-semibold", dark ? "text-white" : "text-ink")}>{session.user.name}</span>
          <span className={cx("block text-[12px]", dark ? "text-white/70" : "text-muted")}>{roleLabel}</span>
        </span>
        <ChevronDown className={cx("size-4", dark ? "text-white/70" : "text-muted")} />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-line bg-surface p-2 text-ink shadow-xl">
          <div className="px-3 py-2">
            <div className="font-semibold">{session.user.name}</div>
            <div className="text-[13px] text-muted">{session.user.email}</div>
          </div>
          {API_MODE === "mock" && (
            <button
              className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-[15px] hover:bg-plum-tint"
              onClick={() => {
                resetMockData();
                qc.invalidateQueries();
                toast("Demo data reset to the starting state", "info");
                setOpen(false);
              }}
            >
              <RotateCcw className="size-4" /> Reset demo data
            </button>
          )}
          <button
            className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-[15px] text-err hover:bg-err-tint"
            onClick={async () => {
              await api.auth.logout();
              setSession(null);
              qc.clear();
              router.replace("/login/");
            }}
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function DeniedNoticeInner() {
  const toast = useToast();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const denied = params.get("denied");
  useEffect(() => {
    if (denied) {
      toast(`Your account can't open the ${denied} area, so we brought you to yours.`, "info");
      router.replace(pathname);
    }
  }, [denied, toast, router, pathname]);
  return null;
}

/** Shows a toast when the role guard bounced the user out of another role's area. */
export function DeniedNotice() {
  return (
    <Suspense>
      <DeniedNoticeInner />
    </Suspense>
  );
}
