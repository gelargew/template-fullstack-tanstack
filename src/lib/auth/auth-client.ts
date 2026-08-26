import { inferAdditionalFields } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import type { Auth } from './auth'

/**
 * No `baseURL`: the client is always served from the same origin as the API,
 * so relative requests are correct in dev, preview and production alike.
 *
 * `inferAdditionalFields` is what makes `session.user.role` typed on the client.
 */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<Auth>()],
})

export const { signIn, signUp, signOut, useSession } = authClient
