import { resolve } from 'node:path';

import react from '@vitejs/plugin-react';
import { viteYak } from 'next-yak/vite';
import { defineConfig } from 'vite';

const repositoryRoot = resolve(import.meta.dirname, '../../../..');

export default defineConfig({
  root: import.meta.dirname,
  plugins: [viteYak({ basePath: repositoryRoot }), react()],
  server: {
    port: Number(process.env.PORT ?? 6006),
  },
  build: {
    outDir: resolve(import.meta.dirname, '../dist-showcase'),
    emptyOutDir: true,
  },
});
