# BCA Creative Studio

A full-stack TanStack Start workspace for creating consistent, multi-size BCA-inspired visuals.

## Run locally

Requires Bun and PostgreSQL 16+.

This checkout is configured for Neon in Singapore. See [NEON.md](NEON.md) for the project, branch, and database details. Preserve the existing `.env.local` to use it; the setup below is for a fresh local PostgreSQL installation.

```sh
bun install
cp .env.example .env.local
# Set BETTER_AUTH_SECRET to a long random value.
createdb bca_creative_studio
bun run db:migrate
bun dev
```

Open http://localhost:3000 and create an account. Projects and assets are private to that account.

`OPENAI_API_KEY` enables AI generation. The default text model is `gpt-6-luna`; the image model is `gpt-image-2.5-sunburst`. Both can be configured in `.env.local`. Model access must be available to that API project. Keys stay on the server. With no key, users can create projects, upload artwork, edit layouts and copy, and export; AI controls are absent.

## Workflow

1. Describe an idea, optionally add up to six references, and choose formats.
2. Generate artwork or use an uploaded image. Adjust exact headline, supporting copy, CTA, image crop, and layout. Edits can apply to every format or just the selected size.
3. Review outputs and download a PNG/JPG or a ZIP of multiple formats.

Projects autosave. Version snapshots can be saved and restored; generations also create snapshots. Generating another direction keeps previous images available. A failed generation can be retried without losing successful work. Duplicate a project to branch an idea.

The asset library supports uploads, search, editable names, tags, and collections. References are a unified input: users do not classify their purpose. Generated images are saved to the library automatically.

## Design and rendering

- Base art direction: `src/features/studio/design.ts` (`BCA_DESIGN_GUIDE`). It is included in every generation and refinement, with or without references.
- Palette: deep blue, navy, white, and ice blue. The starting guide is BCA-inspired, not a claim of official brand approval; replace tokens/rules with an approved brand manual when available.
- Official logo source: https://pustaka.bca.co.id/public-assets/logo-bca-white.svg (linked from https://www.bca.co.id/).
- Font: Manrope, bundled with its SIL Open Font License in `public/brand/`.
- The logo is composed from the original SVG. Copy is rendered separately, never baked into AI artwork. No copyright field or overlay.
- SVG layout rules recompose text for tall and wide formats; users adjust crop per size. Artwork is reused for visual consistency. Extreme aspect ratios may need crop adjustment; there is no claim of AI outpainting for every size.
- Server rendering uses resvg with bundled static Regular/Bold fonts (the browser uses the matching variable font); Sharp normalizes uploads and encodes JPEG. Exports enforce exact dimensions. Text overflow blocks an export with a specific correction message.
- Supported outputs: 240–4096 pixels per edge, up to 12 megapixels, up to eight sizes. Uploads: PNG/JPEG/WebP, 8 MB, up to 24 megapixels, normalized to at most 2560 pixels per edge.

## Architecture and deployment

The existing better-auth session guard protects all workspace routes. oRPC procedures enforce project and asset ownership. Drizzle/PostgreSQL stores project settings, optimistic-lock versions, snapshots, generation jobs, and image bytes. Media is served through an authenticated endpoint.

Generation uses a durable job record and idempotent request ID. Only one generation per user runs at a time. The request executes the work on the server; it is **not** a detached background worker. Run on a long-lived Node server with request timeouts of at least six minutes. If the server is restarted mid-generation, the next project read marks stale jobs as failed after six minutes so they can be retried. For higher traffic, move execution to a persistent queue and media bytes to object storage.

Use persistent PostgreSQL, a writable temporary directory for the bundled renderer font, and a Node platform supported by Sharp/resvg. Set `APP_URL` to the actual trusted origin. The image API performs chargeable requests only after a user clicks Generate or Refine. The full text/image API path is covered with mocked provider responses; account-specific image quality and access must be verified with a real key.

## Checks

```sh
bun run typecheck
bun run test
createdb bca_creative_studio_e2e
E2E_DATABASE_URL=postgresql://localhost:5432/bca_creative_studio_e2e bun run test:e2e
```

The e2e command builds the app, resets **only the specified test database**, and starts a production server. Tests cover authentication, SSR, project and asset ownership, concurrent saves, version restore, upload validation, duplicate/delete, exact export dimensions, ZIP/JPEG output, and the unconfigured-AI state. Unit tests also exercise provider payloads, default brand instructions, refinement references, and rendering.

The template product CRUD has been removed. Authentication and the admin user-management API remain available.

### Live AI E2E test

With `OPENAI_API_KEY` configured, run `bun run test:e2e:live`. This first runs the isolated production E2E suite, then makes two billable image requests: one reference-free generation and one refinement with an uploaded reference. It verifies idempotency, persisted artwork, exact-size PNG/ZIP and JPEG exports, and version restoration. Outputs and a result report are saved under the gitignored `artifacts/live-ai/` directory. It uses the separate E2E database, never the application database. The live test is opt-in and is not run in CI.

### Banner purposes

New projects default to **Purpose: Auto**, with an editable suggestion based on Indonesian/English brief keywords. Choose Promo, Product, Education, Event, Service, or Brand explicitly in the purpose picker. Product names and seasonal occasions stay in the brief; references stay in one picker.

The selected purpose is saved with the project, applies to size overrides, and informs both AI art direction and the shared SVG preview/export renderer. Promo uses prominent editable offer typography; Product and Education use light copy panels. Panels sit beside artwork in wide/square formats and stack below it in portrait formats. These layouts fit the complete artwork into its region; Brand retains the original full-bleed composition. Dates and offers are supplied as exact editable text, never invented from the brief. Existing projects without a purpose retain their original Brand layout.

`bun scripts/review-purpose.ts` renders a local contact sheet and nine layout samples under `artifacts/purpose-review/` without making AI calls. The included samples use illustrative copy, not live BCA offers. The app's BCA-inspired guide is not an official approved brand manual.

### Google Cloud Storage media

Set `GCS_BUCKET` and `GCS_PROJECT_ID` to enable cloud media. The server accepts `GCS_CREDENTIALS_BASE64` (the entire credential JSON file encoded as one line) or `GCS_CREDENTIALS_JSON` (single-line JSON). Set only one. Both support Google service-account and authorized-user credentials. Explicit credentials take precedence; otherwise the server uses Application Default Credentials (locally, `gcloud auth application-default login`; in production, an attached service account with bucket-scoped object read/write permissions). Do not commit credentials or expose them through VITE variables.

Uploads and AI artwork are stored as immutable PNG objects under `artwork/`; exports are stored under `exports/`. The database keeps asset metadata and a `gs://` locator. Project APIs remain authenticated; media files in the configured public bucket can be read by anyone with the public URL. Configure bucket CORS for GET/HEAD so browser previews and downloads can read those public files.

Run `bun scripts/migrate-media-to-gcs.ts` after public access is configured. It backs up each existing inline image under ignored `artifacts/`, uploads it, verifies an unauthenticated download byte-for-byte, and only then updates that asset's storage locator. It can be rerun safely; already-migrated rows are skipped. Without `GCS_BUCKET`, local/test storage remains available. The integration test server explicitly disables cloud storage.

Configured development media bucket: `gs://bca-banner-gen-media-plabs-development-internal`, project `plabs-development-internal`, region `asia-southeast1`. Uniform bucket-level access is enabled; `allUsers` has `roles/storage.objectViewer`. Public GET/HEAD CORS is enabled. The bucket grants no public write access. Run `bun scripts/test-gcs-live.ts` against the local app to verify uploads, public reads, reference loading and exports using a temporary test account that is removed afterward.

The local `.env.local` contains base64-encoded authorized-user credentials from the current Google login. Base64 is an encoding, not encryption. Keep this variable server-only and store deployment values as secrets. User credentials may require reauthentication; a dedicated service account or attached runtime identity is preferable for deployment.

### Local database migration

`bun scripts/migrate-local-to-neon.ts` copies the local workspace to the Neon URL in `DATABASE_URL`. It requires empty target app tables, takes a private local JSON backup, verifies public GCS assets, and imports all app tables in a single transaction with exact row comparisons. It refuses to overwrite an existing destination. The completed migration is recorded in [NEON.md](NEON.md).
