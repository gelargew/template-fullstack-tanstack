import { useEffect, useRef, useState } from 'react'

/**
 * Reports when an element first scrolls into view.
 *
 * Deliberately not a scroll listener: one IntersectionObserver per element costs
 * nothing and never runs on the main thread during scroll.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(options?: {
  threshold?: number
  rootMargin?: string
  /** Stop observing after the first intersection. Default true. */
  once?: boolean
}) {
  const { threshold = 0.12, rootMargin = '0px 0px -8% 0px', once = true } = options ?? {}
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    // Fail open: without IntersectionObserver, show the content immediately
    // rather than leaving it invisible forever.
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true)
            if (once) observer.disconnect()
          } else if (!once) {
            setInView(false)
          }
        }
      },
      { threshold, rootMargin },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [threshold, rootMargin, once])

  return { ref, inView }
}
