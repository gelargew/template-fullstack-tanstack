import type { ReactNode } from 'react'

/**
 * A column definition for the server-driven table.
 *
 * There is no TanStack Table instance here on purpose: sorting, filtering and
 * pagination all happen in SQL, so a client-side table model would be dead
 * weight. Reach for `@tanstack/react-table` the day you need column resizing,
 * grouping or client-side faceting.
 */
export type DataTableColumn<TRow, TSort extends string = string> = {
  id: string
  header: ReactNode
  /** Set to make the header a sort toggle. Must be a sortable field of the list. */
  sortBy?: TSort
  cell: (row: TRow) => ReactNode
  /** e.g. `'text-right'`, `'w-24'`, `'hidden md:table-cell'` */
  className?: string
}
