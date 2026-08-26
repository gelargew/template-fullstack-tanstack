import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { db, schema } from '@/db'
import { ROLES } from '@/db/schema/auth'
import { env } from '@/lib/env.server'

/**
 * Optional capabilities are assembled by small builders that return nothing
 * when the required env vars are absent. Adding a provider is one `.env` entry
 * away, and removing one never leaves a half-wired config behind.
 */
function buildSocialProviders() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = env
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return {}
  return {
    google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET },
  }
}

export const socialProviders = Object.keys(buildSocialProviders())

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.APP_URL,
  trustedOrigins: [env.APP_URL],
  basePath: '/api/auth',
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    // No email provider is wired in this template, so there is nowhere to send
    // a verification link. Turn this on once you add one.
    requireEmailVerification: false,
  },
  socialProviders: buildSocialProviders(),
  user: {
    additionalFields: {
      role: {
        type: ROLES as unknown as Array<string>,
        defaultValue: 'user',
        // Never client-writable: role changes go through the admin procedure.
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  // Stated explicitly rather than left to better-auth's production default, so
  // the limit is discoverable and tunable instead of a surprise 429 in staging.
  // In-memory, so it is per-instance: move to `secondaryStorage` if you scale out.
  rateLimit: {
    enabled: env.AUTH_RATE_LIMIT === 'on',
    window: 10,
    max: 100,
  },
  // Must stay last: it wraps the response to flush Set-Cookie through
  // TanStack Start's server context.
  plugins: [tanstackStartCookies()],
})

export type Auth = typeof auth
