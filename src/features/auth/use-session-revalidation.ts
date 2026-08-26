import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { sessionQueryKey } from '@/lib/auth/session'

/**
 * Call after any change to who is signed in.
 *
 * It does not navigate. It marks the cached session stale and re-runs the
 * router, which makes the route guards re-evaluate with the new session and
 * redirect on their own — `(auth)` sends a signed-in visitor to the dashboard,
 * `dashboard` sends a signed-out one to `/sign-in`.
 *
 * Navigating here as well would start a second navigation racing the guard's,
 * and the two would fight over the destination.
 */
export function useSessionRevalidation() {
  const router = useRouter()
  const queryClient = useQueryClient()

  return async function revalidateSession() {
    await queryClient.invalidateQueries({ queryKey: sessionQueryKey })
    await router.invalidate()
  }
}
