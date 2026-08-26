import { OpenAPIHandler } from '@orpc/openapi/fetch'
import { createFileRoute } from '@tanstack/react-router'
import { createORPCContext } from '@/lib/orpc/context'
import { router } from '@/server/router'

/**
 * REST transport over the same router, for external/mobile clients. The paths
 * come from each procedure's `.route({ method, path })`, and `/api/openapi`
 * documents exactly what is mounted here.
 *
 * Delete this file and `openapi.ts` if you only ever call the API from this app.
 */
const handler = new OpenAPIHandler(router)

async function handle({ request }: { request: Request }) {
  const { response } = await handler.handle(request, {
    prefix: '/api/v1',
    context: await createORPCContext(request.headers),
  })
  return response ?? new Response('Not found', { status: 404 })
}

export const Route = createFileRoute('/api/v1/$')({
  server: {
    handlers: { GET: handle, POST: handle, PUT: handle, DELETE: handle, PATCH: handle },
  },
})
