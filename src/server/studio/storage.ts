import { Storage } from '@google-cloud/storage'
import { env } from '@/lib/env.server'
import { parseGcsCredentials } from './credentials'

let client: Storage | undefined
function bucket() {
  if (!env.GCS_BUCKET) throw new Error('GCS_BUCKET is required to read cloud media.')
  client ??= new Storage({
    projectId: env.GCS_PROJECT_ID,
    credentials: parseGcsCredentials(env.GCS_CREDENTIALS_JSON, env.GCS_CREDENTIALS_BASE64),
  })
  return client.bucket(env.GCS_BUCKET)
}
export function publicMediaUrl(data: string): string | null {
  if (data.startsWith('data:image/png;base64,')) return null
  const prefix = `gs://${env.GCS_BUCKET}/`
  if (!env.GCS_BUCKET || !data.startsWith(prefix))
    throw new Error('Invalid media storage location.')
  const object = data.slice(prefix.length)
  if (!object || object.split('/').some((part) => part === '..'))
    throw new Error('Invalid media object.')
  return `https://storage.googleapis.com/${env.GCS_BUCKET}/${object.split('/').map(encodeURIComponent).join('/')}`
}
export async function storeMedia(bytes: Buffer, object: string, contentType: string) {
  await bucket()
    .file(object)
    .save(bytes, {
      resumable: false,
      validation: 'crc32c',
      preconditionOpts: { ifGenerationMatch: 0 },
      metadata: { contentType, cacheControl: 'public, max-age=31536000, immutable' },
    })
  return `gs://${env.GCS_BUCKET}/${object}`
}
export async function storeArtwork(image: { data: string; width: number; height: number }) {
  if (!env.GCS_BUCKET) return image
  const data = await storeMedia(
    Buffer.from(image.data.split(',')[1], 'base64'),
    `artwork/${crypto.randomUUID()}.png`,
    'image/png',
  )
  return { ...image, data }
}
export async function loadArtwork(data: string) {
  if (!publicMediaUrl(data)) return data
  const object = data.slice(`gs://${env.GCS_BUCKET}/`.length)
  const [bytes] = await bucket().file(object).download({ validation: 'crc32c' })
  return `data:image/png;base64,${bytes.toString('base64')}`
}
