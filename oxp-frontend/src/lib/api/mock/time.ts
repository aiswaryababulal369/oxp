/** IST date helpers so demo data is always relative to "today". */
const IST_OFFSET_MS = 5.5 * 3600 * 1000;

export function istToday(offsetDays = 0): string {
  const d = new Date(Date.now() + IST_OFFSET_MS + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

export function at(offsetDays: number, hhmm: string): string {
  return `${istToday(offsetDays)}T${hhmm}:00+05:30`;
}

export function addMinutes(iso: string, min: number): string {
  const d = new Date(new Date(iso).getTime() + min * 60000 + IST_OFFSET_MS);
  return d.toISOString().slice(0, 19) + "+05:30";
}

export function hoursUntil(iso: string): number {
  return (new Date(iso).getTime() - Date.now()) / 3600000;
}

export function nowIso(): string {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 19) + "+05:30";
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}
