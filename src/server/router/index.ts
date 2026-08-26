import type { RouterClient } from '@orpc/server'
import { productRouter } from './product'
import { userRouter } from './user'

/**
 * The whole API surface. Two transports are mounted over it:
 *   - `/api/orpc/*` — RPC, used by the app itself (typed end to end)
 *   - `/api/v1/*`   — REST/OpenAPI, for external and mobile clients
 * and `/api/openapi` serves the generated spec for both.
 */
export const router = {
  product: productRouter,
  user: userRouter,
}

export type AppRouter = typeof router
export type AppRouterClient = RouterClient<AppRouter>
