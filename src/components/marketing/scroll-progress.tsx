import { useEffect, useRef } from 'react'

/**
 * Hairline reading-progress bar pinned to the top of the viewport.
 *
 * Scales a single element with `transform`, driven from a passive scroll
 * listener coalesced into one frame — no state, no layout thrash, no re-renders.
 */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    let frame = 0

    const update = () => {
      frame = 0
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      const progress = scrollable > 0 ? window.scrollY / scrollable : 0
      element.style.scale = `${Math.min(1, Math.max(0, progress))} 1`
    }

    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-px">
      <div
        ref={ref}
        className="h-full origin-left bg-gradient-to-r from-[var(--aurora-1)] via-[var(--aurora-3)] to-[var(--aurora-2)]"
        style={{ scale: '0 1' }}
      />
    </div>
  )
}
