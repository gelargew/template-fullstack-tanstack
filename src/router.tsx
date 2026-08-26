import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { ErrorState } from '@/components/common/error-state'
import { NotFound } from '@/components/common/not-found'
import { PendingState } from '@/components/common/pending-state'
import { createQueryClient } from '@/lib/orpc/query'
import { routeTree } from './routeTree.gen'

export function getRouter() {
  const queryClient = createQueryClient()

  const router = createTanStackRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: 'intent',
    // Let TanStack Query own caching; the router shouldn't cache on top of it.
    defaultPreloadStaleTime: 0,
    // Cross-fades navigations via the View Transitions API where supported.
    // The animation itself is in styles.css and is disabled by
    // `prefers-reduced-motion`.
    defaultViewTransition: true,
    defaultPendingComponent: PendingState,
    defaultNotFoundComponent: NotFound,
    defaultErrorComponent: ErrorState,
  })

  // Dehydrates the query cache into the SSR payload and rehydrates it on the
  // client, so data fetched in a loader is not refetched on mount.
  setupRouterSsrQueryIntegration({ router, queryClient })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
