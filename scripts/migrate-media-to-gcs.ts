import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { config } from 'dotenv'
import { Pool } from 'pg'

config({ path: ['.env.local', '.env'], quiet: true })
assert(process.env.GCS_BUCKET, 'Set GCS_BUCKET before migrating media.')
const { storeArtwork, publicMediaUrl } = await import('../src/server/studio/storage')
const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const backup = `artifacts/gcs-migration-${new Date().toISOString().replace(/[:.]/g, '-')}`
await mkdir(backup, { recursive: true })
try {
  const { rows } = await pool.query<{ id: string; data: string; width: number; height: number }>(
    "select id, data, width, height from creative_asset where data like 'data:image/png;base64,%'",
  )
  for (const asset of rows) {
    const original = Buffer.from(asset.data.split(',')[1], 'base64')
    await writeFile(`${backup}/${asset.id}.png`, original)
    const stored = await storeArtwork(asset)
    const url = publicMediaUrl(stored.data)!
    const response = await fetch(url)
    assert(response.ok, `Public read failed for ${asset.id}: ${response.status}`)
    assert(
      Buffer.from(await response.arrayBuffer()).equals(original),
      `Bytes differ for ${asset.id}`,
    )
    await pool.query('update creative_asset set data = $1 where id = $2 and data = $3', [
      stored.data,
      asset.id,
      asset.data,
    ])
    console.log(JSON.stringify({ id: asset.id, url, migrated: true }))
  }
  console.log(`Migrated ${rows.length} assets. Local image backup: ${backup}`)
} finally {
  await pool.end()
}
