import { Badge } from "@/components/ui";

export function RefBadge({ s }: { s: string }) {
  const tone = s === "EARNED" ? "ok" : s === "PAID" ? "plum" : s === "PENDING" ? "warn" : "neutral";
  return <Badge tone={tone}>{s.toLowerCase().replace("_", " ")}</Badge>;
}
