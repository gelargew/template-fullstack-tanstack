import assert from 'node:assert/strict'
import { createORPCClient } from '@orpc/client'
import { RPCLink } from '@orpc/client/fetch'
import { config } from 'dotenv'
import sharp from 'sharp'
import type { AppRouterClient } from '../src/server/router'

config({ path: ['.env.local', '.env'], quiet: true })
const base = process.env.APP_URL ?? 'http://localhost:3000'
let cookie = ''
const withSession: typeof fetch = async (input, init) => {
  const headers = new Headers(init?.headers)
  headers.set('origin', base)
  if (cookie) headers.set('cookie', cookie)
  const response = await fetch(input, { ...init, headers })
  const cookies = response.headers.getSetCookie()
  if (cookies.length) cookie = cookies.map((c) => c.split(';')[0]).join('; ')
  return response
}
const response = await withSession(`${base}/api/auth/sign-in/email`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'password1234',
  }),
})
assert.equal(response.status, 200, 'Migrated admin login failed')
const rpc: AppRouterClient = createORPCClient(
  new RPCLink({ url: `${base}/api/orpc`, fetch: withSession }),
)
const first = await rpc.studio.list({ q: 'Sample', page: 1 })
const second = await rpc.studio.list({ q: 'Sample', page: 2 })
const projects = [...first.data, ...second.data]
assert.equal(new Set(projects.map((p) => p.id)).size, 20)
for (const project of projects) {
  const detail = await rpc.studio.get({ id: project.id })
  assert(detail.project.settings.artworkId)
  assert(detail.versions.length > 0)
  const media = await withSession(`${base}/api/media/${detail.project.settings.artworkId}`, {
    redirect: 'manual',
  })
  assert.equal(media.status, 302)
  assert(
    media.headers
      .get('location')
      ?.startsWith(`https://storage.googleapis.com/${process.env.GCS_BUCKET}/`),
  )
}
const exported = await rpc.studio.export({
  id: projects[0].id,
  sizes: ['1080x1080'],
  format: 'png',
})
assert(exported.url)
const file = await fetch(exported.url)
assert(file.ok)
const meta = await sharp(Buffer.from(await file.arrayBuffer())).metadata()
assert.deepEqual([meta.width, meta.height], [1080, 1080])
console.log(
  JSON.stringify({
    passed: true,
    adminLogin: true,
    projects: projects.length,
    versionsAndMedia: true,
    export: '1080x1080 PNG via GCS',
  }),
)
