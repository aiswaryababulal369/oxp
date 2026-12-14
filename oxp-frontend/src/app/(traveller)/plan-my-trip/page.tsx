"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "@/lib/auth/use-session";
import { Button, Callout, Card, Field, Input, PageHeader, Segmented, Textarea, cx } from "@/components/ui";

const INTERESTS = ["Backwaters", "Birdwatching", "Food trail", "Heritage walk", "Kayaking", "Ayurveda", "Kathakali show", "Beach"];

export default function PlanMyTripPage() {
  const session = useSession();
  const [type, setType] = useState<"CUSTOM_TRIP" | "STAY">("CUSTOM_TRIP");
  const [dates, setDates] = useState("");
  const [size, setSize] = useState(4);
  const [interests, setInterests] = useState<string[]>(["Backwaters"]);
  const [notes, setNotes] = useState("");
  const m = useMutation({ mutationFn: () => api.support.enquiry({ type, name: session?.user.name ?? "", phone: session?.user.phone ?? "", dates, groupSize: size, interests, notes }) });
  if (m.isSuccess)
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <Sparkles className="mx-auto size-10 text-marigold" />
        <h1 className="mt-3 text-3xl font-extrabold">We&apos;re on it</h1>
        <p className="mt-2 text-muted">A local trip planner will WhatsApp you within one working day with a plan and prices. Enquiry {m.data.id}.</p>
      </div>
    );
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Plan a custom trip" sub="Tell us what you'd like. A local planner builds a day plan, or finds a houseboat or homestay for you." />
      <Card className="space-y-5 p-6">
        <Segmented value={type} onChange={setType} options={[{ value: "CUSTOM_TRIP", label: "Custom day plan" }, { value: "STAY", label: "Houseboat or homestay" }]} />
        {type === "STAY" && <Callout tone="info">Stays are by enquiry in Phase 1. A planner confirms availability and price before you pay.</Callout>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="When?" hint="e.g. 20–22 Jan, flexible">{(id) => <Input id={id} value={dates} onChange={(e) => setDates(e.target.value)} />}</Field>
          <Field label="How many people?">{(id) => <Input id={id} type="number" min={1} max={40} value={size} onChange={(e) => setSize(Number(e.target.value))} />}</Field>
        </div>
        <div>
          <div className="text-[15px] font-semibold">What are you into?</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {INTERESTS.map((i) => (
              <button key={i} type="button" aria-pressed={interests.includes(i)} onClick={() => setInterests((x) => (x.includes(i) ? x.filter((y) => y !== i) : [...x, i]))} className={cx("min-h-10 rounded-full border px-4 text-sm font-semibold", interests.includes(i) ? "border-plum bg-plum text-white" : "border-line")}>
                {i}
              </button>
            ))}
          </div>
        </div>
        <Field label="Anything else?">{(id) => <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Travelling with grandparents, vegetarian food, need wheelchair access…" />}</Field>
        <Button size="lg" loading={m.isPending} disabled={!dates} onClick={() => m.mutate()}>Send enquiry</Button>
      </Card>
    </div>
  );
}
