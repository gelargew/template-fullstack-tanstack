import { Link } from '@tanstack/react-router'
import { BoxIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { Button } from '@/components/ui/button'
import type { AppSession } from '@/lib/auth/session'
import { clientEnv } from '@/lib/env.public'
import { cn } from '@/lib/utils'

/**
 * Transparent over the hero, then settles into a blurred bar once you scroll —
 * so the nav never competes with the headline but is always reachable.
 */
export function LandingNav({ session }: { session: AppSession }) {
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    const onScroll = () => setSettled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-500',
        settled
          ? 'border-b border-border/60 bg-background/70 backdrop-blur-xl'
          : 'border-b border-transparent',
      )}
    >
      {/* `env(safe-area-inset-*)` keeps the nav clear of a notch in landscape. */}
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 ps-[max(1.5rem,env(safe-area-inset-left))] pe-[max(1.5rem,env(safe-area-inset-right))]">
        <Link
          to="/"
          className="group flex items-center gap-2.5 rounded-md font-semibold focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105">
            <BoxIcon className="size-4" />
          </span>
          {clientEnv.VITE_APP_NAME}
        </Link>

        <nav className="flex items-center gap-1.5">
          <ThemeToggle />
          {session ? (
            <Button asChild size="sm">
              <Link to="/dashboard" search={{ q: '', page: 1 }}>
                Dashboard
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild size="sm" variant="ghost">
                <Link to="/sign-in">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/sign-up">Get started</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
