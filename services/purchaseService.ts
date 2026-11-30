import { supabase } from "../utils/supabase";
import type { PlannedPurchase } from "../types/database.types";

type PurchaseInput = Omit<PlannedPurchase, "id" | "user_id">;

// Get all planned purchases
export async function getPlannedPurchases(): Promise<PlannedPurchase[]> {
  const { data, error } = await supabase
    .from("planned_purchases")
    .select("*")
    .order("target_date", { ascending: true });

  if (error) throw error;

  return data ?? [];
}

// Get a single planned purchase
export async function getPurchaseById(
  id: string
): Promise<PlannedPurchase> {
  const { data, error } = await supabase
    .from("planned_purchases")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;

  return data;
}

// Add a planned purchase
export async function addPurchase(
  purchase: PurchaseInput
): Promise<PlannedPurchase> {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error("User is not authenticated");
  }

  if (!purchase.name.trim()) {
    throw new Error("Purchase name is required");
  }

  if (
    !Number.isFinite(purchase.estimated_amount) ||
    purchase.estimated_amount <= 0
  ) {
    throw new Error("Estimated amount must be greater than zero");
  }

  const { data, error } = await supabase
    .from("planned_purchases")
    .insert({
      ...purchase,
      name: purchase.name.trim(),
      user_id: authData.user.id,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Update a planned purchase
export async function updatePurchase(
  id: string,
  updates: Partial<PurchaseInput>
): Promise<PlannedPurchase> {
  if (updates.name !== undefined && !updates.name.trim()) {
    throw new Error("Purchase name is required");
  }

  if (
    updates.estimated_amount !== undefined &&
    (!Number.isFinite(updates.estimated_amount) ||
      updates.estimated_amount <= 0)
  ) {
    throw new Error("Estimated amount must be greater than zero");
  }

  const { data, error } = await supabase
    .from("planned_purchases")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Delete a planned purchase
export async function deletePurchase(
  id: string
): Promise<void> {
  const { data, error } = await supabase
    .from("planned_purchases")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw error;

  if (!data?.length) {
    throw new Error("Purchase not found or access denied");
  }
}

// Update purchase status
export async function updatePurchaseStatus(
  id: string,
  status: string
): Promise<PlannedPurchase> {
  return updatePurchase(id, { status });
}

// Filter purchases by status
export async function getPurchasesByStatus(
  status: string
): Promise<PlannedPurchase[]> {
  const { data, error } = await supabase
    .from("planned_purchases")
    .select("*")
    .eq("status", status)
    .order("target_date", { ascending: true });

  if (error) throw error;

  return data ?? [];
}