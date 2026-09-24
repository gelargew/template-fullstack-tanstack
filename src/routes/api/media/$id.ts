import { createFileRoute } from '@tanstack/react-router'
import { and, eq } from 'drizzle-orm'
import { creativeAsset } from '@/db/schema/studio'
import { createORPCContext } from '@/lib/orpc/context'
import { publicMediaUrl } from '@/server/studio/storage'

export const Route = createFileRoute('/api/media/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const context = await createORPCContext(request.headers)
        if (!context.session) return new Response('Unauthorized', { status: 401 })
        const [asset] = await context.db
          .select({ data: creativeAsset.data })
          .from(creativeAsset)
          .where(
            and(
              eq(creativeAsset.id, params.id),
              eq(creativeAsset.ownerId, context.session.user.id),
            ),
          )
        if (!asset) return new Response('Not found', { status: 404 })
        const publicUrl = publicMediaUrl(asset.data)
        if (publicUrl) return Response.redirect(publicUrl, 302)
        return new Response(Buffer.from(asset.data.split(',')[1], 'base64'), {
          headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'private, max-age=3600',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      },
    },
  },
})
