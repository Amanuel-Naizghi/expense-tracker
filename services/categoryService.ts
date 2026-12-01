import { supabase } from "../utils/supabase";
import type { Category } from "../types/database.types";

// Get all categories belonging to the logged-in user
export async function getCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("name", { ascending: true });

  if (error) throw error;

  return data ?? [];
}

// Add a new category
export async function addCategory(name: string, categoryType: 'income' | 'expense' | 'both'): Promise<Category> {
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error("User is not authenticated");
  }

  if (!name.trim()) {
    throw new Error("Category name is required");
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({
      user_id: authData.user.id,
      name: name.trim(),
      category_type: categoryType,
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Update an existing category
export async function updateCategory(
  id: string,
  name: string
): Promise<Category> {
  if (!name.trim()) {
    throw new Error("Category name is required");
  }

  const { data, error } = await supabase
    .from("categories")
    .update({ name: name.trim() })
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Delete a category
export async function deleteCategory(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw error;

  if (!data?.length) {
    throw new Error("Category not found or access denied");
  }
}
