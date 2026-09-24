import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { defaultSettings } from '@/db/schema/studio'
import { createDb, createSession, type Session, uniqueEmail } from './setup/client'
import { BASE_URL } from './setup/global-setup'

/**
 * The spec is generated from the router on every request, so the risk isn't
 * staleness — it's that a documented path isn't actually mounted. Every path in
 * the spec is called here to prove `/api/v1` really serves it.
 */

const db = createDb()
let user: Session

beforeAll(async () => {
  user = createSession()
  await user.signUp({ name: 'Api Tester', email: uniqueEmail('api'), password: 'password1234' })
})

afterAll(() => db.close())

type Spec = {
  info: { title: string }
  servers?: Array<{ url: string }>
  paths: Record<string, Record<string, unknown>>
}

async function getSpec() {
  const response = await fetch(`${BASE_URL}/api/openapi`)
  expect(response.status).toBe(200)
  return (await response.json()) as Spec
}

describe('/api/openapi', () => {
  it('serves a spec pointing at the mounted REST prefix', async () => {
    const spec = await getSpec()
    expect(spec.info.title).toContain('API')
    expect(spec.servers?.[0]?.url).toBe('/api/v1')
  })

  it('documents every procedure exactly once', async () => {
    const spec = await getSpec()
    expect(Object.keys(spec.paths).sort()).toEqual(
      [
        '/studio/capabilities',
        '/studio/projects',
        '/studio/projects/{id}',
        '/studio/projects/{id}/versions',
        '/studio/projects/{id}/restore',
        '/studio/projects/{id}/duplicate',
        '/studio/projects/{id}/generate',
        '/studio/projects/{id}/export',
        '/studio/assets',
        '/studio/assets/{id}',
        '/users',
        '/users/{id}',
      ].sort(),
    )
  })

  it('every documented path is actually served (not a phantom route)', async () => {
    const spec = await getSpec()

    for (const [path, operations] of Object.entries(spec.paths)) {
      for (const method of Object.keys(operations)) {
        const url = `${BASE_URL}/api/v1${path.replace('{id}', 'probe-id')}`
        const response = await user.fetch(url, {
          method: method.toUpperCase(),
          headers: { 'content-type': 'application/json' },
          body: method === 'get' || method === 'delete' ? undefined : '{}',
        })

        // 404 here would mean the spec documents something nothing handles.
        // Anything else (200/400/403/404-from-the-handler) proves it is mounted,
        // so distinguish "route missing" from "resource missing" by the body.
        if (response.status === 404) {
          const body = await response.text()
          expect(body, `${method.toUpperCase()} ${path} is documented but unroutable`).not.toBe(
            'Not found',
          )
        }
        expect(response.status).not.toBe(405)
      }
    }
  })
})

describe('/api/v1 REST transport', () => {
  it('rejects anonymous reads', async () => {
    const response = await fetch(`${BASE_URL}/api/v1/studio/projects`)
    expect(response.status).toBe(401)
  })

  it('round-trips a project over REST', async () => {
    const created = await user.fetch(`${BASE_URL}/api/v1/studio/projects`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'REST project',
        brief: 'A blue visual',
        settings: defaultSettings,
      }),
    })
    expect(created.status).toBe(200)
    const project = (await created.json()) as { id: string }
    const removed = await user.fetch(`${BASE_URL}/api/v1/studio/projects/${project.id}`, {
      method: 'DELETE',
    })
    expect(removed.status).toBe(200)
  })

  it('returns 400 with a validation message for bad input', async () => {
    const response = await user.fetch(`${BASE_URL}/api/v1/studio/projects`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: '', description: null, price: 'free', sku: '', active: true }),
    })
    expect(response.status).toBe(400)
  })

  it('enforces the admin gate over REST too', async () => {
    const response = await user.fetch(`${BASE_URL}/api/v1/users`)
    expect(response.status).toBe(403)
  })
})
