import react from '@vitejs/plugin-react';
import { viteYak } from 'next-yak/vite';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const repositoryRoot = resolve(import.meta.dirname, '../..');

const apiUrl = process.env.services__server__http__0 ?? 'http://localhost:5280';

const proxiedPaths = ['/graphql', '/mcp', '/bff', '/signin-oidc', '/signout-callback-oidc'];

export default defineConfig({
  plugins: [viteYak({ basePath: repositoryRoot }), react()],
  server: {
    port: Number(process.env.PORT ?? 5173),
    // Keep the browser's host so the server builds the OIDC redirect URIs on the Vite origin
    proxy: Object.fromEntries(proxiedPaths.map((path) => [path, { target: apiUrl, changeOrigin: false }])),
  },
});
