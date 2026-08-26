import { createFileRoute, Link, Outlet, redirect } from '@tanstack/react-router'
import { ArrowLeftIcon, BoxIcon } from 'lucide-react'
import { z } from 'zod'
import { Aurora } from '@/components/marketing/aurora'
import { Reveal } from '@/components/motion/reveal'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { DEFAULT_AUTH_REDIRECT } from '@/features/auth/schema'
import { clientEnv } from '@/lib/env.public'

export const Route = createFileRoute('/(auth)')({
  // Declared on the layout rather than on `/sign-in` so this guard can read it,
  // and so `/sign-up` honours it too. Child routes inherit it.
  validateSearch: z.object({
    // Set by the dashboard guard so you land back where you were heading.
    // Relative paths only — an absolute URL here would be an open redirect.
    redirect: z
      .string()
      .refine((value) => value.startsWith('/') && !value.startsWith('//'))
      .optional()
      .catch(undefined),
  }),

  /**
   * The single place that decides where a signed-in visitor goes.
   *
   * Sign-in and sign-out revalidate the session and call `router.invalidate()`;
   * this guard then re-runs and performs the navigation. Doing it here rather
   * than with an imperative `navigate()` in the form means there is exactly one
   * navigation, so the two cannot race.
   */
  beforeLoad: ({ context, search }) => {
    if (!context.session) return
    throw search.redirect
      ? redirect({ href: search.redirect })
      : redirect({ to: DEFAULT_AUTH_REDIRECT })
  },
  component: AuthLayout,
})

function AuthLayout() {
  return (
    <div className="relative isolate flex min-h-svh flex-col overflow-hidden">
      <Aurora />

      <div className="relative flex items-center justify-between p-6">
        <Link
          to="/"
          className="group inline-flex items-center gap-2 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeftIcon className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
          Back
        </Link>
        <ThemeToggle />
      </div>

      <main
        id="main-content"
        className="relative flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-16"
      >
        <Reveal>
          <Link to="/" className="flex items-center gap-2.5 font-semibold">
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BoxIcon className="size-4.5" />
            </span>
            {clientEnv.VITE_APP_NAME}
          </Link>
        </Reveal>

        <Reveal delay={120} className="w-full max-w-sm">
          {/* The card is opaque so the aurora reads as atmosphere behind it
              rather than noise underneath the form fields. */}
          <div className="[&>*]:bg-card/95 [&>*]:shadow-xl [&>*]:backdrop-blur-sm">
            <Outlet />
          </div>
        </Reveal>
      </main>
    </div>
  )
}
