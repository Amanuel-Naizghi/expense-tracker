import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, processLock } from "@supabase/supabase-js";
import type { Ledger, Plan, Settings } from "../utils/planning";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: AsyncStorage,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          lock: processLock,
        },
      })
    : null;
export const localMode = !url && !key;
const prefix = "spendahead.planning.v1.";
const emptyLedger: Ledger = { entries: [], bills: [] };

async function owner() {
  if (!supabase) throw Error("Set both public Supabase environment variables.");
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (data.session) return data.session.user.id;
  const login = await supabase.auth.signInAnonymously();
  if (login.error || !login.data.user)
    throw login.error ?? Error("Sign-in failed.");
  return login.data.user.id;
}

export async function loadSettings(): Promise<Settings> {
  if (localMode) {
    const plan = await AsyncStorage.getItem(prefix + "plan");
    const keys = (await AsyncStorage.getAllKeys()).filter((k) =>
      k.startsWith(prefix + "budget."),
    );
    const budgets = Object.fromEntries(
      (await AsyncStorage.multiGet(keys)).map(([k, v]) => [
        k.slice(-7),
        Number(v),
      ]),
    );
    return { plan: plan ? JSON.parse(plan) : null, budgets };
  }
  const user = await owner();
  const [p, b] = await Promise.all([
    supabase!
      .from("spend_plans")
      .select("opening,buffer,defaultBudget,start,payday")
      .eq("user_id", user)
      .maybeSingle(),
    supabase!.from("spend_budgets").select("month,target").eq("user_id", user),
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
  if (localMode)
    return AsyncStorage.setItem(prefix + "plan", JSON.stringify(plan));
  const { error } = await supabase!
    .from("spend_plans")
    .upsert({ user_id: await owner(), ...plan });
  if (error) throw error;
}

export async function saveBudget(month: string, target: number) {
  if (localMode)
    return AsyncStorage.setItem(prefix + "budget." + month, String(target));
  const { error } = await supabase!
    .from("spend_budgets")
    .upsert({ user_id: await owner(), month, target });
  if (error) throw error;
}

export async function loadLedger(): Promise<Ledger> {
  if (localMode) return emptyLedger;
  await owner();
  // A single user-scoped snapshot keeps a paid bill and its linked expense consistent.
  const { data, error } = await supabase!.rpc("spend_planning_ledger");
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
