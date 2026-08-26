import { createTanstackQueryUtils } from '@orpc/tanstack-query'
import { QueryClient } from '@tanstack/react-query'
import superjson from 'superjson'
import { client } from './client'

/**
 * Typed query/mutation option builders for every procedure, e.g.
 *   useQuery(orpc.product.list.queryOptions({ input: search }))
 *   useMutation(orpc.product.create.mutationOptions())
 */
export const orpc = createTanstackQueryUtils(client)

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        // Route loaders already fetch on navigation; refetching on every window
        // focus on top of that is just noise.
        refetchOnWindowFocus: false,
      },
      // superjson is what lets a `Date` column survive the SSR handoff as a Date
      // instead of arriving in the browser as a string.
      dehydrate: { serializeData: superjson.serialize },
      hydrate: { deserializeData: superjson.deserialize },
    },
  })
}
