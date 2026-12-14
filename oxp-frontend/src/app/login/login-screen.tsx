"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Eye, EyeOff, ShieldCheck, Ship, Store, UserRound, Handshake, ArrowRight } from "lucide-react";
import { api, API_MODE, ApiError } from "@/lib/api";
import { areaForRoles, homeFor, setSession } from "@/lib/auth/session";
import { useSession } from "@/lib/auth/use-session";
import { DEMO_ACCOUNTS } from "@/lib/api/mock/demo-accounts";
import { Button, Callout, Field, Input, cx } from "@/components/ui";
import { Logo } from "@/components/shells/logo";
import { ListingArt } from "@/components/listing-art";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const ICON = { admin: ShieldCheck, vendor: Store, traveller: UserRound, partner: Handshake } as const;

export function LoginScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (session) router.replace(homeFor(session.user));
  }, [session, router]);

  async function submit(e?: React.FormEvent, override?: { email: string; password: string }) {
    e?.preventDefault();
    const parsed = schema.safeParse(override ?? { email, password });
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ email: f.email?.[0], password: f.password?.[0] });
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const s = await api.auth.passwordLogin(parsed.data.email, parsed.data.password);
      setSession(s);
      const next = params.get("next");
      const area = areaForRoles(s.user.roles);
      router.replace(next && next.startsWith(`/${area === "traveller" ? "" : area}`) ? next : homeFor(s.user));
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : "Something went wrong. Please try again." });
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-plum text-white lg:flex lg:flex-col">
        <ListingArt category="SHIKARA" seed={3} className="absolute inset-0 h-full w-full opacity-30 mix-blend-luminosity" />
        <div className="relative flex flex-1 flex-col justify-between p-12">
          <Logo light size={34} />
          <div>
            <h1 className="max-w-md text-5xl font-extrabold leading-[1.05]">Kerala&apos;s backwaters, booked in a minute.</h1>
            <p className="mt-4 max-w-md text-lg text-white/85">Shikaras, kayaks, e-bike trails and houseboat day cruises from verified local operators in Alappuzha and Kochi.</p>
            <div className="mt-8 grid max-w-md grid-cols-3 gap-3 text-sm">
              {[["7", "experiences live"], ["6", "verified operators"], ["2", "hubs"]].map(([n, l]) => (
                <div key={l} className="rounded-2xl bg-white/10 p-3 backdrop-blur">
                  <div className="font-display text-2xl font-extrabold text-marigold">{n}</div>
                  <div className="text-white/80">{l}</div>
                </div>
              ))}
            </div>
          </div>
          <p className="text-sm text-white/70">ഒരു മിനിറ്റിൽ കേരളത്തിലെ കായൽ യാത്ര</p>
        </div>
      </aside>

      <main className="flex flex-col justify-center px-5 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo size={32} />
          </div>
          <h2 className="text-3xl font-extrabold">Sign in to OXP</h2>
          <p className="mt-1 text-[15px] text-muted">One sign-in for travellers, operators, partners and the OXP team. You land in your own area.</p>

          <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
            <Field label="Email" error={errors.email}>
              {(id) => <Input id={id} type="email" autoComplete="username" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />}
            </Field>
            <Field label="Password" error={errors.password}>
              {(id) => (
                <div className="relative">
                  <Input id={id} type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="pr-12" aria-invalid={!!errors.password} />
                  <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-plum" aria-label={show ? "Hide password" : "Show password"}>
                    {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
              )}
            </Field>
            {errors.form && <Callout tone="err">{errors.form}</Callout>}
            <Button type="submit" size="lg" loading={loading} className="mt-1 w-full">
              Sign in <ArrowRight className="size-4" />
            </Button>
            <p className="text-center text-[13px] text-muted">Staff sign-in adds an authenticator code. Travellers, vendors and partners use a phone OTP in production.</p>
          </form>

          {API_MODE === "mock" && (
            <section className="mt-10" aria-labelledby="demo-h">
              <div className="flex items-center gap-3">
                <h3 id="demo-h" className="text-[15px] font-bold">Demo accounts</h3>
                <span className="h-px flex-1 bg-line" />
              </div>
              <p className="mt-1 text-[13px] text-muted">
                Password for all four: <code className="rounded bg-plum-tint px-1.5 py-0.5 font-semibold text-plum">oxptest@369</code>. Tap one to sign in.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((a) => {
                  const area = areaForRoles(a.user.roles);
                  const Icon = ICON[area];
                  return (
                    <button
                      key={a.email}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setEmail(a.email);
                        setPassword("oxptest@369");
                        submit(undefined, { email: a.email, password: "oxptest@369" });
                      }}
                      className={cx("group flex items-start gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition hover:border-plum hover:shadow-sm")}
                    >
                      <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", area === "vendor" ? "bg-teal text-white" : area === "partner" ? "bg-marigold text-ink" : area === "admin" ? "bg-plum-deep text-white" : "bg-plum-tint text-plum")}>
                        <Icon className="size-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{a.label}</span>
                        <span className="block truncate text-[13px] text-muted">{a.email}</span>
                        <span className="block text-[12px] text-muted">{a.blurb}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
                <Ship className="size-3.5" /> Demo sign-in runs only on mock data and is removed when the backend goes live.
              </p>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
