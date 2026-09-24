import { type ChildProcess, spawn } from 'node:child_process'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

/**
 * Boots a real, isolated stack once for the whole e2e run:
 *
 *   1. wipes and re-migrates a dedicated database
 *   2. starts the **production** server (`.output/server/index.mjs`)
 *
 * The production entry is deliberate: it is the only thing that exercises
 * `src/server.ts` installing the in-process oRPC client on `globalThis`, which
 * is what makes route loaders skip HTTP. `vite dev` would hide a break there.
 *
 * Tests create their own users, so there is no shared seed state to reason about.
 */

const PORT = Number(process.env.E2E_PORT ?? 3210)
export const BASE_URL = `http://localhost:${PORT}`
export const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://localhost:5432/bca_creative_studio_e2e'

let server: ChildProcess | undefined

/**
 * Reset and migrate in-process against an explicit connection string.
 *
 * Deliberately not `bunx drizzle-kit migrate`: that reads `drizzle.config.ts`,
 * which loads the dotenv files, and a stray `.env.local` can point the migration
 * at the wrong database. It also exits 0 when it cannot connect.
 */
async function resetAndMigrate() {
  const pool = new Pool({ connectionString: DATABASE_URL })
  try {
    // Both schemas: `public` holds the tables, but drizzle keeps its migration
    // journal in a separate `drizzle` schema. Dropping only `public` leaves the
    // journal claiming everything is applied, and the next run silently comes up
    // with an empty database.
    await pool.query(`
      drop schema if exists public cascade;
      drop schema if exists drizzle cascade;
      create schema public;
    `)

    await migrate(drizzle(pool), { migrationsFolder: './drizzle' })

    const { rows } = await pool.query<{ tablename: string }>(
      `select tablename from pg_tables where schemaname = 'public'`,
    )
    const tables = rows.map((row) => row.tablename).sort()
    const expected = [
      'account',
      'creative_project',
      'creative_asset',
      'creative_version',
      'creative_job',
      'session',
      'user',
      'verification',
    ]
    for (const table of expected) {
      if (!tables.includes(table)) {
        throw new Error(
          `Migration did not create "${table}" in ${DATABASE_URL} (got: ${tables.join(', ') || 'none'})`,
        )
      }
    }
  } finally {
    await pool.end()
  }
}

async function waitForServer(timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(BASE_URL, { redirect: 'manual' })
      if (response.status > 0) return
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`Server did not start on ${BASE_URL} within ${timeoutMs}ms`)
}

/**
 * Vitest sets `TEST=true` (and `VITEST=*`) in its own process. better-auth reads
 * `TEST` via `isTest()` and, when it is set, flips `skipOriginCheck: true` —
 * silently disabling CSRF and origin validation.
 *
 * Inheriting those markers would mean the suite exercises a *weaker* server than
 * production and every CSRF assertion would pass vacuously. Strip them.
 */
function serverEnv(overrides: Record<string, string>) {
  const inherited: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) continue
    if (key === 'TEST' || key === 'NODE_ENV' || key.startsWith('VITEST')) continue
    inherited[key] = value
  }
  return { ...inherited, ...overrides }
}

export async function setup() {
  await resetAndMigrate()

  const env = {
    DATABASE_URL,
    BETTER_AUTH_SECRET: 'e2e-secret-not-used-outside-tests-0123456789',
    APP_URL: BASE_URL,
    NODE_ENV: 'production',
    PORT: String(PORT),
    // A whole suite hammers /api/auth from one address and would otherwise trip
    // better-auth's per-IP limiter. See AUTH_RATE_LIMIT in .env.example.
    AUTH_RATE_LIMIT: 'off',
    OPENAI_API_KEY: '',
    GCS_BUCKET: '',
    GCS_PROJECT_ID: '',
    GCS_CREDENTIALS_JSON: '',
    GCS_CREDENTIALS_BASE64: '',
  }

  server = spawn('node', ['.output/server/index.mjs'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: serverEnv(env),
  })

  // Surface server-side crashes instead of letting tests time out mysteriously.
  const log: Array<string> = []
  server.stdout?.on('data', (chunk) => log.push(String(chunk)))
  server.stderr?.on('data', (chunk) => log.push(String(chunk)))
  server.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`\n[e2e] server exited ${code}:\n${log.join('')}`)
    }
  })

  await waitForServer()
}

export async function teardown() {
  const child = server
  if (!child || child.exitCode !== null) return

  // Await the exit rather than firing SIGTERM and hoping: an unreaped child
  // holds the pipes open and vitest never exits, which hangs CI.
  await new Promise<void>((resolve) => {
    const force = setTimeout(() => child.kill('SIGKILL'), 3000)
    child.once('exit', () => {
      clearTimeout(force)
      resolve()
    })
    child.kill('SIGTERM')
  })
}
