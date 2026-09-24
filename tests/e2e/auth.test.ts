import { afterAll, describe, expect, it } from 'vitest'
import { createDb, createSession, rawRequest, uniqueEmail } from './setup/client'
import { BASE_URL } from './setup/global-setup'

const db = createDb()
afterAll(() => db.close())

describe('sign-up', () => {
  it('creates an account and signs the user in', async () => {
    const session = createSession()
    const email = uniqueEmail('signup')

    const result = await session.signUp({ name: 'Ada Lovelace', email, password: 'password1234' })

    expect(result.status).toBe(200)
    expect(result.body?.user).toMatchObject({ email, name: 'Ada Lovelace', role: 'user' })

    // A session cookie came back, so the user is already authenticated.
    expect(session.jar.header()).toContain('session_token')
  })

  it('refuses a role sent by the client', async () => {
    const session = createSession()
    const email = uniqueEmail('escalate')

    await session.signUp({ name: 'Sneaky', email, password: 'password1234', role: 'admin' })

    const [row] = await db.query<{ role: string }>('select role from "user" where email = $1', [
      email,
    ])
    expect(row.role).toBe('user')
  })

  it('rejects a duplicate email', async () => {
    const email = uniqueEmail('dupe')
    await createSession().signUp({ name: 'First', email, password: 'password1234' })

    const second = await createSession().signUp({ name: 'Second', email, password: 'password1234' })
    expect(second.status).toBeGreaterThanOrEqual(400)
  })

  it('rejects a password under the configured minimum', async () => {
    const result = await createSession().signUp({
      name: 'Short',
      email: uniqueEmail('short'),
      password: 'abc123',
    })
    expect(result.status).toBeGreaterThanOrEqual(400)
  })
})

describe('sign-in', () => {
  it('accepts the right password and rejects the wrong one', async () => {
    const email = uniqueEmail('signin')
    await createSession().signUp({ name: 'Grace', email, password: 'password1234' })

    const good = createSession()
    expect((await good.signIn({ email, password: 'password1234' })).status).toBe(200)

    const bad = createSession()
    const failed = await bad.signIn({ email, password: 'wrong-password' })
    expect(failed.status).toBeGreaterThanOrEqual(400)
    expect(bad.jar.header()).not.toContain('session_token')
  })

  it('rejects an unknown account without revealing that it is unknown', async () => {
    const result = await createSession().signIn({
      email: uniqueEmail('ghost'),
      password: 'password1234',
    })
    expect(result.status).toBeGreaterThanOrEqual(400)
    expect(JSON.stringify(result.body)).not.toMatch(/not found|no such user/i)
  })
})

describe('sign-out', () => {
  it('clears the session so guarded routes redirect again', async () => {
    const session = createSession()
    await session.signUp({ name: 'Out', email: uniqueEmail('signout'), password: 'password1234' })

    expect((await session.visit('/dashboard?q=&page=1')).status).toBe(200)

    expect((await session.signOut()).status).toBe(200)

    const after = await session.visit('/dashboard?q=&page=1')
    expect(after.status).toBe(307)
    expect(after.headers.get('location')).toContain('/sign-in')
  })
})

describe('CSRF', () => {
  it('refuses a state-changing request from another origin', async () => {
    const session = createSession()
    await session.signUp({ name: 'Csrf', email: uniqueEmail('csrf'), password: 'password1234' })

    const response = await rawRequest({
      method: 'POST',
      path: '/api/auth/sign-out',
      headers: {
        'content-type': 'application/json',
        origin: 'http://evil.example',
        cookie: session.jar.header(),
      },
      body: '{}',
    })

    expect(response.status).toBe(403)
    expect(response.body).toContain('INVALID_ORIGIN')
    // And the victim's session is untouched.
    expect((await session.visit('/dashboard?q=&page=1')).status).toBe(200)
  })

  it('refuses a state-changing request with no Origin at all', async () => {
    const session = createSession()
    await session.signUp({
      name: 'NoOrigin',
      email: uniqueEmail('noorigin'),
      password: 'password1234',
    })

    const response = await rawRequest({
      method: 'POST',
      path: '/api/auth/sign-out',
      headers: { 'content-type': 'application/json', cookie: session.jar.header() },
      body: '{}',
    })

    expect(response.status).toBe(403)
    expect(response.body).toContain('MISSING_OR_NULL_ORIGIN')
  })

  it('accepts the app’s own origin', async () => {
    const session = createSession()
    await session.signUp({
      name: 'GoodOrigin',
      email: uniqueEmail('goodorigin'),
      password: 'password1234',
    })

    const response = await rawRequest({
      method: 'POST',
      path: '/api/auth/sign-out',
      headers: {
        'content-type': 'application/json',
        origin: BASE_URL,
        cookie: session.jar.header(),
      },
      body: '{}',
    })

    expect(response.status).toBe(200)
  })
})
