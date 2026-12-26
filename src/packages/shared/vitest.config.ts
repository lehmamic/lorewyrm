import { defineConfig } from 'vitest/config';

import { appPlugins } from '../../../tooling/vite-plugins.ts';

export default defineConfig({
  plugins: appPlugins(),
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: true,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
