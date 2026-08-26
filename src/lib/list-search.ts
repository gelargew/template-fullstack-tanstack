import { z } from 'zod'

export const SORT_DIRECTIONS = ['asc', 'desc'] as const
export type SortDirection = (typeof SORT_DIRECTIONS)[number]

/** Every list route's search params share this shape. */
export type ListSearchState<TSort extends string = string> = {
  page: number
  pageSize: number
  sort: TSort
  dir: SortDirection
  q: string
}

/**
 * Builds the schema for a paginated, sortable, searchable list.
 *
 * The returned schema is used in three places, which is the whole point:
 *   1. the route's `validateSearch` — makes `Route.useSearch()` typed
 *   2. the oRPC procedure's `.input()` — validates the same shape server-side
 *   3. `<Link search={...}>` — typed, with every field optional
 *
 * Every field `.catch()`es its default, so a hand-mangled URL degrades to a
 * sane list instead of throwing a route error at the user.
 */
export function listSearchSchema<
  TSort extends string,
  TFilters extends z.ZodRawShape = Record<never, never>,
>(opts: {
  sortFields: readonly [TSort, ...Array<TSort>]
  defaultSort?: NoInfer<TSort>
  defaultDir?: SortDirection
  defaultPageSize?: number
  maxPageSize?: number
  /** Extra per-feature filters. Each one should `.catch()` a default too. */
  filters?: TFilters
}) {
  const {
    sortFields,
    defaultSort = sortFields[0],
    defaultDir = 'desc',
    defaultPageSize = 10,
    maxPageSize = 100,
    filters,
  } = opts

  return z.object({
    page: z.coerce.number().int().min(1).default(1).catch(1),
    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .max(maxPageSize)
      .default(defaultPageSize)
      .catch(defaultPageSize),
    sort: z.enum(sortFields).default(defaultSort).catch(defaultSort),
    dir: z.enum(SORT_DIRECTIONS).default(defaultDir).catch(defaultDir),
    q: z.string().trim().max(200).default('').catch(''),
    ...(filters ?? ({} as TFilters)),
  })
}

/**
 * A tri-state boolean filter: `?active=true`, `?active=false`, or absent for
 * "no filter".
 *
 * The union is not paranoia. TanStack Router JSON-parses search params, so
 * `?active=false` reaches `validateSearch` as the boolean `false` — but a
 * hand-typed or hand-built URL can still deliver the string `"false"`. A plain
 * `z.enum(['true','false'])` accepts the second and silently `.catch()`es the
 * first, which reads as "the filter just doesn't work".
 */
export const booleanFilter = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => (typeof value === 'boolean' ? value : value === 'true'))
  .optional()
  .catch(undefined)

/** `'all'` is how a `<Select>` spells "no filter"; the URL just omits the key. */
export function toBooleanFilter(value: string): boolean | undefined {
  return value === 'all' ? undefined : value === 'true'
}

export function fromBooleanFilter(value: boolean | undefined): string {
  return value === undefined ? 'all' : String(value)
}

/**
 * Merges a partial search update. Anything that changes what the current page
 * *contains* sends you back to page 1; an explicit `page` in the patch wins.
 */
export function applySearchPatch<T extends ListSearchState>(prev: T, patch: Partial<T>): T {
  return { ...prev, ...patch, page: patch.page ?? 1 }
}

/** Toggles asc/desc when re-selecting the active column, else sorts descending. */
export function toggleSort<T extends ListSearchState>(prev: T, column: T['sort']): Partial<T> {
  if (prev.sort !== column) return { sort: column, dir: 'desc' } as Partial<T>
  return { dir: prev.dir === 'asc' ? 'desc' : 'asc' } as Partial<T>
}
