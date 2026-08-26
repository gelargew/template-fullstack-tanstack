import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { useInView } from './use-in-view'

/**
 * Reveals a line of text word by word, each one sliding up out of its own clip
 * mask.
 *
 * Assistive tech reads one clean sentence, not a stream of fragments: the real
 * text is rendered once visually-hidden and the animated word spans are
 * `aria-hidden`. (`aria-label` on a bare `<span>` would be the obvious fix but
 * it has no supported role, so screen readers may ignore it.)
 */
export function TextReveal({
  text,
  className,
  delay = 0,
}: {
  text: string
  className?: string
  /** Milliseconds before the first word moves. */
  delay?: number
}) {
  // Built outside the render map so `key` never has to reference an index.
  const words = useMemo(
    () =>
      text
        .split(/\s+/)
        .filter(Boolean)
        .map((word, index) => ({ id: `${index}-${word}`, word, index })),
    [text],
  )

  const { ref, inView } = useInView<HTMLSpanElement>()

  return (
    <span
      ref={ref}
      data-visible={inView ? '' : undefined}
      className={cn('inline-block', className)}
      style={{ '--reveal-delay': `${delay}ms` } as React.CSSProperties}
    >
      <span className="sr-only">{text}</span>
      {words.map(({ id, word, index }) => (
        <span key={id} aria-hidden className="reveal-word-clip">
          <span className="reveal-word" style={{ '--reveal-i': index } as React.CSSProperties}>
            {word}
          </span>
        </span>
      ))}
    </span>
  )
}
