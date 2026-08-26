/**
 * Keyboard-only escape hatch past the nav. Visually hidden until focused, at
 * which point it becomes the first thing on the page.
 *
 * Every route that renders page chrome must give its `<main>` the matching id.
 */
export function SkipLink() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-100 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:ring-[3px] focus:ring-ring/50 focus:outline-none"
    >
      Skip to content
    </a>
  )
}
