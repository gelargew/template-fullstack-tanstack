/**
 * Slow-drifting colour field behind the hero. Three blurred radial blobs plus a
 * masked grid — no canvas, no WebGL, no dependency, and it costs three
 * compositor-only animations.
 *
 * `aria-hidden` + `pointer-events-none`: it is pure atmosphere.
 */
export function Aurora() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* `animate-drift-*` comes from the `--animate-drift-*` theme entries. */}
      <div
        className="aurora-blob -top-40 -left-32 size-[38rem] animate-drift-a"
        style={{ background: 'var(--aurora-1)' }}
      />
      <div
        className="aurora-blob -top-24 right-[-10rem] size-[32rem] animate-drift-b"
        style={{ background: 'var(--aurora-2)' }}
      />
      <div
        className="aurora-blob top-[18rem] left-1/3 size-[30rem] animate-drift-c"
        style={{ background: 'var(--aurora-3)' }}
      />
      <div className="bg-grid absolute inset-0" />
      {/* Fades the whole field into the page background at the bottom edge. */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-background" />
    </div>
  )
}
