# Neon database

Provisioned on 2026-09-24 for BCA Creative Studio.

| Setting | Value |
| --- | --- |
| Project | `bca-banner-gen` |
| Project ID | `proud-waterfall-41063294` |
| Organization | `tech@plabs.id` |
| Organization ID | `org-divine-poetry-61570499` |
| Region | Singapore — `aws-ap-southeast-1` |
| PostgreSQL | 18 |
| Branch | `main` |
| Branch ID | `br-patient-smoke-b3m0eem9` |
| Database | `bca_creative_studio` |
| Owner role | `bca_creative_studio_owner` |
| Console | https://console.neon.tech/app/projects/proud-waterfall-41063294 |

The repository's `.neon` links the CLI to this project and branch. The direct TLS connection URL is stored as `DATABASE_URL` in gitignored `.env.local`; credentials must not be committed. Other local environment settings are preserved.

Both existing Drizzle migrations (`0000` and `0001`) were applied successfully with `bun run db:migrate`. On 2026-09-24, the local database was migrated transactionally: 1 user, 1 account, 4 sessions, 20 projects, 21 assets, 20 versions and 20 generation jobs. All imported rows were compared with the source snapshot before commit. All assets use the public GCS bucket `bca-banner-gen-media-plabs-development-internal` and were checked for public accessibility. A private local backup is stored under ignored `artifacts/neon-migration-2026-09-24T10-20-11-293Z/`.

For future schema changes, run `bun run db:migrate` with this database configured. Keep E2E tests on their separate test database; they reset their target database.
