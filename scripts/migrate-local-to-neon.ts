import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { config } from 'dotenv'
import { Pool } from 'pg'

config({ path: ['.env.local', '.env'], quiet: true })
const sourceUrl =
  process.env.LOCAL_DATABASE_URL ?? 'postgresql://localhost:5432/bca_creative_studio'
const targetUrl = process.env.DATABASE_URL
assert(
  targetUrl && new URL(targetUrl).hostname.endsWith('.neon.tech'),
  'Target must be the configured Neon database.',
)
assert(
  ['localhost', '127.0.0.1', '[::1]'].includes(new URL(sourceUrl).hostname),
  'Source must be local.',
)
assert(process.env.GCS_BUCKET, 'Configure cloud media before migrating.')
const { publicMediaUrl, storeArtwork } = await import('../src/server/studio/storage')
const tables = [
  'user',
  'account',
  'session',
  'verification',
  'creative_asset',
  'creative_project',
  'creative_version',
  'creative_job',
] as const
const sourcePool = new Pool({ connectionString: sourceUrl })
const targetPool = new Pool({ connectionString: targetUrl })
const source = await sourcePool.connect()
const target = await targetPool.connect()
const backupDir = `artifacts/neon-migration-${new Date().toISOString().replace(/[:.]/g, '-')}`
await mkdir(backupDir, { recursive: true, mode: 0o700 })
try {
  await source.query('begin isolation level repeatable read read only')
  await source.query("set local time zone 'UTC'")
  const records: Record<string, Record<string, unknown>[]> = {}
  for (const table of tables) {
    const { rows } = await source.query(
      `select to_jsonb(t) as record from "${table}" t order by id`,
    )
    records[table] = rows.map((r) => r.record)
    await writeFile(`${backupDir}/${table}.json`, JSON.stringify(records[table]), { mode: 0o600 })
  }
  await source.query('commit')
  // Preflight every asset before changing any destination record.
  for (const asset of records.creative_asset) {
    if (String(asset.data).startsWith('data:image/png;base64,')) {
      const stored = await storeArtwork({
        data: String(asset.data),
        width: Number(asset.width),
        height: Number(asset.height),
      })
      asset.data = stored.data
    }
    const url = publicMediaUrl(String(asset.data))
    assert(url, `Asset ${asset.id} is not in GCS`)
    const response = await fetch(url)
    assert(response.ok, `Asset ${asset.id} is not publicly readable`)
    assert.equal(response.headers.get('content-type')?.split(';')[0], 'image/png')
    assert((await response.arrayBuffer()).byteLength > 0, `Asset ${asset.id} is empty`)
  }
  await target.query('begin')
  await target.query("set local time zone 'UTC'")
  await target.query("set local lock_timeout = '10s'")
  await target.query(
    `lock table ${tables.map((t) => `"${t}"`).join(', ')} in access exclusive mode`,
  )
  for (const table of tables) {
    const { rows } = await target.query(`select count(*)::int as count from "${table}"`)
    assert.equal(
      rows[0].count,
      0,
      `Destination ${table} is not empty; refusing to overwrite records`,
    )
  }
  for (const table of tables) {
    for (const row of records[table]) {
      await target.query(
        `insert into "${table}" select * from json_populate_record(null::"${table}", $1::json)`,
        [JSON.stringify(row)],
      )
    }
    const imported = await target.query(
      `select to_jsonb(t) as record from "${table}" t order by id`,
    )
    assert.deepEqual(
      imported.rows.map((r) => r.record),
      records[table],
      `Data mismatch for ${table}`,
    )
  }
  await target.query('commit')
  const summary = Object.fromEntries(tables.map((t) => [t, records[t].length]))
  await writeFile(
    `${backupDir}/result.json`,
    JSON.stringify(
      { migrated: true, publicAssetsVerified: records.creative_asset.length, counts: summary },
      null,
      2,
    ),
  )
  console.log(JSON.stringify({ migrated: true, counts: summary, backupDir }, null, 2))
} catch (error) {
  await source.query('rollback').catch(() => {})
  await target.query('rollback').catch(() => {})
  // Database error details can include row values; never print them.
  console.error(
    'Migration failed; the destination transaction was rolled back. Local backup:',
    backupDir,
  )
  if (error instanceof assert.AssertionError) console.error(error.message.split('\n')[0])
  process.exitCode = 1
} finally {
  source.release()
  target.release()
  await Promise.all([sourcePool.end(), targetPool.end()])
}
