import { createRouterClient } from '@orpc/server'
import { getRequest } from '@tanstack/react-start/server'
import { router } from '@/server/router'
import { createORPCContext } from './context'

/**
 * Server-only. Imported for its side effect by `src/server.ts` so that
 * `lib/orpc/client.ts` resolves to a direct in-process client during SSR.
 *
 * `context` is a function, so it is evaluated per call and picks up the current
 * request's cookies from TanStack Start's async request context.
 */
globalThis.$orpcClient = createRouterClient(router, {
  context: () => createORPCContext(getRequest().headers),
})
