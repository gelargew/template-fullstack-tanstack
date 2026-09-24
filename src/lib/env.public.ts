import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

/**
 * Safe to import anywhere — server or browser. Only `VITE_`-prefixed vars are
 * exposed to the client bundle.
 *
 * Deliberately NOT named `env.client.ts`: TanStack Start treats a `.client.ts`
 * suffix as client-only and replaces the module with a mock during SSR.
 */
export const clientEnv = createEnv({
  clientPrefix: 'VITE_',
  client: {
    VITE_APP_NAME: z.string().default('BCA Creative Studio'),
  },
  runtimeEnv: import.meta.env,
  emptyStringAsUndefined: true,
})
