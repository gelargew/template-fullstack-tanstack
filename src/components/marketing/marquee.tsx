import { PauseIcon, PlayIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * Seamless infinite ticker. The items are rendered twice and the track is
 * translated by exactly -50%, so the loop point is invisible.
 *
 * WCAG 2.2.2 wants a real control for motion that runs longer than five seconds,
 * and hover-to-pause is not reachable from a keyboard — hence the explicit
 * toggle. The animation also stops outright under `prefers-reduced-motion`.
 */
export function Marquee({
  items,
  label,
  className,
}: {
  items: ReadonlyArray<string>
  /** Names the list for assistive tech, e.g. "Stack". */
  label: string
  className?: string
}) {
  const [paused, setPaused] = useState(false)

  return (
    <div className={cn('group/marquee relative flex items-center', className)}>
      <div className="marquee-mask flex-1 overflow-hidden">
        <div className="marquee-track" data-paused={paused ? '' : undefined}>
          {/* The duplicate is aria-hidden so the list isn't announced twice. */}
          {[false, true].map((isClone) => (
            <ul
              key={isClone ? 'clone' : 'original'}
              aria-hidden={isClone || undefined}
              aria-label={isClone ? undefined : label}
              className="flex shrink-0 items-center"
            >
              {items.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-8 px-4 font-mono text-sm whitespace-nowrap text-muted-foreground"
                >
                  <span aria-hidden className="size-1 rounded-full bg-muted-foreground/40" />
                  <span translate="no">{item}</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => setPaused((value) => !value)}
        aria-label={paused ? `Resume the ${label} ticker` : `Pause the ${label} ticker`}
        // Stays out of the way until you look for it, but is always tabbable.
        className="mr-2 shrink-0 text-muted-foreground opacity-0 transition-opacity focus-visible:opacity-100 group-hover/marquee:opacity-100"
      >
        {paused ? <PlayIcon /> : <PauseIcon />}
      </Button>
    </div>
  )
}
