import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { createORPCClient } from '@orpc/client'
import { RPCLink } from '@orpc/client/fetch'
import { config } from 'dotenv'
import { unzipSync } from 'fflate'
import sharp from 'sharp'
import { defaultSettings } from '../src/db/schema/studio'
import type { AppRouterClient } from '../src/server/router'

// Explicit opt-in only: this script makes two billable image requests.
config({ path: ['.env.local', '.env'], quiet: true })
assert(process.env.OPENAI_API_KEY, 'Configure OPENAI_API_KEY before running the live test.')
const port = 3212
const base = `http://localhost:${port}`
const outputDir = resolve('artifacts/live-ai', new Date().toISOString().replace(/[:.]/g, '-'))
const database =
  process.env.E2E_DATABASE_URL ?? 'postgresql://localhost:5432/bca_creative_studio_e2e'
assert(database !== process.env.DATABASE_URL, 'Live tests must use a separate E2E_DATABASE_URL.')
const server = spawn('node', ['.output/server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(port),
    APP_URL: base,
    DATABASE_URL: database,
    NODE_ENV: 'production',
    BETTER_AUTH_SECRET: crypto.randomUUID() + crypto.randomUUID(),
  },
  stdio: 'ignore',
})
let cookie = ''
const authenticatedFetch: typeof fetch = async (input, init) => {
  const headers = new Headers(init?.headers)
  headers.set('origin', base)
  if (cookie) headers.set('cookie', cookie)
  const result = await fetch(input, { ...init, headers })
  const cookies = result.headers.getSetCookie()
  if (cookies.length) cookie = cookies.map((c) => c.split(';')[0]).join('; ')
  return result
}
const rpc: AppRouterClient = createORPCClient(
  new RPCLink({ url: `${base}/api/orpc`, fetch: authenticatedFetch }),
)
const started = Date.now()
const steps: { name: string; elapsedSeconds: number }[] = []
function passed(name: string) {
  const result = { name, elapsedSeconds: Math.round((Date.now() - started) / 1000) }
  steps.push(result)
  console.log(JSON.stringify({ passed: true, ...result }))
}
try {
  let ready = false
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(base)
      ready = response.ok
      if (ready) break
    } catch {
      /* Wait for startup. */
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  assert(ready, 'Production server failed to start.')
  await mkdir(outputDir, { recursive: true })
  const signup = await authenticatedFetch(`${base}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: 'Live AI E2E',
      email: `live-${crypto.randomUUID()}@bca-studio.test`,
      password: `${crypto.randomUUID()}!Aa1`,
    }),
  })
  assert.equal(signup.status, 200, 'Test signup failed')
  assert.equal((await rpc.studio.capabilities()).ai, true)
  passed('Authenticated production RPC with real AI enabled')
  const project = await rpc.studio.create({
    name: 'Live AI — Everyday possibilities',
    brief:
      'A refined dimensional illustration of an optimistic modern Indonesian city, with elegant rounded architecture and one sculptural blue sphere. BCA blue, navy, white and ice blue. Premium studio lighting. No people. No text or logos. Keep the left and lower edges quiet.',
    settings: {
      ...structuredClone(defaultSettings),
      composition: {
        ...defaultSettings.composition,
        headline: 'Kemungkinan baru.',
        subtitle: 'Untuk setiap langkah Anda.',
        cta: 'Jelajahi sekarang',
      },
    },
  })
  const requestId = crypto.randomUUID()
  console.log('Generating artwork without references…')
  await rpc.studio.generate({ id: project.id, requestId, instruction: '' })
  let state = await rpc.studio.get({ id: project.id })
  const generated = state.jobs.find((j) => j.id === requestId)
  assert.equal(generated?.status, 'completed', generated?.error ?? 'Generation did not complete')
  assert(generated.assetId)
  assert.equal(state.project.settings.artworkId, generated.assetId)
  const artworkResponse = await authenticatedFetch(`${base}/api/media/${generated.assetId}`)
  assert(artworkResponse.ok)
  const artwork = Buffer.from(await artworkResponse.arrayBuffer())
  const metadata = await sharp(artwork).metadata()
  assert(metadata.width && metadata.height && metadata.width >= 1024)
  await writeFile(join(outputDir, 'original-artwork.png'), artwork)
  passed('Real generation with default BCA guide and persistent artwork')
  await rpc.studio.generate({ id: project.id, requestId, instruction: '' })
  state = await rpc.studio.get({ id: project.id })
  assert.equal(state.jobs.length, 1)
  passed('Idempotent replay does not create another generation')
  const reference = await rpc.studio.upload({
    name: 'Live test unified reference',
    tags: 'blue, city',
    collection: 'Live E2E',
    data: `data:image/png;base64,${artwork.toString('base64')}`,
  })
  await rpc.studio.save({
    id: project.id,
    version: state.project.version,
    name: state.project.name,
    brief: state.project.brief,
    settings: { ...state.project.settings, referenceIds: [reference.id] },
  })
  const refinementId = crypto.randomUUID()
  console.log('Refining artwork with a unified reference…')
  await rpc.studio.generate({
    id: project.id,
    requestId: refinementId,
    instruction:
      'Lighten the sky and add a subtle warm glow to the architecture. Keep the scene, subject, composition and BCA blue palette consistent. No text.',
  })
  state = await rpc.studio.get({ id: project.id })
  const refined = state.jobs.find((j) => j.id === refinementId)
  assert.equal(refined?.status, 'completed', refined?.error ?? 'Refinement did not complete')
  assert(refined.assetId)
  assert.notEqual(refined.assetId, generated.assetId)
  assert.equal(state.project.settings.artworkId, refined.assetId)
  const refinedImage = Buffer.from(
    await (await authenticatedFetch(`${base}/api/media/${refined.assetId}`)).arrayBuffer(),
  )
  assert(!refinedImage.equals(artwork))
  await writeFile(join(outputDir, 'refined-artwork.png'), refinedImage)
  passed('Real reference-based refinement keeps both directions')
  const exported = await rpc.studio.export({
    id: project.id,
    sizes: ['1080x1080', '1080x1920', '1920x1080'],
    format: 'png',
  })
  const zip = Buffer.from(exported.data, 'base64')
  await writeFile(join(outputDir, exported.name), zip)
  const files = unzipSync(zip)
  assert.equal(Object.keys(files).length, 3)
  for (const [name, bytes] of Object.entries(files)) {
    const dimensions = name.match(/(\d+)x(\d+)\.png$/)!
    const meta = await sharp(bytes).metadata()
    assert.equal(meta.width, Number(dimensions[1]))
    assert.equal(meta.height, Number(dimensions[2]))
    assert.equal(meta.format, 'png')
    await writeFile(join(outputDir, name), bytes)
  }
  const jpeg = await rpc.studio.export({ id: project.id, sizes: ['1920x1080'], format: 'jpg' })
  assert.equal((await sharp(Buffer.from(jpeg.data, 'base64')).metadata()).format, 'jpeg')
  await writeFile(join(outputDir, jpeg.name), Buffer.from(jpeg.data, 'base64'))
  passed('Three exact-size PNG outputs, ZIP and JPEG exports')
  assert(state.versions.length >= 2)
  const originalVersion = state.versions.find((v) => v.label === 'New direction')!
  const restored = await rpc.studio.restore({
    id: project.id,
    versionId: originalVersion.id,
    version: state.project.version,
  })
  assert.equal(restored.settings.artworkId, generated.assetId)
  assert.equal(restored.settings.composition.headline, 'Kemungkinan baru.')
  passed('Original artwork and exact copy restored from version history')
  await writeFile(
    join(outputDir, 'result.json'),
    JSON.stringify(
      {
        passed: true,
        projectId: project.id,
        steps,
        models: {
          text: process.env.OPENAI_TEXT_MODEL ?? 'gpt-6-luna',
          image: process.env.OPENAI_IMAGE_MODEL ?? 'gpt-image-2.5-sunburst',
        },
      },
      null,
      2,
    ),
  )
  console.log(`Live E2E passed. Artifacts: ${outputDir}`)
} catch (error) {
  await mkdir(outputDir, { recursive: true })
  await writeFile(
    join(outputDir, 'result.json'),
    JSON.stringify(
      { passed: false, steps, error: error instanceof Error ? error.message : 'Unknown failure' },
      null,
      2,
    ),
  )
  throw error
} finally {
  if (server.exitCode === null) {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => server.kill('SIGKILL'), 3000)
      server.once('exit', () => {
        clearTimeout(timer)
        resolve()
      })
      server.kill('SIGTERM')
    })
  }
}
