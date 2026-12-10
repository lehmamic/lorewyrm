import { defineConfig } from 'electron-vite';

import { appPlugins } from '../../tooling/vite-plugins';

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
  },
});
