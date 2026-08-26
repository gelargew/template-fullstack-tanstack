import { CheckIcon, CopyIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/**
 * Copy-to-clipboard with a crossfading icon swap. Both icons are always mounted
 * and toggled with opacity/scale, so the button never changes size mid-swap.
 */
export function CopyButton({ value, className }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // The Clipboard API is unavailable on insecure origins. Say what to do
      // instead of failing silently or pretending it worked.
      toast.error('Could not copy — select the text and press ⌘C.')
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1600)
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={() => void copy()}
      aria-label="Copy to clipboard"
      className={cn('relative text-muted-foreground hover:text-foreground', className)}
    >
      {/* Announces the result without changing the button's own label, which
          some screen readers won't re-read. */}
      <span aria-live="polite" className="sr-only">
        {copied ? 'Copied to clipboard' : ''}
      </span>
      <CopyIcon
        className={cn(
          'absolute transition-[opacity,transform] duration-200',
          copied ? 'scale-50 opacity-0' : 'scale-100 opacity-100',
        )}
      />
      <CheckIcon
        className={cn(
          'absolute transition-[opacity,transform] duration-200',
          copied ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
        )}
      />
    </Button>
  )
}
