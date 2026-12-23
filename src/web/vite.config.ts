import { defineConfig } from 'vite';

import { appPlugins } from '../../tooling/vite-plugins.ts';

const apiUrl = process.env.services__server__http__0 ?? 'http://localhost:5280';

const proxiedPaths = ['/graphql', '/mcp', '/bff', '/images', '/api', '/signin-oidc', '/signout-callback-oidc'];

export default defineConfig({
  plugins: appPlugins(),
  server: {
    port: Number(process.env.PORT ?? 5173),
    // Keep the browser's host so the server builds the OIDC redirect URIs on the Vite origin
    proxy: Object.fromEntries(proxiedPaths.map((path) => [path, { target: apiUrl, changeOrigin: false }])),
  },
});
