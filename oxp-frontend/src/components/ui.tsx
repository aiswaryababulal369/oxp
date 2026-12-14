"use client";
/**
 * Kayal UI primitives. Small, accessible, Tailwind-only.
 * (Architecture names shadcn/ui on Radix; these components keep the same API surface so they can
 * be swapped for shadcn equivalents later without touching pages.)
 */
import clsx from "clsx";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { X, CheckCircle2, AlertTriangle, Info, Loader2 } from "lucide-react";
import type { BookingState } from "@/lib/api/types";
import { STATE_LABEL } from "@/lib/format";

export const cx = clsx;

/* ---------- Button ---------- */
type Variant = "primary" | "secondary" | "ghost" | "danger" | "accent" | "teal" | "outline";
const VARIANT: Record<Variant, string> = {
  primary: "bg-plum text-white hover:bg-plum-hover",
  secondary: "bg-white text-plum border-2 border-plum hover:bg-plum-tint",
  outline: "bg-white text-ink border border-line hover:border-border",
  ghost: "bg-transparent text-plum hover:bg-plum-tint",
  danger: "bg-err text-white hover:brightness-110",
  accent: "bg-marigold text-ink hover:brightness-105",
  teal: "bg-teal text-white hover:brightness-110",
};
const SIZE = { sm: "min-h-9 px-3 text-sm rounded-lg", md: "min-h-11 px-4 text-[15px] rounded-xl", lg: "min-h-12 px-5 text-base rounded-xl" };

export function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZE; loading?: boolean }) {
  return (
    <button
      className={cx("inline-flex items-center justify-center gap-2 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", VARIANT[variant], SIZE[size], className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({ href, variant = "primary", size = "md", className, children }: { href: string; variant?: Variant; size?: keyof typeof SIZE; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={cx("inline-flex items-center justify-center gap-2 font-semibold transition", VARIANT[variant], SIZE[size], className)}>
      {children}
    </Link>
  );
}

/* ---------- Layout bits ---------- */
export function Card({ className, children, as: As = "section" }: { className?: string; children: ReactNode; as?: "section" | "div" | "article" }) {
  return <As className={cx("rounded-2xl border border-line bg-surface", className)}>{children}</As>;
}

export function CardHeader({ title, sub, action, className }: { title: ReactNode; sub?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4", className)}>
      <div>
        <h3 className="text-[17px] font-bold">{title}</h3>
        {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, sub, actions, eyebrow }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="mb-1 text-sm font-semibold text-muted">{eyebrow}</div>}
        <h1 className="text-2xl font-extrabold leading-tight sm:text-[28px]">{title}</h1>
        {sub && <p className="mt-1 max-w-2xl text-[15px] text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone = "plain", icon }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "plain" | "plum" | "teal" | "marigold"; icon?: ReactNode }) {
  const tones = { plain: "bg-surface", plum: "bg-plum text-white", teal: "bg-teal text-white", marigold: "bg-marigold text-ink" };
  return (
    <div className={cx("rounded-2xl border border-line p-4", tones[tone], tone !== "plain" && "border-transparent")}>
      <div className={cx("flex items-center gap-2 text-sm font-medium", tone === "plain" ? "text-muted" : "opacity-90")}>
        {icon}
        {label}
      </div>
      <div className="mt-1 font-display text-2xl font-extrabold tabular">{value}</div>
      {hint && <div className={cx("mt-0.5 text-[13px]", tone === "plain" ? "text-muted" : "opacity-85")}>{hint}</div>}
    </div>
  );
}

/* ---------- Badges ---------- */
type Tone = "neutral" | "ok" | "warn" | "err" | "plum" | "teal" | "marigold";
const TONE: Record<Tone, string> = {
  neutral: "bg-[#F0EDF3] text-muted",
  ok: "bg-ok-tint text-ok",
  warn: "bg-warn-tint text-warn",
  err: "bg-err-tint text-err",
  plum: "bg-plum-tint text-plum",
  teal: "bg-teal-tint text-teal",
  marigold: "bg-marigold text-ink",
};
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold", TONE[tone], className)}>{children}</span>;
}

const STATE_TONE: Record<BookingState, Tone> = {
  HELD: "neutral", PAYMENT_PENDING: "warn", EXPIRED: "neutral", CONFIRMED: "ok", RESCHEDULE_PENDING: "warn", VENDOR_CANCELLED: "err",
  CANCELLED: "neutral", REFUND_PENDING: "warn", REFUNDED: "neutral", BOARDED: "teal", NO_SHOW: "err", COMPLETED: "plum", DISPUTED: "err", SETTLED: "plum",
};
export function StateBadge({ state }: { state: BookingState }) {
  return <Badge tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Badge>;
}

/** Dashed tag for rules that are still proposals in the BRD (A-n). */
export function Proposed({ id }: { id: string }) {
  return (
    <span title="Proposed rule in BRD v2, awaiting client sign-off" className="ml-1 inline-flex items-center rounded-md border border-dashed border-warn px-1.5 py-px align-middle text-[12px] font-semibold text-warn">
      Proposed · {id}
    </span>
  );
}

/* ---------- Feedback ---------- */
export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-10 text-muted justify-center">
      <Loader2 className="size-5 animate-spin" aria-hidden /> {label}…
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-xl bg-line/60", className)} />;
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      {icon && <div className="text-plum">{icon}</div>}
      <div className="font-display text-lg font-bold">{title}</div>
      {body && <p className="max-w-md text-[15px] text-muted">{body}</p>}
      {action}
    </div>
  );
}

export function Callout({ tone = "info", title, children, className }: { tone?: "info" | "ok" | "warn" | "err"; title?: ReactNode; children?: ReactNode; className?: string }) {
  const map = {
    info: ["bg-teal-tint text-teal", Info],
    ok: ["bg-ok-tint text-ok", CheckCircle2],
    warn: ["bg-warn-tint text-warn", AlertTriangle],
    err: ["bg-err-tint text-err", AlertTriangle],
  } as const;
  const [cls, Icon] = map[tone];
  return (
    <div className={cx("flex gap-3 rounded-xl px-4 py-3", cls, className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="text-[15px] text-ink">
        {title && <div className="font-semibold">{title}</div>}
        {children}
      </div>
    </div>
  );
}

/* ---------- Form fields ---------- */
export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string; children: (id: string) => ReactNode; id?: string }) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fid} className="text-[15px] font-semibold">
        {label}
      </label>
      {children(fid)}
      {hint && !error && <p className="text-[13px] text-muted">{hint}</p>}
      {error && (
        <p className="text-[13px] font-medium text-err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const inputCls = "min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base outline-none transition focus:border-plum focus:ring-2 focus:ring-plum/20";
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input className={cx(inputCls, className)} {...p} />;
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select className={cx(inputCls, "pr-8", className)} {...p} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cx(inputCls, "min-h-24 py-2", className)} {...p} />;

export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-[15px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-plum" />
      <span>{children}</span>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; disabled?: boolean }[]; className?: string }) {
  return (
    <div role="radiogroup" className={cx("flex gap-1 rounded-xl bg-plum-tint p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cx("min-h-10 flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition disabled:opacity-40", value === o.value ? "bg-white text-plum shadow-sm" : "text-muted hover:text-plum")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="scroll-x mb-5 flex gap-1 border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cx("-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-[3px] px-3 text-[15px] font-semibold", value === t.value ? "border-plum text-plum" : "border-transparent text-muted hover:text-ink")}
        >
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-plum-tint px-2 text-[12px] text-plum">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    ref.current?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={cx("max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-surface shadow-2xl outline-none sm:rounded-3xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="grid size-10 place-items-center rounded-xl text-muted hover:bg-plum-tint" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-line bg-surface px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Toasts ---------- */
type ToastMsg = { id: number; text: string; tone: "ok" | "err" | "info" };
const ToastCtx = createContext<(text: string, tone?: ToastMsg["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastMsg[]>([]);
  const push = useCallback((text: string, tone: ToastMsg["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6">
        {items.map((t) => (
          <div key={t.id} className={cx("pointer-events-auto flex max-w-md items-center gap-2 rounded-xl px-4 py-3 text-[15px] font-medium text-white shadow-lg", t.tone === "err" ? "bg-err" : t.tone === "info" ? "bg-teal" : "bg-ink")}>
            {t.tone === "err" ? <AlertTriangle className="size-4" /> : <CheckCircle2 className="size-4 text-marigold" />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Table ---------- */
export function Table({ head, children, className }: { head: ReactNode[]; children: ReactNode; className?: string }) {
  return (
    <div className={cx("scroll-x", className)}>
      <table className="w-full min-w-[640px] border-collapse text-left text-[15px]">
        <thead>
          <tr className="border-b border-line text-[13px] font-semibold text-muted">
            {head.map((h, i) => (
              <th key={i} className="whitespace-nowrap px-4 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0 [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
    </div>
  );
}

/* ---------- Simple bar chart (HTML bars) ---------- */
export function Bars({ data, format, color = "bg-plum", height = 140 }: { data: { label: string; value: number; sub?: string }[]; format: (v: number) => string; color?: string; height?: number }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex items-end gap-1.5" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${d.label}: ${format(d.value)}`}>
          <div className="invisible text-[11px] font-semibold text-muted group-hover:visible tabular">{format(d.value)}</div>
          <div className={cx("w-full rounded-t-md", color, i === data.length - 1 ? "opacity-100" : "opacity-80")} style={{ height: `${(d.value / max) * 100}%`, minHeight: 2 }} />
          <div className="text-[11px] text-muted">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export function Progress({ value, max, className, color = "bg-plum" }: { value: number; max: number; className?: string; color?: string }) {
  return (
    <div className={cx("h-2 w-full overflow-hidden rounded-full bg-line", className)} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className={cx("h-full rounded-full", color)} style={{ width: `${Math.min(100, (value / Math.max(max, 1)) * 100)}%` }} />
    </div>
  );
}
