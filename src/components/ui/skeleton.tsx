import { cn } from "@/lib/utils"

// Local edit to this shadcn file: a light sweep instead of `animate-pulse`.
// A pulse reads as "broken"; a sweep reads as "loading".
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("shimmer rounded-md bg-accent", className)}
      {...props}
    />
  )
}

export { Skeleton }
