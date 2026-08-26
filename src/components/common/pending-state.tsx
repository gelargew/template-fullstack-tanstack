import { Loader2Icon } from 'lucide-react'

export function PendingState() {
  return (
    <div className="flex min-h-40 flex-1 items-center justify-center p-8">
      <Loader2Icon className="size-5 animate-spin text-muted-foreground" aria-label="Loading" />
    </div>
  )
}
