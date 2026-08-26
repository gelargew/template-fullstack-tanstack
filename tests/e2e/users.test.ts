import { safe } from '@orpc/client'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDb, createSession, follow, type Session, uniqueEmail } from './setup/client'

/**
 * `user.*` sits behind `adminProcedure`, so these tests are as much about the
 * procedure ladder as about the queries.
 */

const db = createDb()

let admin: Session
let adminEmail: string
let plain: Session
let plainEmail: string

beforeAll(async () => {
  adminEmail = uniqueEmail('admin')
  admin = createSession()
  await admin.signUp({ name: 'Root Admin', email: adminEmail, password: 'password1234' })

  // Bootstrapping the first admin is a database operation by design — `role` is
  // `input: false`, so no HTTP request can grant it.
  await db.promoteToAdmin(adminEmail)
  // Re-authenticate so the session carries the new role.
  await admin.signIn({ email: adminEmail, password: 'password1234' })

  plainEmail = uniqueEmail('plain')
  plain = createSession()
  await plain.signUp({ name: 'Plain User', email: plainEmail, password: 'password1234' })
})

afterAll(() => db.close())

describe('authorization', () => {
  it('rejects anonymous callers with UNAUTHORIZED', async () => {
    const { error } = await safe(createSession().rpc.user.list({}))
    expect((error as { code?: string }).code).toBe('UNAUTHORIZED')
  })

  it('rejects signed-in non-admins with FORBIDDEN', async () => {
    const { error } = await safe(plain.rpc.user.list({}))
    const forbidden = error as { code?: string; status?: number }
    expect(forbidden.code).toBe('FORBIDDEN')
    expect(forbidden.status).toBe(403)
  })

  it('allows admins', async () => {
    const result = await admin.rpc.user.list({})
    expect(result.pagination.total).toBeGreaterThan(0)
  })

  it('redirects a non-admin away from /dashboard/users', async () => {
    // Two hops: the router canonicalises search params, then the guard fires.
    const { response, chain } = await follow(plain, '/dashboard/users')
    expect(response.status).toBe(200)
    expect(chain.at(-1)).toContain('/dashboard')
    const html = await response.text()
    // Landed on the overview, not the users table.
    expect(html).toContain('This overview is intentionally plain')
  })
})

describe('list', () => {
  it('never returns password hashes or tokens', async () => {
    const result = await admin.rpc.user.list({})
    const row = result.data[0] as Record<string, unknown>
    expect(Object.keys(row).sort()).toEqual(
      ['createdAt', 'email', 'emailVerified', 'id', 'image', 'name', 'role'].sort(),
    )
  })

  it('filters by role', async () => {
    const admins = await admin.rpc.user.list({ role: 'admin' })
    expect(admins.data.every((row) => row.role === 'admin')).toBe(true)
    expect(admins.data.some((row) => row.email === adminEmail)).toBe(true)

    const users = await admin.rpc.user.list({ role: 'user' })
    expect(users.data.every((row) => row.role === 'user')).toBe(true)
  })

  it('searches name and email', async () => {
    const byEmail = await admin.rpc.user.list({ q: plainEmail })
    expect(byEmail.data).toHaveLength(1)
    expect(byEmail.data[0].email).toBe(plainEmail)

    const byName = await admin.rpc.user.list({ q: 'Plain User' })
    expect(byName.data.some((row) => row.email === plainEmail)).toBe(true)
  })

  it('sorts by email ascending', async () => {
    const result = await admin.rpc.user.list({ sort: 'email', dir: 'asc', pageSize: 50 })
    const emails = result.data.map((row) => row.email)
    expect(emails).toEqual([...emails].sort())
  })
})

describe('update', () => {
  it('promotes a user, and the new role takes effect immediately', async () => {
    const email = uniqueEmail('promote')
    const target = createSession()
    await target.signUp({ name: 'Promote Me', email, password: 'password1234' })

    // Before: forbidden.
    expect(((await safe(target.rpc.user.list({}))).error as { code?: string }).code).toBe(
      'FORBIDDEN',
    )

    const [row] = await db.query<{ id: string }>('select id from "user" where email = $1', [email])
    const updated = await admin.rpc.user.update({ id: row.id, name: 'Promoted', role: 'admin' })
    expect(updated).toMatchObject({ role: 'admin', name: 'Promoted' })

    // After: allowed, without re-authenticating — the role is read per request.
    const result = await target.rpc.user.list({})
    expect(result.pagination.total).toBeGreaterThan(0)
  })

  it('refuses to let an admin demote themselves', async () => {
    const [me] = await db.query<{ id: string }>('select id from "user" where email = $1', [
      adminEmail,
    ])

    const { error } = await safe(
      admin.rpc.user.update({ id: me.id, name: 'Root Admin', role: 'user' }),
    )
    expect((error as { code?: string }).code).toBe('BAD_REQUEST')
    expect((error as Error).message).toMatch(/own admin role/i)

    // Still an admin.
    const [after] = await db.query<{ role: string }>('select role from "user" where id = $1', [
      me.id,
    ])
    expect(after.role).toBe('admin')
  })

  it('lets an admin rename themselves', async () => {
    const [me] = await db.query<{ id: string }>('select id from "user" where email = $1', [
      adminEmail,
    ])
    const updated = await admin.rpc.user.update({ id: me.id, name: 'Root Admin', role: 'admin' })
    expect(updated.name).toBe('Root Admin')
  })

  it('rejects an unknown id and an invalid role', async () => {
    const unknown = await safe(
      admin.rpc.user.update({
        id: '00000000-0000-4000-8000-000000000000',
        name: 'Ghost',
        role: 'user',
      }),
    )
    expect((unknown.error as { code?: string }).code).toBe('NOT_FOUND')

    const invalid = await safe(
      admin.rpc.user.update({
        id: '00000000-0000-4000-8000-000000000000',
        name: 'Ghost',
        // biome-ignore lint/suspicious/noExplicitAny: deliberately sending an invalid role to assert the server validates it
        role: 'superadmin' as any,
      }),
    )
    expect((invalid.error as { status?: number }).status).toBe(400)
  })

  it('rejects a non-admin attempting an update', async () => {
    const [target] = await db.query<{ id: string }>('select id from "user" where email = $1', [
      plainEmail,
    ])
    const { error } = await safe(
      plain.rpc.user.update({ id: target.id, name: 'Self Promote', role: 'admin' }),
    )
    expect((error as { code?: string }).code).toBe('FORBIDDEN')
  })
})
