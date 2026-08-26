import { ORPCError, os } from '@orpc/server'
import { logger } from '@/lib/logger'
import type { ORPCContext } from './context'

const base = os.$context<ORPCContext>()

/**
 * One place to see every call, how long it took, and whether it failed. Replace
 * `logger` with your platform's transport and the whole API is instrumented.
 */
const withLogging = base.use(async ({ context, path, next }) => {
  const start = performance.now()
  const route = path.join('.')
  try {
    const result = await next()
    logger.debug('rpc ok', {
      route,
      ms: Math.round(performance.now() - start),
      userId: context.session?.user.id,
    })
    return result
  } catch (error) {
    logger.error('rpc fail', {
      route,
      ms: Math.round(performance.now() - start),
      userId: context.session?.user.id,
      error: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
})

/** Anyone, signed in or not. */
export const publicProcedure = withLogging

/** Requires a session. `context.user` is non-null and typed from here down. */
export const protectedProcedure = withLogging.use(({ context, next }) => {
  if (!context.session) {
    throw new ORPCError('UNAUTHORIZED', { message: 'You must be signed in.' })
  }
  return next({ context: { ...context, user: context.session.user } })
})

/** Requires `user.role === 'admin'`. */
export const adminProcedure = protectedProcedure.use(({ context, next }) => {
  if (context.user.role !== 'admin') {
    throw new ORPCError('FORBIDDEN', { message: 'Admins only.' })
  }
  return next()
})
