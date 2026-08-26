import { type ReactNode, useCallback, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

/**
 * Writes the pointer position onto the container as `--mx`/`--my` percentages.
 * CSS does the rest — see `.spotlight` and `.glow-card` in styles.css.
 *
 * Writing CSS custom properties instead of setting React state means pointer
 * movement never triggers a re-render, and the update is coalesced into one
 * animation frame.
 */
export function PointerGlow({ children, className }: { children?: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const frame = useRef(0)
  // Measured once on enter, not on every move: reading layout after writing
  // styles in the same frame is what forces a synchronous reflow.
  const rect = useRef<DOMRect | null>(null)

  const onPointerEnter = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return
    rect.current = ref.current?.getBoundingClientRect() ?? null
  }, [])

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    // Coarse pointers have no hover, so there is nothing to track.
    if (event.pointerType !== 'mouse') return
    const element = ref.current
    const bounds = rect.current
    if (!element || !bounds) return

    const { clientX, clientY } = event
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      element.style.setProperty('--mx', `${((clientX - bounds.left) / bounds.width) * 100}%`)
      element.style.setProperty('--my', `${((clientY - bounds.top) / bounds.height) * 100}%`)
    })
  }, [])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  return (
    <div
      ref={ref}
      onPointerEnter={onPointerEnter}
      onPointerMove={onPointerMove}
      className={cn(className)}
    >
      {children}
    </div>
  )
}
