import { defineConfig } from 'vitest/config'

/**
 * End-to-end suite. Runs against the production build and a real Postgres, so
 * it is slower and separate from `bun run test` (pure helpers).
 *
 * `fileParallelism: false` because every file shares one server and one
 * database; running them concurrently would make row counts non-deterministic.
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['tests/e2e/**/*.test.ts'],
    globalSetup: ['tests/e2e/setup/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
})
