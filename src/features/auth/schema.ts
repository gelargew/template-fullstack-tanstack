import { z } from 'zod'

export const signInSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const signUpSchema = z.object({
  name: z.string().min(1, 'Name is required').max(120),
  email: z.email('Enter a valid email address'),
  // Must match `emailAndPassword.minPasswordLength` in lib/auth/auth.ts.
  password: z.string().min(8, 'Use at least 8 characters'),
})

export type SignInValues = z.infer<typeof signInSchema>
export type SignUpValues = z.infer<typeof signUpSchema>

/** Where to land after signing in, when no `?redirect=` was supplied. */
export const DEFAULT_AUTH_REDIRECT = '/dashboard' as const
