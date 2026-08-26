import { request as httpRequest } from 'node:http'
import { createORPCClient } from '@orpc/client'
import { RPCLink } from '@orpc/client/fetch'
import { Pool } from 'pg'
import type { AppRouterClient } from '@/server/router'
import { BASE_URL, DATABASE_URL } from './global-setup'

/**
 * A browser stand-in: one cookie jar, one `fetch`, and an oRPC client that
 * speaks the *same* RPC transport the app uses. Testing through this instead of
 * `/api/v1` is the point — RPC is what real users exercise.
 */

function createCookieJar() {
  const jar = new Map<string, string>()

  return {
    header() {
      return [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
    },
    capture(response: Response) {
      for (const raw of response.headers.getSetCookie()) {
        const [pair] = raw.split(';')
        const separator = pair.indexOf('=')
        if (separator === -1) continue
        const name = pair.slice(0, separator).trim()
        const value = pair.slice(separator + 1).trim()
        // An empty value is how a server deletes a cookie.
        if (value === '') jar.delete(name)
        else jar.set(name, value)
      }
    },
    clear() {
      jar.clear()
    },
  }
}

export type Session = ReturnType<typeof createSession>

export function createSession() {
  const jar = createCookieJar()

  const fetchWithJar: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers)
    const cookie = jar.header()
    if (cookie) headers.set('cookie', cookie)
    // better-auth rejects state-changing requests without a trusted Origin.
    if (!headers.has('origin')) headers.set('origin', BASE_URL)

    const response = await fetch(input, { ...init, headers, redirect: 'manual' })
    jar.capture(response)
    return response
  }

  const rpc: AppRouterClient = createORPCClient(
    new RPCLink({ url: `${BASE_URL}/api/orpc`, fetch: fetchWithJar }),
  )

  async function authApi(path: string, body: unknown) {
    const response = await fetchWithJar(`${BASE_URL}/api/auth/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const text = await response.text()
    return {
      status: response.status,
      body: text ? (JSON.parse(text) as Record<string, unknown>) : undefined,
    }
  }

  return {
    jar,
    fetch: fetchWithJar,
    rpc,
    signUp: (input: { name: string; email: string; password: string; role?: string }) =>
      authApi('sign-up/email', input),
    signIn: (input: { email: string; password: string }) => authApi('sign-in/email', input),
    signOut: () => authApi('sign-out', {}),
    /** Follows no redirects, so guards can be asserted on directly. */
    visit: (path: string) => fetchWithJar(`${BASE_URL}${path}`),
  }
}

/**
 * Direct database access, for the two things HTTP legitimately cannot do:
 * bootstrapping the first admin, and asserting persisted state.
 */
export function createDb() {
  const pool = new Pool({ connectionString: DATABASE_URL })
  return {
    async promoteToAdmin(email: string) {
      await pool.query(`update "user" set role = 'admin' where email = $1`, [email])
    },
    async query<T extends Record<string, unknown>>(sql: string, params: Array<unknown> = []) {
      const result = await pool.query<T>(sql, params)
      return result.rows
    },
    close: () => pool.end(),
  }
}

/**
 * Sends a request with *exactly* the headers given, via `node:http`.
 *
 * `fetch` cannot be used to test CSRF: `Origin` is a forbidden header, and
 * undici silently replaces a supplied value with the request's real origin — so
 * a forged-origin test would quietly pass against a trusted origin.
 */
export function rawRequest(options: {
  method: string
  path: string
  headers: Record<string, string>
  body?: string
}) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const url = new URL(options.path, BASE_URL)
    const request = httpRequest(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method: options.method,
        headers: {
          ...options.headers,
          ...(options.body ? { 'content-length': Buffer.byteLength(options.body) } : {}),
        },
      },
      (response) => {
        let body = ''
        response.on('data', (chunk) => {
          body += chunk
        })
        response.on('end', () => resolve({ status: response.statusCode ?? 0, body }))
      },
    )
    request.on('error', reject)
    if (options.body) request.write(options.body)
    request.end()
  })
}

/**
 * Resolves a `Location` header to a path. The server emits relative locations,
 * so `new URL(location)` on its own throws.
 */
export function locationPath(response: Response) {
  const location = response.headers.get('location')
  if (!location) throw new Error(`No Location header on ${response.status} response`)
  const url = new URL(location, BASE_URL)
  return url.pathname + url.search
}

/** Follows redirects one hop at a time so each can be asserted. */
export async function follow(session: Session, path: string, max = 5) {
  let response = await session.visit(path)
  const chain = [path]

  for (let hop = 0; hop < max && (response.status === 307 || response.status === 302); hop += 1) {
    const next = locationPath(response)
    chain.push(next)
    response = await session.visit(next)
  }

  if (response.status === 307 || response.status === 302) {
    throw new Error(`Redirect loop: ${chain.join(' → ')}`)
  }
  return { response, chain }
}

/** Unique per test file + call, so tests never collide on unique columns. */
let counter = 0
export function uniqueEmail(prefix: string) {
  counter += 1
  return `${prefix}-${process.pid}-${counter}@example.test`
}
export function uniqueSku(prefix: string) {
  counter += 1
  return `${prefix}-${process.pid}-${counter}`.toUpperCase()
}
