import { type DB, db } from '@/db'
import { auth } from '@/lib/auth/auth'
import { type AppSession, toAppSession } from '@/lib/auth/session'

export type ORPCContext = {
  db: DB
  headers: Headers
  session: AppSession
}

/**
 * Built once per request — by the HTTP handlers for browser calls, and by the
 * server-side client for calls made during SSR. Procedures read `context.db`
 * rather than importing `db` directly so a test can swap it out.
 */
export async function createORPCContext(headers: Headers): Promise<ORPCContext> {
  return {
    db,
    headers,
    session: toAppSession(await auth.api.getSession({ headers })),
  }
}
