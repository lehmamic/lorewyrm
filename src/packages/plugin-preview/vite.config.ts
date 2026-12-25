import { resolve } from 'node:path';

import { defineConfig } from 'vite';

import { appPlugins } from '../../../tooling/vite-plugins.ts';

export default defineConfig({
  plugins: appPlugins(),
  build: {
    outDir: resolve(import.meta.dirname, '../cli/preview'),
    chunkSizeWarningLimit: 2000,
    emptyOutDir: true,
    // Why: the content security policy of the preview allows no data: addresses for fonts.
    assetsInlineLimit: 0,
    // Why: without this, the barrel of the design system and the locales of js-joda bring every unused module along.
    rolldownOptions: {
      // Why: the hashes in the file names follow this folder, which else is the current one.
      cwd: import.meta.dirname,
      treeshake: {
        moduleSideEffects: (id) => id.endsWith('.css') || !/design-system\/src\/|@js-joda\/locale\//.test(id),
      },
    },
  },
  worker: {
    format: 'es',
    // Why: the CLI serves this file with a content security policy of its own, see protocol.ts.
    rolldownOptions: { cwd: import.meta.dirname, output: { entryFileNames: 'assets/plugin-worker.js' } },
  },
});
