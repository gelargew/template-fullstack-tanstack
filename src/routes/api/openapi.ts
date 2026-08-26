import { OpenAPIGenerator } from '@orpc/openapi'
import { ZodToJsonSchemaConverter } from '@orpc/zod/zod4'
import { createFileRoute } from '@tanstack/react-router'
import { clientEnv } from '@/lib/env.public'
import { router } from '@/server/router'

// Generated from the router on every request, so it can never go stale — unlike
// a committed openapi.json snapshot.
const generator = new OpenAPIGenerator({
  schemaConverters: [new ZodToJsonSchemaConverter()],
})

export const Route = createFileRoute('/api/openapi')({
  server: {
    handlers: {
      GET: async () => {
        const spec = await generator.generate(router, {
          info: { title: `${clientEnv.VITE_APP_NAME} API`, version: '1.0.0' },
          servers: [{ url: '/api/v1' }],
        })
        return Response.json(spec)
      },
    },
  },
})
