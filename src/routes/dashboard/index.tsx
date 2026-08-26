import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRightIcon, PackageIcon, UsersIcon } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export const Route = createFileRoute('/dashboard/')({
  component: DashboardOverview,
})

function DashboardOverview() {
  const { session } = Route.useRouteContext()

  return (
    <>
      <PageHeader
        title={`Welcome, ${session.user.name.split(' ')[0]}`}
        description="This overview is intentionally plain — replace it with whatever your product actually needs."
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PackageIcon className="size-4" />
              Products
            </CardTitle>
            <CardDescription>
              The reference CRUD slice: server-side search, sort and pagination driven entirely by
              the URL. Copy this pattern for your own resources.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="secondary" size="sm">
              <Link to="/dashboard/products">
                Open products <ArrowRightIcon className="size-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UsersIcon className="size-4" />
              Users
            </CardTitle>
            <CardDescription>
              {session.user.role === 'admin'
                ? 'Admin-only, enforced by an oRPC procedure rather than by hiding the link.'
                : 'Admin-only. Your role is "user", so this page is not available to you.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="secondary" size="sm" disabled={session.user.role !== 'admin'}>
              <Link to="/dashboard/users" disabled={session.user.role !== 'admin'}>
                Open users <ArrowRightIcon className="size-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  )
}
