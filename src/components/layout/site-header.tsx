import { Link, useLocation } from '@tanstack/react-router'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'

/**
 * Breadcrumbs derived from the pathname, so adding a route needs no change
 * here (template-nextjs hardcodes a `usePathname()` if-chain per page instead).
 */
export function SiteHeader() {
  const { pathname } = useLocation()

  const crumbs = pathname
    .split('/')
    .filter(Boolean)
    .map((segment, index, segments) => ({
      label: segment.replace(/-/g, ' '),
      href: `/${segments.slice(0, index + 1).join('/')}`,
      isLast: index === segments.length - 1,
    }))

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 h-4" />
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
        {crumbs.map((crumb) => (
          <span key={crumb.href} className="flex items-center gap-1.5">
            {crumb.isLast ? (
              <span aria-current="page" className="font-medium capitalize">
                {crumb.label}
              </span>
            ) : (
              <>
                <Link
                  to={crumb.href}
                  className="text-muted-foreground capitalize hover:text-foreground"
                >
                  {crumb.label}
                </Link>
                <span className="text-muted-foreground/50">/</span>
              </>
            )}
          </span>
        ))}
      </nav>
    </header>
  )
}
