import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createDb,
  createSession,
  follow,
  type Session,
  uniqueEmail,
  uniqueSku,
} from './setup/client'

/**
 * SSR behaviour: guards, canonical search params, and whether first paint really
 * contains data (the claim that the browser fetches nothing for the first list).
 */

const db = createDb()
let user: Session

beforeAll(async () => {
  user = createSession()
  await user.signUp({ name: 'SSR Tester', email: uniqueEmail('ssr'), password: 'password1234' })
  await user.rpc.product.create({
    name: 'SSR Visible Product',
    description: 'Rendered on the server.',
    price: '123.45',
    sku: uniqueSku('ssr'),
    active: true,
  })
})

afterAll(() => db.close())

describe('public routes', () => {
  it('server-renders the landing page', async () => {
    const html = await (await createSession().visit('/')).text()
    expect(html).toContain('Opinions, not options')
    expect(html).toContain('id="main-content"')
    // Both theme-color variants survive HeadContent's meta de-duplication.
    expect(html.match(/name="theme-color"/g)).toHaveLength(2)
  })

  it('reveals content without JS via the noscript fallback', async () => {
    const html = await (await createSession().visit('/')).text()
    expect(html).toContain('<noscript>')
    expect(html).toContain('[data-reveal],.reveal-word')
    // Reveal targets start hidden and are switched on client-side.
    expect(html).toContain('data-reveal')
    expect(html).not.toContain('data-visible')
  })

  it('404s an unknown path', async () => {
    const response = await createSession().visit('/does-not-exist')
    expect(response.status).toBe(404)
  })
})

describe('guards', () => {
  it('redirects anonymous users away from /dashboard with a return path', async () => {
    const response = await createSession().visit('/dashboard')
    expect(response.status).toBe(307)
    const location = response.headers.get('location')
    expect(location).toContain('/sign-in')
    expect(location).toContain('redirect=%2Fdashboard')
  })

  it('redirects anonymous users away from a nested dashboard route', async () => {
    // Two hops: the router first canonicalises the search params, then the guard
    // fires. What matters is where you end up.
    const { response, chain } = await follow(createSession(), '/dashboard/products')
    expect(response.status).toBe(200)
    expect(chain.at(-1)).toContain('/sign-in')
    expect(await response.text()).toContain('Welcome back')
  })

  it('bounces a signed-in user away from the auth pages', async () => {
    for (const path of ['/sign-in', '/sign-up']) {
      const response = await user.visit(path)
      expect(response.status).toBe(307)
      expect(response.headers.get('location')).toContain('/dashboard')
    }
  })

  it('returns a signed-in visitor to ?redirect rather than the dashboard', async () => {
    // The `(auth)` guard owns this decision so sign-in needs no imperative
    // navigate() — see use-session-revalidation.ts.
    const response = await user.visit('/sign-in?redirect=%2Fdashboard%2Fproducts')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/dashboard/products')
  })

  it('honours ?redirect on the sign-up page too', async () => {
    const response = await user.visit('/sign-up?redirect=%2Fdashboard%2Fproducts')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/dashboard/products')
  })

  it('lets an anonymous visitor reach the auth pages', async () => {
    const anon = createSession()
    expect((await anon.visit('/sign-in')).status).toBe(200)
    expect((await anon.visit('/sign-up')).status).toBe(200)
  })

  it('strips an absolute URL from ?redirect (open-redirect guard)', async () => {
    const { response, chain } = await follow(
      createSession(),
      '/sign-in?redirect=https://evil.example',
    )
    expect(response.status).toBe(200)
    // The rejected value is dropped from the URL entirely, not just ignored.
    expect(chain.at(-1)).not.toContain('evil.example')
    const html = await response.text()
    expect(html).toContain('Welcome back')
    expect(html).not.toContain('evil.example')
  })
})

describe('search params', () => {
  it('canonicalises a bare list URL to explicit defaults', async () => {
    const response = await user.visit('/dashboard/products')
    expect(response.status).toBe(307)
    const location = response.headers.get('location') as string
    for (const param of ['page=1', 'pageSize=10', 'sort=createdAt', 'dir=desc']) {
      expect(location).toContain(param)
    }
  })

  it('preserves a boolean filter through canonicalisation', async () => {
    const response = await user.visit('/dashboard/products?active=false')
    expect(response.headers.get('location')).toContain('active=false')
  })

  it('degrades a mangled URL to defaults instead of erroring', async () => {
    const { response } = await follow(
      user,
      '/dashboard/products?page=abc&pageSize=9999&sort=DROP+TABLE&dir=sideways',
    )
    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).not.toContain('Something went wrong')
    expect(html).toContain('Products')
  })
})

describe('SSR data', () => {
  it('renders rows into the HTML on first paint', async () => {
    const { response } = await follow(user, '/dashboard/products')
    const html = await response.text()
    expect(html).toContain('SSR Visible Product')
    // Formatted by Intl on the server, not the client.
    expect(html).toContain('$123.45')
  })

  it('dehydrates the query cache so the client does not refetch', async () => {
    const { response } = await follow(user, '/dashboard/products')
    const html = await response.text()
    const scripts = html.match(/<script[\s\S]*?<\/script>/g)?.join('') ?? ''
    expect(scripts).toContain('SSR Visible Product')
  })

  it('renders the real session user in the sidebar', async () => {
    const { response } = await follow(user, '/dashboard')
    const html = await response.text()
    expect(html).toContain('SSR Tester')
    expect(html).not.toContain('m@example.com')
  })

  it('applies a filter server-side', async () => {
    const { response } = await follow(user, '/dashboard/products?active=false')
    const html = await response.text()
    expect(html).not.toContain('SSR Visible Product')
  })

  it('hides the admin-only nav item from a non-admin', async () => {
    const { response } = await follow(user, '/dashboard')
    const html = await response.text()
    expect(html).not.toContain('/dashboard/users')
  })
})
