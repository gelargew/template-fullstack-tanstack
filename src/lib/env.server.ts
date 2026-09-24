import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

/**
 * Server-only environment. The `.server.ts` suffix makes TanStack Start's import
 * protection fail the build if a client module ever imports it — use
 * `env.public.ts` for anything the browser needs.
 *
 * Every variable here must also appear in `.env.example`.
 */
export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    APP_URL: z.url().default('http://localhost:3000'),
    BETTER_AUTH_SECRET: z.string().min(16, 'Run: bunx @better-auth/cli secret'),

    GCS_BUCKET: z
      .string()
      .regex(/^[a-z0-9][a-z0-9._-]{1,220}[a-z0-9]$/)
      .optional(),
    GCS_PROJECT_ID: z.string().optional(),
    GCS_CREDENTIALS_JSON: z.string().optional(),
    GCS_CREDENTIALS_BASE64: z.string().optional(),

    OPENAI_API_KEY: z.string().optional(),
    OPENAI_TEXT_MODEL: z.string().default('gpt-6-luna'),
    OPENAI_IMAGE_MODEL: z.string().default('gpt-image-2.5-sunburst'),

    // Optional capability: set both to register the Google social provider.
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),

    // Auth endpoints are rate limited per IP in production. Set to `off` only
    // for load tests and the e2e suite, which drive many sign-ins from one
    // address. Never set this in a real deployment.
    AUTH_RATE_LIMIT: z.enum(['on', 'off']).default('on'),

    // Used by `bun run db:seed` only.
    SEED_ADMIN_EMAIL: z.email().default('admin@example.com'),
    SEED_ADMIN_PASSWORD: z.string().min(8).default('password1234'),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
})
