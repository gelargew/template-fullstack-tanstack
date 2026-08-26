# template-new

A baseline full-stack app on TanStack Start. Auth, Postgres, a typed API, and a
dashboard with one complete CRUD slice — wired end to end, with nothing stubbed
or commented out.

**Stack:** TanStack Start · TanStack Router + Query · Postgres + Drizzle ·
better-auth · oRPC (+ generated OpenAPI) · react-hook-form + zod ·
Tailwind v4 + shadcn/ui · Biome · Vitest

## Quick start

Needs a local Postgres 16+ (`brew install postgresql@17 && brew services start postgresql@17`,
or Postgres.app).

```bash
bun install
cp .env.example .env.local          # then fill in BETTER_AUTH_SECRET
createdb template_new
bun run db:migrate
bun run db:seed                     # admin@example.com / password1234
bun run dev                         # http://localhost:3000
```

Generate a real secret with `bunx @better-auth/cli secret`.

The default `DATABASE_URL` has no user or password — libpq falls back to your OS
user, which is how a local install is configured out of the box. Add credentials
when you point it at a managed database.

`bun run db:reset` drops, recreates, migrates and reseeds in one step.

## What's in the box

- **Auth** — email/password sign-up, sign-in, sign-out, session cookies, CSRF and
  trusted-origin enforcement. Google sign-in activates by setting two env vars;
  the button hides itself when they're unset.
- **Server-side route guards** — `/dashboard` redirects anonymous visitors with a
  307 during SSR. No flash of protected content, no `useEffect` redirect.
- **Roles** — a `role` column (`user` | `admin`) and an `adminProcedure`. `role` is
  not client-writable: signing up with `{"role":"admin"}` still gets you `user`.
- **A typed API, two transports** — one oRPC router served as RPC at `/api/orpc`
  (what the app uses) and as REST at `/api/v1`, with a spec generated from the
  router at `/api/openapi`. The spec can't go stale; nothing is committed.
- **URL-driven tables** — search, filter, sort and pagination live in the URL and
  run in SQL. One zod schema validates the URL *and* the procedure input.
- **SSR data, no double fetch** — route loaders prefetch through an in-process oRPC
  client, so first paint has real rows and the browser fetches nothing for them.
- **Dark mode** that actually works, with a toggle in the sidebar and on the
  landing page.
- **An immersive landing page** — drifting aurora field, cursor-tracked spotlight,
  word-by-word headline reveal, scroll reveals, a paused-on-hover stack ticker and
  cross-faded route transitions. All of it is CSS plus two ~40-line hooks: there
  is no animation library in `package.json`, and every effect collapses to its
  still state under `prefers-reduced-motion` or with JS disabled.

## Scripts

| Script | Does |
|---|---|
| `bun run dev` | Dev server on :3000 |
| `bun run build` / `start` | Production build / run it |
| `bun run typecheck` | `tsc --noEmit` — the fast correctness check |
| `bun run test` | Unit tests — pure helpers, no database, milliseconds |
| `bun run test:e2e` | Builds, boots the production server, drives the real API (71 tests) |
| `bun run check` / `check:fix` | Biome lint + format |
| `bun run db:generate` | Create a migration from schema changes |
| `bun run db:migrate` | Apply migrations |
| `bun run db:push` | Push schema without a migration (dev only) |
| `bun run db:studio` | Drizzle Studio |
| `bun run db:seed` | Idempotent seed: one admin + 12 products |
| `bun run db:reset` | Drop, recreate, migrate and reseed the dev database |
| `bun run ui:add <name>` | Add a shadcn component |
| `bun run generate-routes` | Regenerate `routeTree.gen.ts` |

## Tests

`bun run test` covers the pure helpers. `bun run test:e2e` is the real one: it
builds the app, resets a dedicated database, boots **`.output/server/index.mjs`**,
and drives the same oRPC transport the browser uses — plus the REST surface, the
SSR guards and the OpenAPI spec.

```bash
createdb template_new_e2e          # once
bun run test:e2e
# or point it anywhere:
E2E_DATABASE_URL=postgresql://user@host:5432/db bun run test:e2e
```

It uses its own database and drops the schema on every run, so it never touches
your dev data.

It asserts the things that are easy to get quietly wrong: that role escalation
via the sign-up body fails, that CSRF rejects a forged `Origin`, that an admin
cannot demote themselves, that `updated_at` never precedes `created_at`, that
list responses never leak password hashes, and that every path in the OpenAPI
spec is actually routable.

Two notes if you extend it:

- The suite must **not** pass `TEST` or `VITEST` through to the server. better-auth
  reads `TEST` and silently sets `skipOriginCheck: true`, which would make every
  CSRF assertion pass against a server that isn't checking. `serverEnv()` in
  `tests/e2e/setup/global-setup.ts` strips them.
- `fetch` cannot forge an `Origin` header — undici replaces it. Use `rawRequest()`
  (`node:http`) for anything origin-sensitive.

## Environment

Every variable is validated at boot by `src/lib/env.server.ts` /
`src/lib/env.public.ts`. If it isn't in `.env.example`, the app doesn't read it.

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string |
| `BETTER_AUTH_SECRET` | yes | ≥16 chars; `bunx @better-auth/cli secret` |
| `APP_URL` | no | Default `http://localhost:3000`. better-auth base URL and trusted origin — **must** match the real origin in production. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Both set → Google sign-in appears |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | no | Used by `db:seed` only |
| `VITE_APP_NAME` | no | Browser tab and sidebar title |

Non-`VITE_` vars are read from `process.env`; `vite.config.ts` loads `.env.local`
and `.env` into it for dev. In production your host supplies them.

## Not included, on purpose

Email sending, file storage, i18n, charts, AI/LLM anything, background jobs,
soft deletes, audit logs, multi-tenancy, and any RBAC beyond the one `role`
column. Add what you need — `AGENTS.md` documents the pattern for doing it so
that an unconfigured capability is absent rather than broken.

## Conventions

See [AGENTS.md](./AGENTS.md): the three rules (schema is the source of truth,
list state lives in the URL, guard on the server) and the step-by-step recipe for
adding a feature. `src/routes/dashboard/products.tsx` is the reference
implementation — copy it.
