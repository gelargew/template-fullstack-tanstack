import type { ErrorComponentProps } from '@tanstack/react-router'
import { useRouter } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

export function ErrorState({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="max-w-lg text-sm text-muted-foreground">
        {error instanceof Error ? error.message : 'An unexpected error occurred.'}
      </p>
      <Button
        className="mt-2"
        onClick={() => {
          reset()
          // Re-runs loaders as well as re-rendering, otherwise a failed fetch
          // just renders the same stale error again.
          void router.invalidate()
        }}
      >
        Try again
      </Button>
    </div>
  )
}
