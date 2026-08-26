import { createServerFn } from '@tanstack/react-start'

/**
 * Which optional providers are actually configured. Lets the sign-in page hide
 * a "Continue with Google" button that would 500 without the env vars, instead
 * of shipping a broken button like a hardcoded list would.
 */
export const fetchAuthProviders = createServerFn({ method: 'GET' }).handler(async () => {
  const { socialProviders } = await import('@/lib/auth/auth')
  return { google: socialProviders.includes('google') }
})
