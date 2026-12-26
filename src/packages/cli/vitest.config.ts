import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Why: Vitest empties CSS files by default, also with ?raw.
    css: true,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
