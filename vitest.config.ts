import { defineConfig } from 'vitest/config'

// Deliberately does NOT load the TanStack Start / Nitro plugins: the only tests
// here cover pure helpers. Add `environment: 'jsdom'` + testing-library the day
// you actually write a component test.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
