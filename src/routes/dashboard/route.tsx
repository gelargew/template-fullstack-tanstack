import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { SiteHeader } from '@/components/layout/site-header'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'

export const Route = createFileRoute('/dashboard')({
  /**
   * The guard. Runs on the server during SSR because the root route already
   * resolved `session` there, so an unauthenticated visitor gets a 302 and
   * never sees a frame of the dashboard.
   *
   * template-tanstack instead renders the whole dashboard and redirects from a
   * client `useEffect`, which flashes protected chrome before bouncing.
   */
  beforeLoad: ({ context, location }) => {
    if (!context.session) {
      throw redirect({ to: '/sign-in', search: { redirect: location.href } })
    }
    // Narrowed for every child route: `context.session` is non-null below here.
    return { session: context.session }
  },
  component: DashboardLayout,
})

function DashboardLayout() {
  const { session } = Route.useRouteContext()

  return (
    <SidebarProvider>
      <AppSidebar user={session.user} />
      <SidebarInset>
        <SiteHeader />
        <main id="main-content" className="flex flex-1 flex-col gap-6 p-4 md:p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
