import { supabase } from "../utils/supabase";
import type { Bill } from "../types/database.types";

type BillInput = Omit<Bill, "id" | "user_id">;

// Get all bills
export async function getBills(): Promise<Bill[]> {
  const { data, error } = await supabase
    .from("bills")
    .select("*")
    .order("next_due_date", { ascending: true });

  if (error) throw error;

  return data ?? [];
}

// Get a single bill
export async function getBillById(id: string): Promise<Bill> {
  const { data, error } = await supabase
    .from("bills")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;

  return data;
}

// Add a new bill
export async function addBill(bill: BillInput): Promise<Bill> {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error("User is not authenticated");
  }

  if (!bill.name.trim()) {
    throw new Error("Bill name is required");
  }

  if (!Number.isFinite(bill.amount) || bill.amount <= 0) {
    throw new Error("Amount must be greater than zero");
  }

  const { data, error } = await supabase
    .from("bills")
    .insert({
      ...bill,
      name: bill.name.trim(),
      user_id: authData.user.id,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Update an existing bill
export async function updateBill(
  id: string,
  updates: Partial<BillInput>
): Promise<Bill> {
  if (updates.name !== undefined && !updates.name.trim()) {
    throw new Error("Bill name is required");
  }

  if (
    updates.amount !== undefined &&
    (!Number.isFinite(updates.amount) || updates.amount <= 0)
  ) {
    throw new Error("Amount must be greater than zero");
  }

  const { data, error } = await supabase
    .from("bills")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Delete a bill
export async function deleteBill(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("bills")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw error;

  if (!data?.length) {
    throw new Error("Bill not found or access denied");
  }
}

// Get upcoming bills within a date range
export async function getUpcomingBills(
  startDate: string,
  endDate: string
): Promise<Bill[]> {
  const { data, error } = await supabase
    .from("bills")
    .select("*")
    .gte("next_due_date", startDate)
    .lte("next_due_date", endDate)
    .order("next_due_date", { ascending: true });

  if (error) throw error;

  return data ?? [];
}

// Get overdue bills based on their due date
export async function getOverdueBills(
  today: string
): Promise<Bill[]> {
  const { data, error } = await supabase
    .from("bills")
    .select("*")
    .lt("next_due_date", today)
    .order("next_due_date", { ascending: true });

  if (error) throw error;

  return data ?? [];
}