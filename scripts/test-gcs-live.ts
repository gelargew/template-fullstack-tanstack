import assert from 'node:assert/strict'
import { createORPCClient } from '@orpc/client'
import { RPCLink } from '@orpc/client/fetch'
import { config } from 'dotenv'
import { Pool } from 'pg'
import sharp from 'sharp'
import { defaultSettings } from '../src/db/schema/studio'
import type { AppRouterClient } from '../src/server/router'

config({ path: ['.env.local', '.env'], quiet: true })
const { loadArtwork } = await import('../src/server/studio/storage')
const base = 'http://localhost:3000'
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
const testEmail = `gcs-check-${crypto.randomUUID()}@bca-studio.test`
const signedIn = await withSession(`${base}/api/auth/sign-up/email`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    name: 'GCS integration check',
    email: testEmail,
    password: `${crypto.randomUUID()}!Aa1`,
  }),
})
assert.equal(signedIn.status, 200, 'Test account creation failed')
const rpc: AppRouterClient = createORPCClient(
  new RPCLink({ url: `${base}/api/orpc`, fetch: withSession }),
)
const bytes = await sharp({
  create: { width: 640, height: 480, channels: 3, background: '#005CAA' },
})
  .png()
  .toBuffer()
const asset = await rpc.studio.upload({
  name: 'GCS integration check',
  tags: 'storage-check',
  collection: 'Integration checks',
  data: `data:image/png;base64,${bytes.toString('base64')}`,
})
const db = new Pool({ connectionString: process.env.DATABASE_URL })
try {
  const { rows } = await db.query('select data from creative_asset where id = $1', [asset.id])
  assert(rows[0].data.startsWith(`gs://${process.env.GCS_BUCKET}/`), 'Upload did not use GCS')
  const loaded = await loadArtwork(rows[0].data)
  assert(
    loaded.startsWith('data:image/png;base64,'),
    'Cloud media cannot be loaded for AI references',
  )
  const media = await withSession(`${base}/api/media/${asset.id}`, { redirect: 'manual' })
  assert.equal(media.status, 302)
  const url = media.headers.get('location')!
  const publicImage = await fetch(url, { headers: { Origin: base } })
  assert.equal(publicImage.status, 200)
  assert.equal(publicImage.headers.get('access-control-allow-origin'), '*')
  assert.equal((await sharp(Buffer.from(await publicImage.arrayBuffer())).metadata()).width, 640)
  const project = await rpc.studio.create({
    name: 'GCS integration check',
    brief: 'Verify cloud media storage',
    settings: {
      ...defaultSettings,
      artworkId: asset.id,
      composition: { ...defaultSettings.composition, headline: 'Media ready.' },
    },
  })
  const exported = await rpc.studio.export({ id: project.id, sizes: ['1080x1080'], format: 'png' })
  assert(
    exported.url?.startsWith(`https://storage.googleapis.com/${process.env.GCS_BUCKET}/exports/`),
  )
  const file = await fetch(exported.url!, { headers: { Origin: base } })
  assert.equal(file.status, 200)
  assert.equal(file.headers.get('access-control-allow-origin'), '*')
  const meta = await sharp(Buffer.from(await file.arrayBuffer())).metadata()
  assert.deepEqual([meta.width, meta.height], [1080, 1080])
  await rpc.studio.remove({ id: project.id })
  console.log(
    JSON.stringify(
      {
        passed: true,
        upload: url,
        export: exported.url,
        checked: [
          'app upload to GCS',
          'cloud read for AI references',
          'authenticated media redirect',
          'anonymous public read',
          'browser CORS',
          'PNG export to GCS',
          'exact dimensions',
        ],
      },
      null,
      2,
    ),
  )
} finally {
  await db.query('delete from "user" where email = $1', [testEmail])
  await db.end()
}
