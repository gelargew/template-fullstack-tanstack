import { beforeAll, describe, expect, it } from 'vitest'
import { defaultSettings } from '@/db/schema/studio'
import { createSession, follow, type Session, uniqueEmail } from './setup/client'

let user: Session
beforeAll(async () => {
  user = createSession()
  await user.signUp({ name: 'SSR Tester', email: uniqueEmail('ssr'), password: 'password1234' })
  await user.rpc.studio.create({
    name: 'SSR Visible Project',
    brief: 'Blue possibilities',
    settings: defaultSettings,
  })
})
describe('studio routes', () => {
  it('renders the public studio page', async () => {
    const html = await (await createSession().visit('/')).text()
    expect(html).toContain('Extraordinary possibilities')
    expect(html).toContain('id="main-content"')
  })
  it('404s unknown routes', async () => {
    expect((await createSession().visit('/does-not-exist')).status).toBe(404)
  })
  it('guards every workspace route on the server', async () => {
    for (const path of ['/dashboard', '/dashboard/create', '/dashboard/assets']) {
      const { chain } = await follow(createSession(), path)
      expect(chain.at(-1)).toContain('/sign-in')
    }
  })
  it('redirects signed-in visitors away from auth pages', async () => {
    const response = await user.visit('/sign-in')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toContain('/dashboard')
  })
  it('rejects external redirect destinations', async () => {
    const { response, chain } = await follow(
      createSession(),
      '/sign-in?redirect=https://evil.example',
    )
    expect(response.status).toBe(200)
    expect(chain.at(-1)).not.toContain('evil.example')
  })
  it('renders saved projects and user into the first response', async () => {
    const { response } = await follow(user, '/dashboard')
    const html = await response.text()
    expect(html).toContain('SSR Visible Project')
    expect(html).toContain('SSR Tester')
    expect(html).not.toContain('/dashboard/products')
  })
  it('handles invalid pagination and filters on the server', async () => {
    const { response } = await follow(user, '/dashboard?page=abc&q=nonexistent')
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(html).toContain('No matching projects')
    expect(html).not.toContain('<h3>SSR Visible Project')
  })
  it('renders the editor and assets pages', async () => {
    expect(await (await follow(user, '/dashboard/create')).response.text()).toContain(
      'What will you create?',
    )
    expect(await (await follow(user, '/dashboard/assets')).response.text()).toContain(
      'Your creative library',
    )
  })
})
