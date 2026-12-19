import { defineConfig } from 'electron-vite';

import { appPlugins } from '../../tooling/vite-plugins.ts';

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
    plugins: appPlugins(),
    build: {
      // The CSP has no data: source, so fonts and images must stay files
      assetsInlineLimit: 0,
    },
  },
});
