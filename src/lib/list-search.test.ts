import { describe, expect, it } from 'vitest'
import {
  applySearchPatch,
  booleanFilter,
  fromBooleanFilter,
  listSearchSchema,
  toBooleanFilter,
  toggleSort,
} from './list-search'
import { pageMeta, toOffset } from './paginate'

const schema = listSearchSchema({
  sortFields: ['name', 'createdAt'],
  defaultPageSize: 25,
  filters: { active: booleanFilter },
})

describe('listSearchSchema', () => {
  it('fills defaults for an empty URL', () => {
    expect(schema.parse({})).toEqual({
      page: 1,
      pageSize: 25,
      sort: 'name',
      dir: 'desc',
      q: '',
      active: undefined,
    })
  })

  it('coerces the string values that actually arrive from a query string', () => {
    const out = schema.parse({ page: '3', pageSize: '10', sort: 'createdAt', dir: 'asc' })
    expect(out).toMatchObject({ page: 3, pageSize: 10, sort: 'createdAt', dir: 'asc' })
  })

  it('falls back instead of throwing on a mangled URL', () => {
    const out = schema.parse({ page: 'nope', pageSize: '9999', sort: 'dropTable', dir: 'sideways' })
    expect(out).toMatchObject({ page: 1, pageSize: 25, sort: 'name', dir: 'desc' })
  })

  it('trims the search term', () => {
    expect(schema.parse({ q: '  widget  ' }).q).toBe('widget')
  })
})

describe('booleanFilter', () => {
  // TanStack Router JSON-parses search params, so `?active=false` arrives as a
  // boolean. A hand-built URL can still deliver the string. Both must work, or
  // the filter appears to do nothing.
  it('accepts the boolean the router produces', () => {
    expect(schema.parse({ active: false }).active).toBe(false)
    expect(schema.parse({ active: true }).active).toBe(true)
  })

  it('accepts the raw string form too', () => {
    expect(schema.parse({ active: 'false' }).active).toBe(false)
    expect(schema.parse({ active: 'true' }).active).toBe(true)
  })

  it('treats anything else as no filter', () => {
    expect(schema.parse({ active: 'maybe' }).active).toBeUndefined()
    expect(schema.parse({ active: 7 }).active).toBeUndefined()
  })

  it('round-trips through the select value', () => {
    expect(fromBooleanFilter(toBooleanFilter('all'))).toBe('all')
    expect(fromBooleanFilter(toBooleanFilter('false'))).toBe('false')
    expect(fromBooleanFilter(toBooleanFilter('true'))).toBe('true')
  })
})

describe('applySearchPatch', () => {
  const prev = { page: 4, pageSize: 25, sort: 'name' as const, dir: 'desc' as const, q: '' }

  it('resets to page 1 when the result set changes', () => {
    expect(applySearchPatch(prev, { q: 'widget' }).page).toBe(1)
    expect(applySearchPatch(prev, { pageSize: 50 }).page).toBe(1)
  })

  it('honours an explicit page change', () => {
    expect(applySearchPatch(prev, { page: 7 }).page).toBe(7)
  })
})

describe('toggleSort', () => {
  const prev = { page: 1, pageSize: 25, sort: 'name', dir: 'desc' as const, q: '' }

  it('flips direction on the active column', () => {
    expect(toggleSort(prev, 'name')).toEqual({ dir: 'asc' })
  })

  it('starts a new column descending', () => {
    expect(toggleSort(prev, 'createdAt')).toEqual({ sort: 'createdAt', dir: 'desc' })
  })
})

describe('pageMeta', () => {
  it('computes total pages', () => {
    expect(pageMeta({ page: 1, pageSize: 10, total: 25 }).totalPages).toBe(3)
  })

  it('never reports zero pages for an empty table', () => {
    expect(pageMeta({ page: 1, pageSize: 10, total: 0 })).toMatchObject({
      page: 1,
      totalPages: 1,
    })
  })

  it('clamps a page past the end down to the last real page', () => {
    // A stale bookmark, or deleting the last row of the last page, otherwise
    // renders "page 99 of 3" over an empty table.
    expect(pageMeta({ page: 99, pageSize: 10, total: 25 }).page).toBe(3)
  })

  it('clamps a nonsensical page up to 1', () => {
    expect(pageMeta({ page: 0, pageSize: 10, total: 25 }).page).toBe(1)
    expect(pageMeta({ page: -5, pageSize: 10, total: 25 }).page).toBe(1)
  })

  it('leaves an in-range page alone', () => {
    expect(pageMeta({ page: 2, pageSize: 10, total: 25 }).page).toBe(2)
  })

  it('offsets from a 1-based page', () => {
    expect(toOffset(1, 10)).toBe(0)
    expect(toOffset(3, 10)).toBe(20)
  })
})
