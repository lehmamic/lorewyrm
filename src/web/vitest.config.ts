import { defineConfig } from 'vitest/config';

import { appPlugins } from '../../tooling/vite-plugins';

export default defineConfig({
  plugins: appPlugins(),
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
