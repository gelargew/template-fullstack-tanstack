import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useInView } from './use-in-view'

/**
 * Props to spread onto *any* element to give it a scroll reveal. Use this when
 * you need the animated element to be an `<li>`, `<tr>`, `<section>`… rather
 * than the `<div>` that `<Reveal>` renders.
 *
 *   const item = useReveal<HTMLLIElement>(120)
 *   <li {...item}>…</li>
 *
 * The visual states live in `styles.css` under `[data-reveal]`.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(delayMs = 0) {
  const { ref, inView } = useInView<T>()
  return {
    ref,
    'data-reveal': '',
    // Absent rather than "false" — CSS matches on presence.
    'data-visible': inView ? '' : undefined,
    style: { '--reveal-delay': `${delayMs}ms` } as CSSProperties,
  }
}

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode
  /** Milliseconds to wait after entering the viewport. Use to stagger siblings. */
  delay?: number
  className?: string
}) {
  const reveal = useReveal<HTMLDivElement>(delay)
  return (
    <div {...reveal} className={cn(className)}>
      {children}
    </div>
  )
}
