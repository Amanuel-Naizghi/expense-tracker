import { supabase } from "../utils/supabase";
import type { Bill } from "../types/database.types";
import { calculateBillReserve } from '../utils/billReserve';

export interface BillPayment {
  bill_id: string;
  due_date: string;
  transaction_id: string;
}

// A bill is unpaid only when its currently due occurrence has no payment.
export function excludePaidOccurrences(bills: Bill[], payments: BillPayment[]): Bill[] {
  const paid = new Set(payments.map((payment) => `${payment.bill_id}:${payment.due_date}`));
  return bills.filter((bill) => !paid.has(`${bill.id}:${bill.next_due_date}`));
}

export async function getBillPayments(): Promise<BillPayment[]> {
  const { data, error } = await supabase.from('bill_payments').select('bill_id, due_date, transaction_id');
  if (error) throw error;
  return data ?? [];
}

// The planning module supplies the next payday; no dashboard 30-day cutoff is used.
export async function getUnpaidBillReserve(payday: string): Promise<{ total: number; count: number }> {
  const [bills, payments] = await Promise.all([getBills(), getBillPayments()]);
  return calculateBillReserve(bills, payments, payday);
}

export async function payBill(id: string, dueDate: string): Promise<void> {
  const { error } = await supabase.rpc('pay_bill', { p_bill_id: id, p_due_date: dueDate });
  if (error) throw error;
}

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

// The database locks the bill while checking whether its schedule can change.
export async function editBill(id: string, bill: Pick<Bill, 'name' | 'amount' | 'next_due_date' | 'repeat_interval'>): Promise<void> {
  const { error } = await supabase.rpc('edit_bill', {
    p_bill_id: id, p_name: bill.name, p_amount: bill.amount,
    p_due_date: bill.next_due_date, p_repeat_interval: bill.repeat_interval,
  });
  if (error) throw error;
}

// Delete a bill
export async function deleteBill(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_bill_with_expenses', { p_bill_id: id });
  if (error) throw error;
}

// Get upcoming bills within a date range
export async function getUpcomingBills(
  startDate: string,
  endDate: string
): Promise<Bill[]> {
  const [result, payments] = await Promise.all([supabase
    .from("bills")
    .select("*")
    .gte("next_due_date", startDate)
    .lte("next_due_date", endDate)
    .order("next_due_date", { ascending: true }), getBillPayments()]);

  if (result.error) throw result.error;

  return excludePaidOccurrences(result.data ?? [], payments);
}

// Get overdue bills based on their due date
export async function getOverdueBills(
  today: string
): Promise<Bill[]> {
  const [result, payments] = await Promise.all([supabase
    .from("bills")
    .select("*")
    .lt("next_due_date", today)
    .order("next_due_date", { ascending: true }), getBillPayments()]);

  if (result.error) throw result.error;

  return excludePaidOccurrences(result.data ?? [], payments);
}
