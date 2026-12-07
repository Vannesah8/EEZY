export type Entry = {
  id: string;
  occurredAt: string; // ISO timestamp with timezone
  kind: "income" | "expense";
  amountCents: number; // Positive integer minor units
  label: string;
  paymentMethod?: "mpesa" | "cash" | "bank" | "other";
};
export type Period = "today" | "week" | "month" | "year" | "all";
const formatters = {
  day: new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }),
  month: new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit" }),
  year: new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric" }),
};
function localParts(iso: string) {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(new Date(iso));
  const v = (k: string) => p.find(x => x.type === k)?.value ?? "";
  return { year: Number(v("year")), month: Number(v("month")), day: Number(v("day")), weekday: v("weekday") };
}
function calendarDay(parts: ReturnType<typeof localParts>) {
  return Math.floor(Date.UTC(parts.year, parts.month - 1, parts.day) / 86_400_000);
}
export function inPeriod(iso: string, period: Period, nowIso: string) {
  if (period === "all") return true;
  const entry = localParts(iso), now = localParts(nowIso);
  if (period === "today") return calendarDay(entry) === calendarDay(now);
  if (period === "week") {
    const offset = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(now.weekday);
    const diff = calendarDay(entry) - calendarDay(now);
    return diff >= -offset && diff <= 6 - offset;
  }
  if (period === "month") return entry.year === now.year && entry.month === now.month;
  return entry.year === now.year;
}
export function summarize(entries: Entry[], period: Period, nowIso: string) {
  const selected = entries.filter(e => inPeriod(e.occurredAt, period, nowIso));
  const incomeCents = selected.filter(e => e.kind === "income").reduce((n,e) => n + e.amountCents,0);
  const expenseCents = selected.filter(e => e.kind === "expense").reduce((n,e) => n + e.amountCents,0);
  return { incomeCents, expenseCents, netCents: incomeCents - expenseCents, transactionCount: selected.length };
}
export function kes(cents: number) {
  return new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 2 }).format(cents/100);
}
export function monthKey(iso: string) { return formatters.month.format(new Date(iso)); }
export function groupMonthlyIncome(entries: Entry[]) {
  const totals = new Map<string,number>();
  for (const e of entries) if (e.kind === "income") totals.set(monthKey(e.occurredAt),(totals.get(monthKey(e.occurredAt)) || 0)+e.amountCents);
  return [...totals].sort(([a],[b]) => a.localeCompare(b)).slice(-6);
}
