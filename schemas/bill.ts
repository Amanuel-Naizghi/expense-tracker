import { z } from 'zod';

export const billSchema = z.object({
  name: z.string().trim().min(1, 'Enter a bill name.'),
  amount: z.string().trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter an amount with up to two decimal places.')
    .refine((value) => Number.isFinite(Number(value)) && Number(value) > 0, 'Amount must be greater than $0.00.'),
  next_due_date: z.iso.date('Enter a valid date in YYYY-MM-DD format.'),
  repeat_interval: z.enum(['once', 'weekly', 'monthly', 'yearly']),
});
