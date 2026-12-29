import { defineConfig } from 'vitest/config';

import { appPlugins } from '../../tooling/vite-plugins.ts';

export default defineConfig({
  plugins: appPlugins(),
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'service-worker/**/*.test.ts'],
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
