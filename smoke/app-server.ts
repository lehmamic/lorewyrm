import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

import { webIndexPath } from './paths';

const contentTypes: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

const apiPaths = /^\/(graphql|mcp|bff|images|api|signin-oidc|signout-callback-oidc)\b/;

const user = { subject: 'user-1', displayName: 'Mira Stone', email: null };
const preferences = {
  theme: null,
  locale: null,
  studioHintDismissed: null,
  measurementSystem: null,
  paperFormat: null,
};

// A server of its own on a copy of the built app, which a test may change like a deploy does
export async function startAppServer() {
  const folder = await mkdtemp(join(tmpdir(), 'lorewyrm-smoke-'));
  await cp(join(webIndexPath, '..'), folder, { recursive: true });
  const requests: string[] = [];
  let isSignedIn = false;

  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    requests.push(pathname);
    const send = (status: number, type: string, body: string | Buffer) => {
      response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
      response.end(body);
    };
    const answer = async () => {
      if (pathname === '/bff/user' && !isSignedIn) {
        send(401, 'application/json', '{}');
      } else if (apiPaths.test(pathname)) {
        const body = pathname === '/bff/user' ? user : { data: { myPreferences: preferences } };
        send(200, 'application/json', JSON.stringify(body));
      } else {
        const file = extname(pathname) ? pathname : '/index.html';
        const content = await readFile(join(folder, file)).catch(() => null);
        send(content ? 200 : 404, contentTypes[extname(file)] ?? 'application/octet-stream', content ?? '');
      }
    };
    void answer();
  });
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));

  return {
    folder,
    requests,
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    signIn: () => {
      isSignedIn = true;
    },
    write: (file: string, content: string) => writeFile(join(folder, file), content),
    remove: (file: string) => rm(join(folder, file)),
    read: (file: string) => readFile(join(folder, file), 'utf8'),
    stop: async () => {
      server.closeAllConnections();
      server.close();
      await rm(folder, { recursive: true, force: true });
    },
  };
}
