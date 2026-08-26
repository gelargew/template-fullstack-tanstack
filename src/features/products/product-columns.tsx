import { MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import type { DataTableColumn } from '@/components/data-table/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Product } from '@/db/schema/products'
import { formatDate, formatPrice } from '@/lib/utils'
import type { ProductSortField } from './search'

export function productColumns({
  onEdit,
  onDelete,
}: {
  onEdit: (product: Product) => void
  onDelete: (product: Product) => void
}): Array<DataTableColumn<Product, ProductSortField>> {
  return [
    {
      id: 'name',
      header: 'Name',
      sortBy: 'name',
      cell: (row) => (
        <div className="min-w-40">
          <p className="font-medium">{row.name}</p>
          {row.description ? (
            <p className="line-clamp-1 text-xs text-muted-foreground">{row.description}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: 'sku',
      header: 'SKU',
      sortBy: 'sku',
      cell: (row) => <span className="font-mono text-xs">{row.sku}</span>,
    },
    {
      id: 'price',
      header: 'Price',
      sortBy: 'price',
      className: 'text-right',
      cell: (row) => <span className="tabular-nums">{formatPrice(row.price)}</span>,
    },
    {
      id: 'active',
      header: 'Status',
      cell: (row) => (
        <Badge variant={row.active ? 'default' : 'secondary'}>
          {row.active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      id: 'createdAt',
      header: 'Created',
      sortBy: 'createdAt',
      className: 'hidden md:table-cell',
      cell: (row) => (
        <span className="text-sm text-muted-foreground">{formatDate(row.createdAt)}</span>
      ),
    },
    {
      id: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'w-12',
      cell: (row) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Actions for ${row.name}`}>
              <MoreHorizontalIcon className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(row)}>
              <PencilIcon className="size-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={() => onDelete(row)}>
              <Trash2Icon className="size-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]
}
