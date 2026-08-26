import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, useRouterState } from '@tanstack/react-router'
import { PackageIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { EmptyState } from '@/components/common/empty-state'
import { DataTable } from '@/components/data-table/data-table'
import { DataTablePagination } from '@/components/data-table/data-table-pagination'
import { DataTableToolbar } from '@/components/data-table/data-table-toolbar'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import type { Product } from '@/db/schema/products'
import { productColumns } from '@/features/products/product-columns'
import { ProductFormDialog } from '@/features/products/product-form-dialog'
import {
  PRODUCT_PAGE_SIZES,
  type ProductSearch,
  productSearchSchema,
} from '@/features/products/search'
import { applySearchPatch, fromBooleanFilter, toBooleanFilter, toggleSort } from '@/lib/list-search'
import { orpc } from '@/lib/orpc/query'

export const Route = createFileRoute('/dashboard/products')({
  // One zod schema validates the URL here and the procedure input on the server.
  validateSearch: productSearchSchema,
  // Re-run the loader whenever any search param changes.
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    // Prefetched during SSR through the in-process oRPC client, dehydrated into
    // the HTML, and rehydrated on the client — the first paint already has rows
    // and the browser makes no request for them.
    context.queryClient.ensureQueryData(orpc.product.list.queryOptions({ input: deps })),
  component: ProductsPage,
})

const ACTIVE_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
]

function ProductsPage() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  const queryClient = useQueryClient()

  // Reads the very query the loader already filled, so `data` is guaranteed and
  // nothing is refetched on mount.
  const { data } = useSuspenseQuery(orpc.product.list.queryOptions({ input: search }))

  // The router re-runs the loader on every search change; while it does, show
  // the skeleton rather than rows that no longer match the filters.
  const isLoading = useRouterState({ select: (state) => state.isLoading })

  const [editing, setEditing] = useState<Product | undefined>(undefined)
  const [formOpen, setFormOpen] = useState(false)
  const [deleting, setDeleting] = useState<Product | undefined>(undefined)

  /** Every list interaction funnels through here, so the URL is the only state. */
  const patch = (next: Partial<ProductSearch>) =>
    navigate({ search: (prev) => applySearchPatch(prev, next), replace: true })

  const remove = useMutation(
    orpc.product.remove.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: orpc.product.list.key() })
        toast.success('Product deleted')
        setDeleting(undefined)
      },
      onError: (error) => toast.error(error.message),
    }),
  )

  const columns = productColumns({
    onEdit: (product) => {
      setEditing(product)
      setFormOpen(true)
    },
    onDelete: setDeleting,
  })

  const hasFilters = search.q !== '' || search.active !== undefined

  return (
    <>
      <PageHeader
        title="Products"
        description="Search, sort and paging all live in the URL — copy this page as the pattern for your own resources."
      />

      <div className="space-y-4">
        <DataTableToolbar
          search={search.q}
          onSearchChange={(q) => patch({ q })}
          searchPlaceholder="Search name or SKU…"
          hasActiveFilters={hasFilters}
          onClear={() => patch({ q: '', active: undefined })}
          filters={[
            {
              id: 'active',
              label: 'Status',
              value: fromBooleanFilter(search.active),
              options: ACTIVE_OPTIONS,
              onChange: (value) => patch({ active: toBooleanFilter(value) }),
            },
          ]}
        >
          <Button
            onClick={() => {
              setEditing(undefined)
              setFormOpen(true)
            }}
          >
            <PlusIcon className="size-4" />
            New product
          </Button>
        </DataTableToolbar>

        <DataTable
          columns={columns}
          rows={data.data}
          sort={search.sort}
          dir={search.dir}
          onSort={(column) => patch(toggleSort(search, column))}
          isPending={isLoading}
          pageSize={search.pageSize}
          getRowId={(row) => row.id}
          empty={
            <EmptyState
              icon={PackageIcon}
              title={hasFilters ? 'No products match those filters' : 'No products yet'}
              description={
                hasFilters
                  ? 'Try a different search term or clear the filters.'
                  : 'Create your first product to see the table in action.'
              }
            />
          }
        />

        <DataTablePagination
          pagination={data.pagination}
          pageSizes={PRODUCT_PAGE_SIZES}
          onPageChange={(page) => patch({ page })}
          onPageSizeChange={(pageSize) => patch({ pageSize })}
        />
      </div>

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editing} />

      <ConfirmDialog
        open={deleting !== undefined}
        onOpenChange={(open) => !open && setDeleting(undefined)}
        title="Delete this product?"
        description={
          deleting ? (
            <>
              <strong>{deleting.name}</strong> will be permanently removed. This can't be undone.
            </>
          ) : null
        }
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate({ id: deleting.id })}
      />
    </>
  )
}
