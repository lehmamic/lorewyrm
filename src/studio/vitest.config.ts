import { defineConfig } from 'vitest/config';

import { appPlugins } from '../../tooling/vite-plugins.ts';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'main', environment: 'node', include: ['src/main/**/*.test.ts'] } },
      {
        plugins: appPlugins(),
        test: {
          name: 'renderer',
          environment: 'jsdom',
          setupFiles: ['./src/renderer/src/test/setup.ts', '../packages/shared/src/test/setup.ts'],
          include: ['src/renderer/**/*.test.{ts,tsx}'],
          css: true,
          testTimeout: 15_000,
        },
      },
    ],
  },
});
