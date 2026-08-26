# AGENTS.md

Conventions for this codebase. Read this before adding a feature.

## Ground rules

- Package manager is **bun**. Use `bun`/`bunx`, never npm/yarn/pnpm.
- Don't run `dev` or `build` unless asked. `bun run typecheck` is the fast check.
- **This is a template. Do not infer product requirements from what's here.**
  `products` exists to demonstrate the CRUD pattern, not because the product sells
  products. Delete it when you build the real thing.
- Nothing in `src/` is commented-out, half-wired, or aspirational. Keep it that way:
  if a capability isn't finished, don't merge a stub for it.
- Only `src/components/ui/**` is exempt from Biome — those files come from
  `shadcn add` and should stay diffable against upstream.

## Layout

| Path | What lives there |
|---|---|
| `src/routes/` | File-based routes. `(auth)` = anonymous, `dashboard/` = signed in, `api/` = HTTP handlers. |
| `src/server/router/` | oRPC procedures. **Server-only** — never import from a component. |
| `src/features/<name>/` | Feature UI + its search schema. Client-safe. |
| `src/components/ui/` | shadcn primitives. Add with `bun run ui:add <name>`. |
| `src/components/{layout,data-table,common,theme}/` | Shared app components. |
| `src/components/motion/` | Scroll/text reveal primitives. Usable anywhere. |
| `src/components/marketing/` | Landing-page-only chrome. Delete with the landing page. |
| `src/db/schema/` | Drizzle tables + the zod schemas derived from them. |
| `src/lib/` | Cross-cutting: auth, oRPC wiring, env, helpers. |

Import alias is `@/*` → `src/*`. There is no second alias.

## The three rules that matter

**1. The database schema is the source of truth for validation.**
`productInputSchema` in `src/db/schema/products.ts` is built with `drizzle-zod`
from the table itself, and is used as *both* the oRPC `.input()` and the
react-hook-form resolver. Never hand-write a parallel validation schema.

When extending a drizzle-zod schema, keep `z.input` and `z.output` identical
(e.g. `.nullable()` before `.transform()`, never `.optional()`), or react-hook-form
and the procedure will disagree about the type.

**2. List state lives in the URL, and one schema describes it.**
`listSearchSchema()` (`src/lib/list-search.ts`) produces a schema used by the
route's `validateSearch`, the procedure's `.input()`, and every typed
`<Link search={...}>`. Every field `.catch()`es a default so a mangled URL
degrades instead of erroring.

TanStack Router **JSON-parses** search params: `?active=false` arrives as the
boolean `false`, not `"false"`. Use `booleanFilter` for boolean filters rather
than a string enum — see the tests in `src/lib/list-search.test.ts`.

**3. Guard on the server, in `beforeLoad`.**
`src/routes/dashboard/route.tsx` throws `redirect()` from `beforeLoad`, which runs
during SSR, so an anonymous visitor gets a 307 and never renders the page. Never
guard in a `useEffect`. Route guards are UX; the real enforcement is the
procedure ladder (`publicProcedure` → `protectedProcedure` → `adminProcedure` in
`src/lib/orpc/procedures.ts`).

## Adding a feature — the recipe

Say you're adding `posts`.

1. **Table** — `src/db/schema/posts.ts`: the drizzle table, then
   `postInputSchema` via `createInsertSchema(post).pick({...}).extend({...})`.
   Export from `src/db/schema/index.ts`. Then `bun run db:generate && bun run db:migrate`.
2. **Search schema** — `src/features/posts/search.ts`: `listSearchSchema({ sortFields, filters })`
   plus the sort labels and page sizes the UI needs.
3. **Procedures** — `src/server/router/post.ts`: `list` / `create` / `update` / `remove`
   on `protectedProcedure`, each with `.route({ method, path })` so it appears in
   the OpenAPI spec. Read the db off `context.db`. Register it in
   `src/server/router/index.ts`. In `list`, use the three helpers rather than
   hand-rolling — each one exists because the naive version is subtly wrong:
   - `paginateQuery()` (`lib/paginate.ts`) — counts and pages in parallel, and
     clamps an out-of-range page instead of rendering "page 99 of 2".
   - `likePattern()` (`lib/sql.ts`) — escapes `%`/`_`/`\` so a search for "100%"
     doesn't match every row.
   - a **stable secondary sort on `id`** — `LIMIT/OFFSET` over tied values has no
     defined order, so rows repeat across pages and others vanish.

   For a unique column, let the constraint decide and map its violation with
   `isUniqueViolation()`. A `SELECT`-then-`INSERT` check loses the race and
   returns a 500 the form cannot act on.
4. **Route** — `src/routes/dashboard/posts.tsx`: `validateSearch` + `loaderDeps` +
   a loader that calls `context.queryClient.ensureQueryData(orpc.post.list.queryOptions({ input: deps }))`,
   then `useSuspenseQuery` with the same options in the component. Copy
   `dashboard/products.tsx` — it is the reference.
5. **Feature UI** — `src/features/posts/post-columns.tsx` (a `DataTableColumn[]`) and
   `post-form-dialog.tsx` (one dialog for create *and* edit).
6. **Nav** — one line in `src/components/layout/nav-items.ts`.

Invalidate once, at the query level: `queryClient.invalidateQueries({ queryKey: orpc.post.list.key() })`.

## Data flow, once

```
route loader ──ensureQueryData──> orpc.<x>.queryOptions
                                       │
                          ┌────────────┴────────────┐
                     SSR: in-process           browser: fetch
                     createRouterClient         POST /api/orpc
                          └────────────┬────────────┘
                                  procedures ──> drizzle ──> Postgres
```

During SSR the client is the router itself (`src/lib/orpc/server-client.ts`
installs it on `globalThis` from `src/server.ts`), so a prefetched query is a
function call, not a loopback HTTP request. The result is dehydrated into the HTML
and rehydrated on the client, so the browser makes **no** request for
first-paint data.

## Motion

No animation library. Everything is CSS transitions plus two small hooks, which
is why there is no `framer-motion` in `package.json`.

- `<Reveal delay>` / `useReveal(delay)` — fade-and-rise on scroll into view.
  `useReveal()` returns props to spread onto any element when you need an
  `<li>`/`<tr>` rather than the `<div>` `<Reveal>` renders.
- `<TextReveal text>` — word-by-word mask reveal. Renders the sentence once
  visually-hidden and marks the animated words `aria-hidden`, so screen readers
  get one clean string.
- `<PointerGlow>` — writes `--mx`/`--my` onto its container from pointer moves.
  It sets CSS variables rather than React state, so hovering never re-renders.
  `.spotlight` and `.glow-card` in `styles.css` consume them.

Two rules when you add motion:

1. **Reduced motion is not an afterthought.** Put the *animated* state inside
   `@media (prefers-reduced-motion: no-preference)` so the still state needs no
   `!important` to win. Looping animations get `animation: none` in the unlayered
   `reduce` block at the bottom of `styles.css`.
2. **Animate `opacity`, `transform`/`translate`, `filter` and `scale` only.**
   Anything else lands on the main thread during scroll.

Route changes cross-fade through the View Transitions API
(`defaultViewTransition` in `src/router.tsx`).

## Tests

Two tiers, and the split matters:

- `bun run test` — pure helpers (`src/**/*.test.ts`). No database, no server.
  Fast enough to run constantly.
- `bun run test:e2e` — builds, resets a database, boots the **production** server
  and drives the real transports (`tests/e2e/`). Add a case here whenever you add
  a procedure; the unit tier cannot see authorization, SQL or SSR.

When adding e2e cases:

- Go through `session.rpc.*` (the RPC transport the browser uses), not `/api/v1`.
- Create your own users with `uniqueEmail()`/`uniqueSku()`. There is no shared
  seed, and `fileParallelism` is off because one server and one database are shared.
- Use `rawRequest()` for anything origin-sensitive: `fetch` cannot forge `Origin`.
- Never let `TEST`/`VITEST` reach the server — better-auth turns off origin
  checking when it sees `TEST`. `serverEnv()` strips them; keep it that way.

## Capabilities

| Capability | Status | Notes |
|---|---|---|
| Email/password auth, sessions, CSRF | core | `src/lib/auth/` |
| Roles (`user` \| `admin`) | core | one column + `adminProcedure`. No RBAC/ABAC engine. |
| Google sign-in | optional | set `GOOGLE_CLIENT_ID`/`SECRET`; the button hides itself otherwise |
| REST + OpenAPI (`/api/v1`, `/api/openapi`) | optional | delete `routes/api/v1/$.ts` + `openapi.ts` if only this app calls the API |
| Products CRUD | reference | delete it; keep the pattern |
| Landing page + motion | reference | `routes/index.tsx` + `components/marketing/`; the `motion/` primitives are worth keeping |

Deliberately absent: email sending, file uploads, i18n, charts, AI, background jobs,
soft deletes, audit logs, multi-tenancy. Add them when a requirement exists, and
add them the same way `buildSocialProviders()` does it — capability-gated on env,
so an unconfigured feature is absent rather than broken.
