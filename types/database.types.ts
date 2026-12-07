export interface Category {
  id: string;
  user_id: string;
  name: string;
  category_type: 'income' | 'expense' | 'both' | null;
}

export interface Transaction {
  id: string;
  user_id: string;
  category_id: string | null;
  type: string;
  amount: number;
  transaction_date: string;
  note: string | null;
}

export interface Bill {
  id: string;
  user_id: string;
  category_id: string | null;
  name: string;
  amount: number;
  next_due_date: string;
  repeat_interval: string;
}

export interface PlannedPurchase {
  id: string;
  user_id: string;
  category_id: string | null;
  name: string;
  estimated_amount: number;
  target_date: string | null;
  status: string;
}
