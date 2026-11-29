import { supabase } from "../utils/supabase";
import type { Transaction } from "../types/database.types";

type TransactionInput = Omit<Transaction, "id" | "user_id">;

// Get all transactions
export async function getTransactions(): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .order("transaction_date", { ascending: false });

  if (error) throw error;

  return data ?? [];
}

// Get a single transaction
export async function getTransactionById(
  id: string
): Promise<Transaction> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;

  return data;
}

// Add a new transaction
export async function addTransaction(
  transaction: TransactionInput
): Promise<Transaction> {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error("User is not authenticated");
  }

  if (!Number.isFinite(transaction.amount) || transaction.amount <= 0) {
    throw new Error("Amount must be greater than zero");
  }

  const { data, error } = await supabase
    .from("transactions")
    .insert({
      ...transaction,
      user_id: authData.user.id,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Update an existing transaction
export async function updateTransaction(
  id: string,
  updates: Partial<TransactionInput>
): Promise<Transaction> {
  if (
    updates.amount !== undefined &&
    (!Number.isFinite(updates.amount) || updates.amount <= 0)
  ) {
    throw new Error("Amount must be greater than zero");
  }

  const { data, error } = await supabase
    .from("transactions")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Delete a transaction
export async function deleteTransaction(
  id: string
): Promise<void> {
  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw error;

  if (!data?.length) {
    throw new Error("Transaction not found or access denied");
  }
}

// Get transactions within a date range
export async function getTransactionsByDateRange(
  startDate: string,
  endDate: string
): Promise<Transaction[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .gte("transaction_date", startDate)
    .lte("transaction_date", endDate)
    .order("transaction_date", { ascending: false });

  if (error) throw error;

  return data ?? [];
}