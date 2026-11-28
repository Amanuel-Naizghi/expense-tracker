export type Plan = {
  opening: number;
  buffer: number;
  defaultBudget: number;
  start: string;
  payday: string;
};
export type Entry = {
  date: string;
  amount: number;
  kind: "income" | "expense";
};
export type Bill = { due: string; amount: number; paid: boolean };
export type Ledger = { entries: Entry[]; bills: Bill[] };
export type Settings = { plan: Plan | null; budgets: Record<string, number> };

export const money = (cents: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(cents / 100);

export function cents(input: string) {
  const value = input.trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function localDate(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function day(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const ms = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(value)
    ? ms / 86400000
    : NaN;
}

export function dateError(start: string, payday: string, today: string) {
  if (!Number.isFinite(day(start)) || start > today)
    return "Enter a valid start date on or before today.";
  if (!Number.isFinite(day(payday)) || payday <= today)
    return "Enter a payday after today.";
  return "";
}

export function allowance(
  plan: Plan,
  ledger: Ledger,
  today: string,
  price = 0,
) {
  if (dateError(plan.start, plan.payday, today)) return null;
  const posted = ledger.entries
    .filter((t) => t.date >= plan.start && t.date <= today)
    .reduce(
      (sum, t) => sum + (t.kind === "income" ? t.amount : -t.amount),
      plan.opening,
    );
  const reserved = ledger.bills
    .filter((b) => !b.paid && b.due < plan.payday)
    .reduce((sum, b) => sum + b.amount, 0);
  const available = posted - reserved - plan.buffer - price;
  const days = day(plan.payday) - day(today);
  return {
    available,
    daily: Math.max(0, Math.floor(available / days)),
    days,
    reserved,
  };
}

export function monthlySpent(entries: Entry[], month: string, today: string) {
  return entries
    .filter(
      (t) =>
        t.kind === "expense" &&
        t.date.startsWith(month + "-") &&
        t.date <= today,
    )
    .reduce((sum, t) => sum + t.amount, 0);
}
