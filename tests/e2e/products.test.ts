import { isDefinedError, safe } from '@orpc/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDb, createSession, type Session, uniqueEmail, uniqueSku } from './setup/client'

/**
 * Drives `product.*` over the RPC transport — the same path the browser takes.
 */

const db = createDb()
let user: Session

beforeAll(async () => {
  user = createSession()
  await user.signUp({
    name: 'Product Owner',
    email: uniqueEmail('products'),
    password: 'password1234',
  })
})

afterAll(() => db.close())

function newProduct(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    name: 'Standing desk',
    description: 'Electric sit/stand.',
    price: '649.00',
    sku: uniqueSku('desk'),
    active: true,
    ...overrides,
  } as Parameters<Session['rpc']['product']['create']>[0]
}

describe('authorization', () => {
  it('rejects an anonymous list', async () => {
    const anon = createSession()
    const { error } = await safe(anon.rpc.product.list({}))
    expect(error).toBeTruthy()
    expect((error as { code?: string }).code).toBe('UNAUTHORIZED')
  })

  it('rejects an anonymous create', async () => {
    const anon = createSession()
    const { error } = await safe(anon.rpc.product.create(newProduct()))
    expect((error as { code?: string }).code).toBe('UNAUTHORIZED')
  })
})

describe('create', () => {
  it('persists the row and stamps the creator', async () => {
    const input = newProduct()
    const created = await user.rpc.product.create(input)

    expect(created).toMatchObject({ name: input.name, sku: input.sku, price: '649.00' })
    expect(created.createdBy).toBeTruthy()
    expect(created.updatedBy).toBeNull()

    const rows = await db.query('select sku from product where id = $1', [created.id])
    expect(rows).toHaveLength(1)
  })

  it('applies the schema transform: blank description becomes null', async () => {
    const created = await user.rpc.product.create(newProduct({ description: '   ' }))
    expect(created.description).toBeNull()
  })

  it('trims a padded description', async () => {
    const created = await user.rpc.product.create(newProduct({ description: '  padded  ' }))
    expect(created.description).toBe('padded')
  })

  it('reports a duplicate SKU as a field-tagged conflict', async () => {
    const sku = uniqueSku('clash')
    await user.rpc.product.create(newProduct({ sku }))

    const { error } = await safe(user.rpc.product.create(newProduct({ sku })))
    const conflict = error as { code?: string; status?: number; data?: { field?: string } }

    expect(conflict.code).toBe('CONFLICT')
    expect(conflict.status).toBe(409)
    // The form relies on this to attach the message to the SKU input.
    expect(conflict.data?.field).toBe('sku')
  })

  it.each([
    ['too many decimals', { price: '12.3456' }],
    ['not a number', { price: 'free' }],
    ['negative', { price: '-5.00' }],
    ['empty name', { name: '' }],
    ['empty sku', { sku: '' }],
    ['sku with spaces', { sku: 'has spaces' }],
  ])('rejects %s', async (_label, overrides) => {
    const { error } = await safe(user.rpc.product.create(newProduct(overrides)))
    expect(error).toBeTruthy()
    expect((error as { status?: number }).status).toBe(400)
  })
})

describe('update', () => {
  it('changes fields and stamps the updater', async () => {
    const created = await user.rpc.product.create(newProduct())

    const updated = await user.rpc.product.update({
      id: created.id,
      name: 'Renamed',
      description: null,
      price: '99.00',
      sku: created.sku,
      active: false,
    })

    expect(updated).toMatchObject({ name: 'Renamed', price: '99.00', active: false })
    expect(updated.updatedBy).toBeTruthy()
    // Regression guard: with tz-naive `timestamp` columns, Postgres `now()` wrote
    // local wall-clock while `$onUpdate` sent UTC, so this landed hours earlier.
    expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(created.updatedAt.getTime())
    expect(updated.createdAt.getTime()).toBe(created.createdAt.getTime())
  })

  it('lets a product keep its own SKU', async () => {
    const created = await user.rpc.product.create(newProduct())
    const updated = await user.rpc.product.update({
      id: created.id,
      name: 'Same SKU',
      description: null,
      price: '10.00',
      sku: created.sku,
      active: true,
    })
    expect(updated.sku).toBe(created.sku)
  })

  it('rejects taking a SKU that belongs to another product', async () => {
    const first = await user.rpc.product.create(newProduct())
    const second = await user.rpc.product.create(newProduct())

    const { error } = await safe(
      user.rpc.product.update({
        id: second.id,
        name: second.name,
        description: null,
        price: second.price,
        sku: first.sku,
        active: true,
      }),
    )
    expect((error as { code?: string }).code).toBe('CONFLICT')
  })

  it('404s for an unknown id', async () => {
    const { error } = await safe(
      user.rpc.product.update({
        id: '00000000-0000-4000-8000-000000000000',
        name: 'Ghost',
        description: null,
        price: '1.00',
        sku: uniqueSku('ghost'),
        active: true,
      }),
    )
    expect((error as { code?: string }).code).toBe('NOT_FOUND')
  })
})

describe('remove', () => {
  it('deletes once, then 404s', async () => {
    const created = await user.rpc.product.create(newProduct())

    expect(await user.rpc.product.remove({ id: created.id })).toEqual({ id: created.id })

    const { error } = await safe(user.rpc.product.remove({ id: created.id }))
    expect((error as { code?: string }).code).toBe('NOT_FOUND')

    expect(await db.query('select 1 from product where id = $1', [created.id])).toHaveLength(0)
  })
})

describe('list', () => {
  // A dedicated owner keeps these counts independent of the other blocks.
  let owner: Session
  const prefix = `LIST${Date.now().toString(36).toUpperCase()}`

  beforeAll(async () => {
    owner = createSession()
    await owner.signUp({ name: 'Lister', email: uniqueEmail('list'), password: 'password1234' })

    for (const [index, spec] of [
      { name: `${prefix} alpha widget`, price: '10.00', active: true },
      { name: `${prefix} beta widget`, price: '30.00', active: true },
      { name: `${prefix} gamma gadget`, price: '20.00', active: false },
    ].entries()) {
      await owner.rpc.product.create({
        name: spec.name,
        description: null,
        price: spec.price,
        sku: `${prefix}-${index}`,
        active: spec.active,
      })
    }
  })

  it('defaults page/pageSize/sort and returns pagination metadata', async () => {
    const result = await owner.rpc.product.list({ q: prefix })
    expect(result.data).toHaveLength(3)
    expect(result.pagination).toMatchObject({ page: 1, pageSize: 10, total: 3, totalPages: 1 })
  })

  it('searches name and SKU', async () => {
    expect((await owner.rpc.product.list({ q: 'gamma' })).data).toHaveLength(1)
    expect((await owner.rpc.product.list({ q: `${prefix}-1` })).data).toHaveLength(1)
  })

  it('filters on active with a real boolean', async () => {
    expect((await owner.rpc.product.list({ q: prefix, active: true })).data).toHaveLength(2)
    expect((await owner.rpc.product.list({ q: prefix, active: false })).data).toHaveLength(1)
    // Absent means "no filter" — the bug that made the UI filter a no-op.
    expect((await owner.rpc.product.list({ q: prefix })).data).toHaveLength(3)
  })

  it('sorts by price in both directions', async () => {
    const asc = await owner.rpc.product.list({ q: prefix, sort: 'price', dir: 'asc' })
    expect(asc.data.map((row) => row.price)).toEqual(['10.00', '20.00', '30.00'])

    const desc = await owner.rpc.product.list({ q: prefix, sort: 'price', dir: 'desc' })
    expect(desc.data.map((row) => row.price)).toEqual(['30.00', '20.00', '10.00'])
  })

  it('paginates without overlap', async () => {
    const first = await owner.rpc.product.list({
      q: prefix,
      pageSize: 2,
      page: 1,
      sort: 'name',
      dir: 'asc',
    })
    const second = await owner.rpc.product.list({
      q: prefix,
      pageSize: 2,
      page: 2,
      sort: 'name',
      dir: 'asc',
    })

    expect(first.data).toHaveLength(2)
    expect(second.data).toHaveLength(1)
    expect(first.pagination.totalPages).toBe(2)
    expect(new Set([...first.data, ...second.data].map((r) => r.id)).size).toBe(3)
  })

  it('clamps a page size above the cap instead of honouring it', async () => {
    // `listSearchSchema` is built to degrade, not throw: a hand-edited URL must
    // never produce an error page. So an absurd pageSize falls back to the
    // default rather than letting a client ask for the whole table.
    const result = await owner.rpc.product.list({ pageSize: 9999 })
    expect(result.pagination.pageSize).toBe(10)
  })

  it('returns Date objects, not strings, through superjson', async () => {
    const result = await owner.rpc.product.list({ q: prefix })
    expect(result.data[0].createdAt).toBeInstanceOf(Date)
  })
})

describe('error shape', () => {
  it('exposes ORPCError fields the UI branches on', async () => {
    const sku = uniqueSku('shape')
    await user.rpc.product.create(newProduct({ sku }))
    const { error } = await safe(user.rpc.product.create(newProduct({ sku })))

    expect(isDefinedError(error)).toBe(false) // not a typed/defined error, just an ORPCError
    expect(error).toMatchObject({ code: 'CONFLICT', status: 409 })
    expect((error as Error).message).toContain(sku)
  })
})

describe('regressions', () => {
  it('treats % and _ in a search term literally, not as LIKE wildcards', async () => {
    const owner = createSession()
    await owner.signUp({ name: 'Wild', email: uniqueEmail('wild'), password: 'password1234' })

    const tag = uniqueSku('wild')
    await owner.rpc.product.create(newProduct({ name: `${tag} 100% cotton`, sku: `${tag}-A` }))
    await owner.rpc.product.create(newProduct({ name: `${tag} plain wool`, sku: `${tag}-B` }))

    // '%' must match the literal character, not "anything".
    const percent = await owner.rpc.product.list({ q: '100%' })
    expect(percent.data.map((row) => row.name)).toEqual([`${tag} 100% cotton`])

    // '_' must not act as a single-character wildcard.
    const underscore = await owner.rpc.product.list({ q: `${tag}_A` })
    expect(underscore.data).toHaveLength(0)
  })

  it('clamps the page to the last page that exists', async () => {
    const owner = createSession()
    await owner.signUp({ name: 'Clamp', email: uniqueEmail('clamp'), password: 'password1234' })

    const tag = uniqueSku('clamp')
    await owner.rpc.product.create(newProduct({ name: `${tag} only`, sku: `${tag}-1` }))

    // Deleting the last row of the last page, or a stale bookmark, lands here.
    const result = await owner.rpc.product.list({ q: tag, page: 99, pageSize: 10 })

    expect(result.pagination.totalPages).toBe(1)
    // Reporting "page 99 of 1" makes the pager render nonsense.
    expect(result.pagination.page).toBe(1)
    expect(result.data).toHaveLength(1)
  })

  it('reports a concurrent duplicate SKU as CONFLICT, not a 500', async () => {
    const owner = createSession()
    await owner.signUp({ name: 'Race', email: uniqueEmail('race'), password: 'password1234' })

    const sku = uniqueSku('race')
    const attempts = await Promise.all([
      safe(owner.rpc.product.create(newProduct({ sku }))),
      safe(owner.rpc.product.create(newProduct({ sku }))),
    ])

    const succeeded = attempts.filter((attempt) => attempt.error === null)
    const failed = attempts.filter((attempt) => attempt.error !== null)

    expect(succeeded).toHaveLength(1)
    expect(failed).toHaveLength(1)
    // The pre-flight SELECT cannot win this race; the unique index does, and its
    // violation must still surface as a field-tagged 409 for the form.
    const error = failed[0].error as { code?: string; data?: { field?: string } }
    expect(error.code).toBe('CONFLICT')
    expect(error.data?.field).toBe('sku')
  })
})

describe('pagination stability', () => {
  it('never repeats or drops a row when the sort column has ties', async () => {
    const owner = createSession()
    await owner.signUp({ name: 'Ties', email: uniqueEmail('ties'), password: 'password1234' })

    const tag = uniqueSku('ties')
    // Six rows, all the same price: the sort column alone cannot order them.
    for (let index = 0; index < 6; index += 1) {
      await owner.rpc.product.create(
        newProduct({ name: `${tag} row ${index}`, sku: `${tag}-${index}`, price: '42.00' }),
      )
    }

    const seen: Array<string> = []
    for (const page of [1, 2, 3]) {
      const result = await owner.rpc.product.list({
        q: tag,
        sort: 'price',
        dir: 'asc',
        pageSize: 2,
        page,
      })
      seen.push(...result.data.map((row) => row.id))
    }

    // Without a deterministic tiebreaker Postgres may return the same row on two
    // pages and omit another entirely.
    expect(seen).toHaveLength(6)
    expect(new Set(seen).size).toBe(6)
  })
})
