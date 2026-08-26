import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, redirect, useRouterState } from '@tanstack/react-router'
import { UsersIcon } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/common/empty-state'
import { DataTable } from '@/components/data-table/data-table'
import { DataTablePagination } from '@/components/data-table/data-table-pagination'
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar'
import { PageHeader } from '@/components/layout/page-header'
import { ROLES } from '@/db/schema/auth'
import { USER_PAGE_SIZES, type UserSearch, userSearchSchema } from '@/features/users/search'
import { type UserRow, userColumns } from '@/features/users/user-columns'
import { UserEditDialog } from '@/features/users/user-edit-dialog'
import { applySearchPatch, toggleSort } from '@/lib/list-search'
import { orpc } from '@/lib/orpc/query'

export const Route = createFileRoute('/dashboard/users')({
  // A second gate purely for UX: `user.list` is an `adminProcedure`, so the data
  // is protected regardless of what the client does. This just turns a failed
  // request into a redirect.
  beforeLoad: ({ context }) => {
    if (context.session.user.role !== 'admin') throw redirect({ to: '/dashboard' })
  },
  validateSearch: userSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(orpc.user.list.queryOptions({ input: deps })),
  component: UsersPage,
})

const ROLE_OPTIONS = [
  { value: 'all', label: 'All roles' },
  ...ROLES.map((role) => ({ value: role, label: role[0].toUpperCase() + role.slice(1) })),
]

function UsersPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const { session } = Route.useRouteContext()

  const { data } = useSuspenseQuery(orpc.user.list.queryOptions({ input: search }))
  const isLoading = useRouterState({ select: (state) => state.isLoading })

  const [editing, setEditing] = useState<UserRow | undefined>(undefined)

  const patch = (next: Partial<UserSearch>) =>
    navigate({ search: (prev) => applySearchPatch(prev, next), replace: true })

  const hasFilters = search.q !== '' || search.role !== undefined

  return (
    <>
      <PageHeader
        title="Users"
        description="Admin only. The same table and search pattern as products, over the better-auth user table."
      />

      <div className="space-y-4">
        <DataTableToolbar
          search={search.q}
          onSearchChange={(q) => patch({ q })}
          searchPlaceholder="Search name or email…"
          hasActiveFilters={hasFilters}
          onClear={() => patch({ q: '', role: undefined })}
          filters={[
            {
              id: 'role',
              label: 'Role',
              value: search.role ?? 'all',
              options: ROLE_OPTIONS,
              onChange: (value) =>
                patch({ role: value === 'all' ? undefined : (value as UserSearch['role']) }),
            },
          ]}
        />

        <DataTable
          columns={userColumns({ onEdit: setEditing, currentUserId: session.user.id })}
          rows={data.data}
          sort={search.sort}
          dir={search.dir}
          onSort={(column) => patch(toggleSort(search, column))}
          isPending={isLoading}
          pageSize={search.pageSize}
          getRowId={(row) => row.id}
          empty={
            <EmptyState
              icon={UsersIcon}
              title="No users match those filters"
              description="Try a different search term or clear the filters."
            />
          }
        />

        <DataTablePagination
          pagination={data.pagination}
          pageSizes={USER_PAGE_SIZES}
          onPageChange={(page) => patch({ page })}
          onPageSizeChange={(pageSize) => patch({ pageSize })}
        />
      </div>

      <UserEditDialog user={editing} onClose={() => setEditing(undefined)} />
    </>
  )
}
