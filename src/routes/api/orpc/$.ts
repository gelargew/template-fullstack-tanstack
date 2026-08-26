import { RPCHandler } from '@orpc/server/fetch'
import { createFileRoute } from '@tanstack/react-router'
import { createORPCContext } from '@/lib/orpc/context'
import { router } from '@/server/router'

/** RPC transport used by the browser. Typed end to end; not meant to be stable. */
const handler = new RPCHandler(router)

async function handle({ request }: { request: Request }) {
  const { response } = await handler.handle(request, {
    prefix: '/api/orpc',
    context: await createORPCContext(request.headers),
  })
  return response ?? new Response('Not found', { status: 404 })
}

export const Route = createFileRoute('/api/orpc/$')({
  server: {
    handlers: { GET: handle, POST: handle, PUT: handle, DELETE: handle, PATCH: handle },
  },
})
