import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { SortDirection } from '@/lib/list-search'
import { cn } from '@/lib/utils'
import type { DataTableColumn } from './types'

/** Stable keys for placeholder rows — they have no data to key on. */
const SKELETON_ROWS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'] as const

export function DataTable<TRow, TSort extends string>({
  columns,
  rows,
  sort,
  dir,
  onSort,
  isPending = false,
  pageSize = 10,
  getRowId,
  empty,
}: {
  columns: Array<DataTableColumn<TRow, TSort>>
  rows: Array<TRow>
  sort: TSort
  dir: SortDirection
  onSort: (column: TSort) => void
  isPending?: boolean
  pageSize?: number
  getRowId: (row: TRow) => string
  empty: ReactNode
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            {columns.map((column) => (
              <TableHead key={column.id} className={cn('whitespace-nowrap', column.className)}>
                {column.sortBy ? (
                  <button
                    type="button"
                    onClick={() => onSort(column.sortBy as TSort)}
                    className="group/sort -mx-2 inline-flex items-center gap-1 rounded-sm px-2 py-1 font-medium transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    aria-label={`Sort by ${String(column.header)}`}
                  >
                    {column.header}
                    <SortIcon active={sort === column.sortBy} dir={dir} />
                  </button>
                ) : (
                  column.header
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isPending ? (
            // Same column definitions drive the skeleton, so it can never drift
            // out of sync with the real table the way a separate <XSkeleton/>
            // component does.
            SKELETON_ROWS.slice(0, Math.min(pageSize, SKELETON_ROWS.length)).map((rowKey) => (
              <TableRow key={rowKey}>
                {columns.map((column) => (
                  <TableCell key={column.id} className={column.className}>
                    <Skeleton className="h-4 w-full max-w-32" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="p-0">
                {empty}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <TableRow
                key={getRowId(row)}
                className="transition-colors duration-150 [&_[data-slot=button]]:opacity-60 [&_[data-slot=button]]:transition-opacity hover:[&_[data-slot=button]]:opacity-100 focus-within:[&_[data-slot=button]]:opacity-100"
              >
                {columns.map((column) => (
                  <TableCell key={column.id} className={column.className}>
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}

function SortIcon({ active, dir }: { active: boolean; dir: SortDirection }) {
  if (!active) return <ChevronsUpDownIcon className="size-3.5 text-muted-foreground/50" />
  return dir === 'asc' ? (
    <ArrowUpIcon className="size-3.5" />
  ) : (
    <ArrowDownIcon className="size-3.5" />
  )
}
