import { z } from 'zod';

const email = z.string().trim().email('Enter a valid email address.');
const password = z.string().min(1, 'Enter your password.');

// Sign-in accepts existing passwords; the minimum length applies to new accounts.
export const signInSchema = z.object({ email, password });
export const signUpSchema = z.object({
  email,
  password: password.min(6, 'Use at least 6 characters.'),
  confirmPassword: z.string(),
// Attach the cross-field error to the confirmation input.
}).refine((values) => values.password === values.confirmPassword, {
  path: ['confirmPassword'], message: 'Passwords do not match.',
});
