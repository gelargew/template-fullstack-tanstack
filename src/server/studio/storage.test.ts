import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  download: vi.fn(),
  file: vi.fn(),
  bucket: vi.fn(),
}))
vi.mock('@google-cloud/storage', () => ({
  Storage: class {
    bucket = mocks.bucket
  },
}))
vi.mock('@/lib/env.server', () => ({
  env: { GCS_BUCKET: 'bca-test-media', GCS_PROJECT_ID: 'test' },
}))

import { loadArtwork, publicMediaUrl, storeArtwork } from './storage'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.bucket.mockReturnValue({ file: mocks.file })
  mocks.file.mockReturnValue({ save: mocks.save, download: mocks.download })
})
describe('GCS media storage', () => {
  it('keeps legacy inline assets readable', async () => {
    const data = 'data:image/png;base64,YQ=='
    expect(await loadArtwork(data)).toBe(data)
    expect(publicMediaUrl(data)).toBeNull()
    expect(mocks.download).not.toHaveBeenCalled()
  })
  it('uploads immutable PNGs and stores only a cloud locator', async () => {
    const stored = await storeArtwork({ data: 'data:image/png;base64,YQ==', width: 1, height: 1 })
    expect(stored.data).toMatch(/^gs:\/\/bca-test-media\/artwork\/.+\.png$/)
    expect(mocks.save).toHaveBeenCalledWith(
      Buffer.from('a'),
      expect.objectContaining({ preconditionOpts: { ifGenerationMatch: 0 }, validation: 'crc32c' }),
    )
    expect(publicMediaUrl(stored.data)).toMatch(
      /^https:\/\/storage.googleapis.com\/bca-test-media\/artwork\//,
    )
  })
  it('loads cloud bytes for AI references and the export renderer', async () => {
    mocks.download.mockResolvedValue([Buffer.from('a')])
    expect(await loadArtwork('gs://bca-test-media/artwork/test.png')).toBe(
      'data:image/png;base64,YQ==',
    )
    expect(mocks.file).toHaveBeenCalledWith('artwork/test.png')
  })
  it('rejects unrelated buckets and arbitrary remote URLs', () => {
    for (const input of [
      'https://example.com/image.png',
      'gs://other/image.png',
      'gs://bca-test-media/../secret',
    ])
      expect(() => publicMediaUrl(input)).toThrow()
  })
  it('surfaces upload failures instead of silently falling back to the database', async () => {
    mocks.save.mockRejectedValueOnce(new Error('Storage unavailable'))
    await expect(
      storeArtwork({ data: 'data:image/png;base64,YQ==', width: 1, height: 1 }),
    ).rejects.toThrow('Storage unavailable')
  })
})
