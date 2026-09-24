import { createFileRoute } from '@tanstack/react-router'
import { AssetsPage } from '@/features/studio/assets'
import { studioSearchSchema } from '@/features/studio/search'
import { orpc } from '@/lib/orpc/query'
export const Route = createFileRoute('/dashboard/assets')({
  validateSearch: studioSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(orpc.studio.assets.queryOptions({ input: deps })),
  component: AssetsPage,
})
