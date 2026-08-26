import dotenv from 'dotenv'
import { defineConfig } from 'drizzle-kit'

// Only fall back to the dotenv files when nothing was supplied. An explicit
// `DATABASE_URL=… bun run db:migrate` must always win, or pointing migrations at
// a second database (CI, staging, an e2e run) silently hits the wrong one.
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: ['.env.local', '.env'], quiet: true })
}

export default defineConfig({
  out: './drizzle',
  schema: './src/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
})
