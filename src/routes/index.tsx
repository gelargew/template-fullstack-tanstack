import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRightIcon,
  DatabaseIcon,
  FingerprintIcon,
  LinkIcon,
  RouteIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TerminalIcon,
  ZapIcon,
} from 'lucide-react'
import { CopyButton } from '@/components/common/copy-button'
import { Aurora } from '@/components/marketing/aurora'
import { LandingNav } from '@/components/marketing/landing-nav'
import { Marquee } from '@/components/marketing/marquee'
import { PointerGlow } from '@/components/marketing/pointer-glow'
import { ScrollProgress } from '@/components/marketing/scroll-progress'
import { Reveal, useReveal } from '@/components/motion/reveal'
import { TextReveal } from '@/components/motion/text-reveal'
import { Button } from '@/components/ui/button'
import { clientEnv } from '@/lib/env.public'

export const Route = createFileRoute('/')({
  component: Landing,
})

const STACK = [
  'TanStack Start',
  'TanStack Router',
  'TanStack Query',
  'Postgres',
  'Drizzle ORM',
  'better-auth',
  'oRPC',
  'OpenAPI',
  'react-hook-form',
  'Zod',
  'Tailwind v4',
  'shadcn/ui',
  'Biome',
  'Vitest',
] as const

const PILLARS = [
  {
    icon: DatabaseIcon,
    title: 'The schema is the only truth',
    body: 'One drizzle-zod schema is the procedure input and the form resolver. The browser and the database cannot disagree, because there is nothing to keep in sync.',
    detail: 'src/db/schema/products.ts',
  },
  {
    icon: LinkIcon,
    title: 'List state lives in the URL',
    body: 'Search, filter, sort and paging are typed search params validated once. Every list view is shareable, bookmarkable and survives a hard reload.',
    detail: 'src/lib/list-search.ts',
  },
  {
    icon: ShieldCheckIcon,
    title: 'Guards run on the server',
    body: 'Protected routes redirect during SSR — no flash of private chrome, no useEffect bounce. The procedure ladder enforces it again at the data layer.',
    detail: 'src/routes/dashboard/route.tsx',
  },
] as const

const FACTS = [
  { value: '1', label: 'schema, three consumers', hint: 'route · procedure · form' },
  { value: '2', label: 'transports, one router', hint: 'RPC at /api/orpc · REST at /api/v1' },
  { value: '0', label: 'client fetches on first paint', hint: 'loaders prefetch in-process' },
  { value: '0', label: 'stubs, TODOs or dead code', hint: 'enforced by CI' },
] as const

const RECIPE = `# add a feature
1. table + drizzle-zod schema   src/db/schema/posts.ts
2. search schema                src/features/posts/search.ts
3. procedures                   src/server/router/post.ts
4. route + loader               src/routes/dashboard/posts.tsx
5. columns + form dialog        src/features/posts/
6. one line of nav              src/components/layout/nav-items.ts`

function Landing() {
  const { session } = Route.useRouteContext()

  return (
    <div className="relative">
      <ScrollProgress />
      <LandingNav session={session} />

      <main id="main-content">
        <Hero session={session} />

        <section aria-label="Stack" className="border-y border-border/60 py-6">
          <Marquee items={STACK} label="Stack" />
        </section>

        <Pillars />
        <Recipe />
        <Facts />
        <FinalCta session={session} />
      </main>
      <Footer />
    </div>
  )
}

function Hero({ session }: { session: ReturnType<typeof Route.useRouteContext>['session'] }) {
  return (
    <PointerGlow className="relative isolate flex min-h-svh flex-col justify-center overflow-hidden">
      <Aurora />
      {/* Sits above the aurora, below the copy: the glow that follows the cursor. */}
      <div aria-hidden className="spotlight pointer-events-none absolute inset-0" />

      <div className="relative mx-auto w-full max-w-4xl px-6 pt-24 pb-16">
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
            <SparklesIcon className="size-3.5 text-[var(--aurora-1)]" />
            Baseline template — nothing stubbed, nothing commented out
          </span>
        </Reveal>

        <h1 className="mt-7 text-5xl leading-[1.05] font-semibold sm:text-6xl md:text-7xl">
          <TextReveal text="Start from a base that already" className="text-gradient" delay={80} />{' '}
          <TextReveal text="works end to end" delay={340} className="text-gradient-accent" />
        </h1>

        <Reveal delay={520}>
          <p className="mt-7 max-w-xl text-lg text-muted-foreground">
            Auth, Postgres, a typed API with two transports, and a dashboard whose tables run on SQL
            — wired together and verified, so day one is feature work.
          </p>
        </Reveal>

        <Reveal delay={640}>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            {session ? (
              <Button asChild size="lg" className="group">
                <Link to="/dashboard">
                  Open the dashboard
                  <ArrowRightIcon className="transition-transform duration-300 group-hover:translate-x-0.5" />
                </Link>
              </Button>
            ) : (
              <Button asChild size="lg" className="group">
                <Link to="/sign-up">
                  Create an account
                  <ArrowRightIcon className="transition-transform duration-300 group-hover:translate-x-0.5" />
                </Link>
              </Button>
            )}
            <Button asChild size="lg" variant="outline">
              {/* Serves raw JSON, so open it beside the app rather than
                  navigating out of it. */}
              <a href="/api/openapi" target="_blank" rel="noreferrer">
                <TerminalIcon />
                View the API spec
              </a>
            </Button>
          </div>
        </Reveal>

        <Reveal delay={760}>
          <dl className="mt-14 grid max-w-lg grid-cols-2 gap-x-8 gap-y-4 border-t border-border/60 pt-6 text-sm sm:grid-cols-3">
            {[
              { icon: FingerprintIcon, term: 'Auth', desc: 'sessions, CSRF, roles' },
              { icon: RouteIcon, term: 'Routing', desc: 'typed, SSR-guarded' },
              { icon: ZapIcon, term: 'Data', desc: 'prefetched, no refetch' },
            ].map(({ icon: Icon, term, desc }) => (
              <div key={term} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <dt className="font-medium">{term}</dt>
                  <dd className="text-muted-foreground">{desc}</dd>
                </div>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </PointerGlow>
  )
}

function Pillars() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
      <SectionHeading
        eyebrow="Three decisions"
        title="Opinions, not options"
        body="Most template sprawl comes from leaving the hard calls to the reader. These three are made, documented and demonstrated."
      />

      <div className="mt-14 grid gap-5 md:grid-cols-3">
        {PILLARS.map(({ icon: Icon, title, body, detail }, index) => (
          <PillarCard
            key={title}
            icon={Icon}
            title={title}
            body={body}
            detail={detail}
            delay={index * 110}
          />
        ))}
      </div>
    </section>
  )
}

function PillarCard({
  icon: Icon,
  title,
  body,
  detail,
  delay,
}: {
  icon: typeof DatabaseIcon
  title: string
  body: string
  detail: string
  delay: number
}) {
  const reveal = useReveal<HTMLDivElement>(delay)

  return (
    <div {...reveal}>
      <PointerGlow className="glow-card group h-full rounded-xl border bg-card p-6 transition-[transform,box-shadow] duration-500 hover:-translate-y-1 hover:shadow-lg">
        <span className="flex size-10 items-center justify-center rounded-lg border bg-background transition-colors duration-300 group-hover:border-foreground/25">
          <Icon className="size-4.5" />
        </span>
        <h3 className="mt-5 text-base font-semibold">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
        <p className="mt-5 font-mono text-xs text-muted-foreground/70">{detail}</p>
      </PointerGlow>
    </div>
  )
}

function Recipe() {
  return (
    <section className="border-y border-border/60 bg-muted/30">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-24 sm:py-32 lg:grid-cols-2">
        <div>
          <SectionHeading
            align="left"
            eyebrow="Six steps"
            title="Adding a feature is mechanical"
            body="Because the patterns are fixed, a new resource is the same six files every time. The products slice exists purely as the copy source."
          />
          <Reveal delay={220}>
            <Button asChild variant="outline" className="group mt-8">
              <Link to="/sign-up">
                Try the products slice
                <ArrowRightIcon className="transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </Button>
          </Reveal>
        </div>

        <Reveal delay={140}>
          <div className="relative overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2.5">
              <div className="flex items-center gap-2" aria-hidden>
                <span className="size-2.5 rounded-full bg-destructive/60" />
                <span className="size-2.5 rounded-full bg-chart-4/70" />
                <span className="size-2.5 rounded-full bg-chart-2/70" />
              </div>
              <span className="font-mono text-xs text-muted-foreground" translate="no">
                AGENTS.md
              </span>
              <CopyButton value={RECIPE} />
            </div>
            {/* A scrollable region has to be focusable, or keyboard users can't
                reach the overflowing content. */}
            <section
              aria-label="Steps to add a feature"
              // biome-ignore lint/a11y/noNoninteractiveTabindex: WCAG 2.1.1 requires a horizontally scrollable region to be keyboard-operable, and tabIndex on the scroll container is the only way to achieve that. The rule cannot tell that this element scrolls.
              tabIndex={0}
              className="overflow-x-auto focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <pre className="p-5 font-mono text-xs leading-relaxed">
                <code translate="no">{RECIPE}</code>
              </pre>
            </section>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function Facts() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
      <dl className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
        {FACTS.map(({ value, label, hint }, index) => (
          <FactItem key={label} value={value} label={label} hint={hint} delay={index * 90} />
        ))}
      </dl>
    </section>
  )
}

function FactItem({
  value,
  label,
  hint,
  delay,
}: {
  value: string
  label: string
  hint: string
  delay: number
}) {
  const reveal = useReveal<HTMLDivElement>(delay)
  return (
    <div {...reveal} className="border-l pl-5">
      <dt className="text-4xl font-semibold tabular-nums text-gradient-accent">{value}</dt>
      <dd className="mt-2 text-sm font-medium">{label}</dd>
      <dd className="mt-1 font-mono text-xs text-muted-foreground">{hint}</dd>
    </div>
  )
}

function FinalCta({ session }: { session: ReturnType<typeof Route.useRouteContext>['session'] }) {
  return (
    <section className="relative isolate overflow-hidden border-t border-border/60">
      <PointerGlow className="relative">
        <div aria-hidden className="spotlight pointer-events-none absolute inset-0 opacity-70" />
        <div className="relative mx-auto max-w-2xl px-6 py-28 text-center sm:py-36">
          <Reveal>
            <h2 className="text-3xl font-semibold sm:text-4xl">
              <TextReveal text="Clone it, delete products, ship." />
            </h2>
          </Reveal>
          <Reveal delay={220}>
            <p className="mx-auto mt-5 max-w-md text-muted-foreground">
              Every capability here is either used or absent. Nothing waits to be finished.
            </p>
          </Reveal>
          <Reveal delay={340}>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" className="group">
                <Link to={session ? '/dashboard' : '/sign-up'}>
                  {session ? 'Open the dashboard' : 'Get started'}
                  <ArrowRightIcon className="transition-transform duration-300 group-hover:translate-x-0.5" />
                </Link>
              </Button>
              {session ? null : (
                <Button asChild size="lg" variant="ghost">
                  <Link to="/sign-in">I already have an account</Link>
                </Button>
              )}
            </div>
          </Reveal>
        </div>
      </PointerGlow>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-8 text-sm text-muted-foreground sm:flex-row">
        <p>{clientEnv.VITE_APP_NAME} — a baseline, not a showcase.</p>
        <p className="font-mono text-xs">Replace this footer.</p>
      </div>
    </footer>
  )
}

function SectionHeading({
  eyebrow,
  title,
  body,
  align = 'center',
}: {
  eyebrow: string
  title: string
  body: string
  align?: 'center' | 'left'
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-xl'}>
      <Reveal>
        <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
          {eyebrow}
        </p>
      </Reveal>
      <h2 className="mt-4 text-3xl font-semibold sm:text-4xl">
        <TextReveal text={title} />
      </h2>
      <Reveal delay={160}>
        <p className="mt-4 text-muted-foreground">{body}</p>
      </Reveal>
    </div>
  )
}
