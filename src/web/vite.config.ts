import { resolve } from 'node:path';

import { defineConfig } from 'vite';

import { appPlugins } from '../../tooling/vite-plugins';

const apiUrl = process.env.services__server__http__0 ?? 'http://localhost:5280';

const proxiedPaths = ['/graphql', '/mcp', '/bff', '/images', '/signin-oidc', '/signout-callback-oidc'];

export default defineConfig({
  plugins: appPlugins(),
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        pluginHostSpike: resolve(import.meta.dirname, 'spike/plugin-host.html'),
      },
    },
  },
  server: {
    port: Number(process.env.PORT ?? 5173),
    // Keep the browser's host so the server builds the OIDC redirect URIs on the Vite origin
    proxy: Object.fromEntries(proxiedPaths.map((path) => [path, { target: apiUrl, changeOrigin: false }])),
  },
});
