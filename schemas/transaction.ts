import { z } from 'zod';

// Form inputs remain strings until validation succeeds, including the CAD amount.
export const transactionSchema = z.object({
  type: z.enum(['expense', 'income']),
  amount: z.string().trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid amount with up to two decimal places.')
    .refine((value) => Number.isFinite(Number(value)) && Number(value) > 0, 'Amount must be greater than $0.00.'),
  category_id: z.string().trim().min(1, 'Select a category.'),
  // A date-only string avoids shifting the selected day across time zones.
  transaction_date: z.iso.date('Enter a valid date.'),
  note: z.string().trim(),
});

export type TransactionFormValues = z.input<typeof transactionSchema>;
