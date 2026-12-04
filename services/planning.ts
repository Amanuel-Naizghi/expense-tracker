import { supabase } from "../utils/supabase";
import type { Ledger, Plan, Settings } from "../utils/planning";

async function owner() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) throw Error("Sign in to use financial planning.");
  return data.session.user.id;
}

export async function loadSettings(): Promise<Settings> {
  const user = await owner();
  const [p, b] = await Promise.all([
    supabase
      .from("spend_plans")
      .select("opening,buffer,defaultBudget,start,payday")
      .eq("user_id", user)
      .maybeSingle(),
    supabase.from("spend_budgets").select("month,target").eq("user_id", user),
  ]);
  if (p.error || b.error) throw p.error ?? b.error;
  return {
    plan: p.data,
    budgets: Object.fromEntries(
      (b.data ?? []).map((row) => [row.month, row.target]),
    ),
  };
}

export async function savePlan(plan: Plan) {
  const { error } = await supabase
    .from("spend_plans")
    .upsert({ user_id: await owner(), ...plan });
  if (error) throw error;
}

export async function saveBudget(month: string, target: number) {
  const { error } = await supabase
    .from("spend_budgets")
    .upsert({ user_id: await owner(), month, target });
  if (error) throw error;
}

export async function loadLedger(): Promise<Ledger> {
  await owner();
  // A single user-scoped snapshot keeps a paid bill and its linked expense consistent.
  const { data, error } = await supabase.rpc("spend_planning_ledger");
  if (error) throw error;
  const validAmount = (v: unknown) =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
  if (
    !Array.isArray(data?.entries) ||
    !Array.isArray(data?.bills) ||
    !data.entries.every(
      (t: Ledger["entries"][number]) =>
        t &&
        ["expense", "income"].includes(t.kind) &&
        typeof t.date === "string" &&
        validAmount(t.amount),
    ) ||
    !data.bills.every(
      (b: Ledger["bills"][number]) =>
        b &&
        typeof b.paid === "boolean" &&
        typeof b.due === "string" &&
        validAmount(b.amount),
    )
  ) {
    throw Error("Invalid planning ledger response.");
  }
  return data;
}
