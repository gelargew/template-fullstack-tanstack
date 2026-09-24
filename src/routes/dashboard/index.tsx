import { createFileRoute } from '@tanstack/react-router'
import { Projects } from '@/features/studio/projects'
import { studioSearchSchema } from '@/features/studio/search'
import { orpc } from '@/lib/orpc/query'
export const Route = createFileRoute('/dashboard/')({
  validateSearch: studioSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(orpc.studio.list.queryOptions({ input: deps })),
  component: Projects,
})
