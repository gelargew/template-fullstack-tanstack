import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { CreatePage } from '@/features/studio/editor'
import { orpc } from '@/lib/orpc/query'
export const Route = createFileRoute('/dashboard/create')({
  validateSearch: z.object({ id: z.uuid().optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ id: search.id }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(orpc.studio.capabilities.queryOptions()),
      ...(deps.id
        ? [
            context.queryClient.ensureQueryData(
              orpc.studio.get.queryOptions({ input: { id: deps.id } }),
            ),
          ]
        : []),
    ])
  },
  component: CreatePage,
})
