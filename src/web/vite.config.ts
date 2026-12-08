import react from '@vitejs/plugin-react';
import { viteYak } from 'next-yak/vite';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const repositoryRoot = resolve(import.meta.dirname, '../..');

const apiUrl = process.env.services__server__http__0 ?? 'http://localhost:5280';

export default defineConfig({
  plugins: [viteYak({ basePath: repositoryRoot }), react()],
  server: {
    port: Number(process.env.PORT ?? 5173),
    proxy: {
      '/graphql': apiUrl,
      '/mcp': apiUrl,
      '/bff': apiUrl,
      '/signin-oidc': apiUrl,
      '/signout-callback-oidc': apiUrl,
    },
  },
});
