import { safe } from '@orpc/client'
import { unzipSync } from 'fflate'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'
import { defaultSettings } from '@/db/schema/studio'
import { createSession, type Session, uniqueEmail } from './setup/client'

let owner: Session, stranger: Session
beforeAll(async () => {
  owner = createSession()
  stranger = createSession()
  for (const [index, session] of [owner, stranger].entries())
    await session.signUp({
      name: 'Studio tester',
      email: uniqueEmail(`studio${index}`),
      password: 'password1234',
    })
})
const newProject = () =>
  owner.rpc.studio.create({
    name: 'Everyday possibilities',
    brief: 'A refined blue visual',
    settings: structuredClone(defaultSettings),
  })

describe('private creative workspace', () => {
  it('rejects anonymous API access', async () => {
    const { error } = await safe(createSession().rpc.studio.list({ q: '', page: 1 }))
    expect(error).toMatchObject({ status: 401 })
  })
  it('isolates projects and checks ownership on all project operations', async () => {
    const p = await newProject()
    expect((await stranger.rpc.studio.list({ q: p.name, page: 1 })).data).toHaveLength(0)
    for (const attempt of [
      () => stranger.rpc.studio.get({ id: p.id }),
      () => stranger.rpc.studio.duplicate({ id: p.id }),
      () => stranger.rpc.studio.remove({ id: p.id }),
      () => stranger.rpc.studio.checkpoint({ id: p.id }),
      () => stranger.rpc.studio.export({ id: p.id, sizes: ['1080x1080'], format: 'png' }),
    ])
      await expect(attempt()).rejects.toMatchObject({ status: 404 })
  })
  it('saves with optimistic concurrency and restores a version', async () => {
    const p = await newProject()
    const version = await owner.rpc.studio.checkpoint({ id: p.id })
    const input = {
      id: p.id,
      name: p.name,
      brief: 'Updated brief',
      settings: p.settings,
      version: p.version,
    }
    const results = await Promise.all([
      safe(owner.rpc.studio.save(input)),
      safe(owner.rpc.studio.save(input)),
    ])
    expect(results.filter((r) => !r.error)).toHaveLength(1)
    expect(results.find((r) => r.error)?.error).toMatchObject({ status: 409 })
    const updated = await owner.rpc.studio.get({ id: p.id })
    expect(updated.project.brief).toBe('Updated brief')
    const restored = await owner.rpc.studio.restore({
      id: p.id,
      versionId: version.id,
      version: updated.project.version,
    })
    expect(restored.brief).toBe(p.brief)
    expect((await owner.rpc.studio.get({ id: p.id })).versions).toHaveLength(2)
  })
  it('stores, searches, edits and protects image assets', async () => {
    const png = await sharp({
      create: { width: 640, height: 480, channels: 3, background: '#005caa' },
    })
      .png()
      .toBuffer()
    const asset = await owner.rpc.studio.upload({
      name: 'Blue test reference',
      tags: 'blue',
      collection: 'Test',
      data: `data:image/png;base64,${png.toString('base64')}`,
    })
    expect([asset.width, asset.height]).toEqual([640, 480])
    expect(
      (await owner.rpc.studio.assets({ q: 'Blue test reference', page: 1 })).data.map((a) => a.id),
    ).toContain(asset.id)
    await owner.rpc.studio.updateAsset({
      id: asset.id,
      name: 'Renamed reference',
      tags: 'optimistic',
      collection: 'Directions',
    })
    expect(
      (await owner.rpc.studio.assets({ q: 'optimistic', page: 1 })).data.map((a) => a.id),
    ).toContain(asset.id)
    expect((await stranger.visit(`/api/media/${asset.id}`)).status).toBe(404)
    expect((await createSession().visit(`/api/media/${asset.id}`)).status).toBe(401)
    const media = await owner.visit(`/api/media/${asset.id}`)
    expect(media.status).toBe(200)
    expect(media.headers.get('content-type')).toBe('image/png')
    const attempt = await safe(
      stranger.rpc.studio.create({
        name: 'Cross-user',
        brief: '',
        settings: { ...defaultSettings, referenceIds: [asset.id] },
      }),
    )
    expect(attempt.error).toMatchObject({ status: 400 })
    const mutation = await safe(
      stranger.rpc.studio.updateAsset({ id: asset.id, name: 'No', tags: '', collection: '' }),
    )
    expect(mutation.error).toMatchObject({ status: 404 })
  })
  it('rejects corrupt image uploads', async () => {
    const result = await safe(
      owner.rpc.studio.upload({
        name: 'Bad',
        tags: '',
        collection: '',
        data: 'data:image/png;base64,SGVsbG8=',
      }),
    )
    expect(result.error).toMatchObject({ status: 400 })
  })
  it('exports all chosen formats at exact dimensions, with custom copy per size', async () => {
    const p = await newProject()
    await owner.rpc.studio.save({
      id: p.id,
      version: p.version,
      name: p.name,
      brief: p.brief,
      settings: {
        ...p.settings,
        composition: {
          ...p.settings.composition,
          headline: 'Kemungkinan baru',
          cta: 'Mulai sekarang',
        },
        overrides: { '1080x1920': { ...p.settings.composition, headline: 'A taller story' } },
      },
    })
    const result = await owner.rpc.studio.export({
      id: p.id,
      sizes: ['1080x1080', '1080x1920', '1920x1080'],
      format: 'png',
    })
    expect(result.mime).toBe('application/zip')
    const files = unzipSync(Buffer.from(result.data, 'base64'))
    expect(Object.keys(files)).toHaveLength(3)
    for (const [name, bytes] of Object.entries(files)) {
      const dimensions = name.match(/(\d+)x(\d+)\.png$/)!
      const meta = await sharp(bytes).metadata()
      expect([meta.width, meta.height]).toEqual([Number(dimensions[1]), Number(dimensions[2])])
    }
    const jpeg = await owner.rpc.studio.export({ id: p.id, sizes: ['1080x1080'], format: 'jpg' })
    expect(jpeg.mime).toBe('image/jpeg')
    expect((await sharp(Buffer.from(jpeg.data, 'base64')).metadata()).format).toBe('jpeg')
    expect(
      (await safe(owner.rpc.studio.export({ id: p.id, sizes: ['999x999'], format: 'png' }))).error,
    ).toMatchObject({ status: 400 })
  })
  it('persists automatic purpose, manual changes and exact offer copy through versions and exports', async () => {
    const p = await owner.rpc.studio.create({
      name: 'Purpose test',
      brief: 'Promo cashback QRIS untuk Ramadan',
      settings: {
        ...defaultSettings,
        composition: {
          ...defaultSettings.composition,
          headline: 'Belanja lebih mudah',
          offer: '20%',
          details: '1–30 September',
        },
      },
    })
    expect(p.settings.composition.purpose).toBe('promo')
    const snapshot = await owner.rpc.studio.checkpoint({ id: p.id })
    const saved = await owner.rpc.studio.save({
      id: p.id,
      version: p.version,
      name: p.name,
      brief: p.brief,
      settings: { ...p.settings, purpose: 'education' },
    })
    expect(saved.settings.composition.purpose).toBe('education')
    const restored = await owner.rpc.studio.restore({
      id: p.id,
      version: saved.version,
      versionId: snapshot.id,
    })
    expect(restored.settings.composition).toMatchObject({
      purpose: 'promo',
      offer: '20%',
      details: '1–30 September',
    })
    const exported = await owner.rpc.studio.export({
      id: p.id,
      sizes: ['1080x1080', '1080x1920', '1920x1080'],
      format: 'png',
    })
    expect(Object.keys(unzipSync(Buffer.from(exported.data, 'base64')))).toHaveLength(3)
  })
  it('duplicates a project and deletes it without affecting the original', async () => {
    const p = await newProject()
    const copy = await owner.rpc.studio.duplicate({ id: p.id })
    expect(copy.id).not.toBe(p.id)
    expect(copy.settings).toEqual(p.settings)
    await owner.rpc.studio.remove({ id: copy.id })
    expect((await safe(owner.rpc.studio.get({ id: copy.id }))).error).toMatchObject({ status: 404 })
    expect((await owner.rpc.studio.get({ id: p.id })).project.id).toBe(p.id)
  })
  it('gates unconfigured AI instead of simulating a generated result', async () => {
    const capability = await owner.rpc.studio.capabilities()
    expect(capability.ai).toBe(false)
    const p = await newProject()
    expect(
      (
        await safe(
          owner.rpc.studio.generate({ id: p.id, requestId: crypto.randomUUID(), instruction: '' }),
        )
      ).error,
    ).toMatchObject({ status: 412 })
  })
})
