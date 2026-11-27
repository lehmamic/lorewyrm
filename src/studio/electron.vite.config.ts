import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import { viteYak } from 'next-yak/vite';
import { resolve } from 'node:path';

const repositoryRoot = resolve(import.meta.dirname, '../..');

export default defineConfig({
  main: {},
  preload: {
    build: {
      rolldownOptions: {
        output: {
          format: 'cjs',
          entryFileNames: '[name].cjs',
        },
      },
    },
  },
  renderer: {
    plugins: [viteYak({ basePath: repositoryRoot }), react()],
  },
});
