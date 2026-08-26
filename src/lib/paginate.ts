export type PageMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export type Paginated<T> = {
  data: Array<T>
  pagination: PageMeta
}

/** SQL offset for a 1-based page number. */
export function toOffset(page: number, pageSize: number) {
  return (page - 1) * pageSize
}

/** Pure metadata for a page of results. `page` is clamped to a page that exists. */
export function pageMeta(meta: { page: number; pageSize: number; total: number }): PageMeta {
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize))
  return {
    page: Math.min(Math.max(1, meta.page), totalPages),
    pageSize: meta.pageSize,
    total: meta.total,
    totalPages,
  }
}

/**
 * Runs a count and a page of rows, and returns both plus honest metadata.
 *
 * The two queries run in parallel because the count is the slow half on a large
 * table. The one case that needs a second trip is an out-of-range page — a stale
 * bookmark, or deleting the last row of the last page — where returning an empty
 * table and "page 7 of 3" is just a broken pager. Then, and only then, the last
 * real page is fetched.
 */
export async function paginateQuery<T>(options: {
  page: number
  pageSize: number
  count: () => Promise<number>
  rows: (offset: number) => Promise<Array<T>>
}): Promise<Paginated<T>> {
  const { page, pageSize, count, rows } = options

  const [firstAttempt, total] = await Promise.all([rows(toOffset(page, pageSize)), count()])
  const pagination = pageMeta({ page, pageSize, total })

  if (firstAttempt.length === 0 && pagination.page !== page) {
    return { data: await rows(toOffset(pagination.page, pageSize)), pagination }
  }

  return { data: firstAttempt, pagination }
}
