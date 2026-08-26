import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { env } from '@/lib/env.server'
import * as schema from './schema'

// Reuse the pool across HMR reloads in dev, otherwise every file save leaks
// another set of Postgres connections until the server refuses new ones.
const globalForDb = globalThis as unknown as { __pool?: Pool }

const pool = globalForDb.__pool ?? new Pool({ connectionString: env.DATABASE_URL })
if (process.env.NODE_ENV !== 'production') globalForDb.__pool = pool

export const db = drizzle(pool, { schema })
export type DB = typeof db
export { schema }
