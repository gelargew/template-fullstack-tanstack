import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { ROLES, type Role } from '@/db/schema/auth'

export type SessionUser = {
  id: string
  name: string
  email: string
  image: string | null
  role: Role
}

export type AppSession = { user: SessionUser } | null

/**
 * Reads the session on the server from the incoming cookie header. This is a
 * server function rather than a client `useSession()` call so that route guards
 * can run in `beforeLoad` during SSR — the user never sees a protected page
 * flash before being redirected.
 */
export const fetchSession = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AppSession> => {
    // Imported lazily so the server-only auth module never enters the client graph.
    const { auth } = await import('./auth')
    return toAppSession(await auth.api.getSession({ headers: getRequest().headers }))
  },
)

/**
 * Narrows better-auth's session to the fields the UI needs. Keeping this in one
 * place means the route guard and the oRPC context can never disagree about
 * what "signed in" looks like.
 */
export function toAppSession(
  result: {
    user?: {
      id?: string
      name?: string
      email?: string
      image?: string | null
      // better-auth types additional fields as plain `string`.
      role?: string
    }
  } | null,
): AppSession {
  const user = result?.user
  if (!user?.id || !user.email) return null
  return {
    user: {
      id: user.id,
      name: user.name ?? user.email,
      email: user.email,
      image: user.image ?? null,
      role: isRole(user.role) ? user.role : 'user',
    },
  }
}

function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as ReadonlyArray<string>).includes(value)
}

export const sessionQueryKey = ['session'] as const

export const sessionQueryOptions = () =>
  queryOptions({
    queryKey: sessionQueryKey,
    queryFn: () => fetchSession(),
    // The session is revalidated by `router.invalidate()` after sign-in/out,
    // so there is no reason to refetch it on every mount.
    staleTime: 5 * 60 * 1000,
  })
