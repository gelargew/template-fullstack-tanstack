import { TanStackDevtools } from '@tanstack/react-devtools'
import type { QueryClient } from '@tanstack/react-query'
import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools'
import { createRootRouteWithContext, HeadContent, Scripts } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { SkipLink } from '@/components/common/skip-link'
import { ThemeProvider } from '@/components/theme/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { sessionQueryOptions } from '@/lib/auth/session'
import { clientEnv } from '@/lib/env.public'
import appCss from '@/styles.css?url'

/** What `getRouter()` provides. `session` is added below by `beforeLoad`. */
export type RouterContext = {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  // Resolved once per navigation, on the server during SSR, so child routes can
  // guard in their own `beforeLoad` without a client round-trip or a flash of
  // protected content.
  //
  // `fetchQuery`, not `ensureQueryData`: the latter returns whatever is cached
  // as long as it is not `undefined`, and a signed-out session is cached as
  // `null`. It would hand every guard a stale session for the life of the tab,
  // so signing in or out would not take effect until a full page reload.
  // `fetchQuery` honours `staleTime` — no request per navigation — but does
  // refetch once the query has been invalidated.
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQueryOptions())
    return { session }
  },
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: clientEnv.VITE_APP_NAME },
      {
        name: 'description',
        content:
          'Bring your ideas to life with BCA Creative Studio. Create, refine, and export beautifully consistent visuals in every size.',
      },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  shellComponent: RootDocument,
})

/**
 * Scroll reveals start hidden in CSS and are switched on by an
 * IntersectionObserver. Without JS that observer never runs, so reveal the lot.
 *
 * No `!important` needed: this <style> is unlayered, and unlayered rules beat
 * everything inside `@layer components`.
 */
const NO_JS_REVEAL = `[data-reveal],.reveal-word{opacity:1;translate:none;rotate:none;filter:none}`

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    // `suppressHydrationWarning` is required by next-themes, which writes the
    // theme class onto <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
        {/* Rendered here rather than via `head.meta` because HeadContent dedupes
            meta tags by `name`, which would drop one of the two schemes. Values
            match --background in styles.css. */}
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0a0a0a" />
        <noscript>
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a static, author-controlled stylesheet string — React cannot render raw CSS text into <style> otherwise */}
          <style dangerouslySetInnerHTML={{ __html: NO_JS_REVEAL }} />
        </noscript>
      </head>
      <body>
        <ThemeProvider>
          <SkipLink />
          {children}
          <Toaster />
        </ThemeProvider>
        {import.meta.env.DEV ? (
          <TanStackDevtools
            config={{ position: 'bottom-right' }}
            plugins={[
              { name: 'TanStack Router', render: <TanStackRouterDevtoolsPanel /> },
              { name: 'TanStack Query', render: <ReactQueryDevtoolsPanel /> },
            ]}
          />
        ) : null}
        <Scripts />
      </body>
    </html>
  )
}
