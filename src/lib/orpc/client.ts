import { createORPCClient } from '@orpc/client'
import { RPCLink } from '@orpc/client/fetch'
import type { AppRouterClient } from '@/server/router'

declare global {
  // Installed by `src/lib/orpc/server-client.ts`, which only the server entry imports.
  var $orpcClient: AppRouterClient | undefined
}

/**
 * One `client` for both environments:
 *
 *   - On the server it is the router itself (`createRouterClient`), so a query
 *     prefetched in a route loader is a direct function call. template-tanstack
 *     instead points its RPCLink at `http://localhost:3000/api/orpc`, which
 *     makes every server-rendered query a loopback HTTP request and breaks on
 *     any runtime that isn't listening on localhost.
 *   - In the browser it is an RPC link to `/api/orpc`.
 */
export const client: AppRouterClient =
  globalThis.$orpcClient ??
  createORPCClient(
    new RPCLink({
      url: `${typeof window === 'undefined' ? '' : window.location.origin}/api/orpc`,
      fetch: (url, options) => fetch(url, { ...options, credentials: 'include' }),
    }),
  )
