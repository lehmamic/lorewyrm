import { resolve } from 'node:path';

import react from '@vitejs/plugin-react';
import { viteYak } from 'next-yak/vite';
import { defineConfig } from 'vitest/config';

const repositoryRoot = resolve(import.meta.dirname, '../../..');

export default defineConfig({
  plugins: [viteYak({ basePath: repositoryRoot }), react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: true,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
