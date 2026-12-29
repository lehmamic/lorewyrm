import { Answer, answerOf } from './answer-of';
import { cachePrefix } from './cache-prefix';
import { activateMessage } from './messages';

export type AppFiles = { version: string; shell: string; files: string[] };

export type AppWorkerScope = Pick<
  ServiceWorkerGlobalScope,
  'addEventListener' | 'caches' | 'clients' | 'fetch' | 'location' | 'skipWaiting'
>;

export function startAppWorker(scope: AppWorkerScope, { version, shell, files }: AppFiles): void {
  const cacheName = `${cachePrefix}${version}`;
  const origin = scope.location.origin;
  const appFiles = new Set(files);

  async function install(): Promise<void> {
    const cache = await scope.caches.open(cacheName);
    await cache.addAll(files.map((file) => new Request(new URL(file, origin), { cache: 'no-cache' })));
  }

  async function activate(): Promise<void> {
    const windows = await scope.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // With more windows, an older page still loads its lazy chunks from the older caches
    if (windows.length <= 1) {
      const names = (await scope.caches.keys()).filter((name) => name.startsWith(cachePrefix));
      const older = names.slice(0, Math.max(names.indexOf(cacheName), 0));
      await Promise.all(older.map((name) => scope.caches.delete(name)));
    }
    await scope.clients.claim();
  }

  // The server varies by Origin, which the request of a script has and the one that filled the cache has not
  async function fromCache(request: Request): Promise<Response> {
    const { origin: target, pathname } = new URL(request.url);
    const file = `${target}${pathname}`;
    const cached =
      (await scope.caches.match(file, { cacheName, ignoreVary: true })) ??
      (await scope.caches.match(file, { ignoreVary: true }));
    return cached ?? scope.fetch(request);
  }

  scope.addEventListener('install', (event) => event.waitUntil(install()));
  scope.addEventListener('activate', (event) => event.waitUntil(activate()));
  scope.addEventListener('message', (event) => {
    if (event.data === activateMessage) {
      event.waitUntil(scope.skipWaiting());
    }
  });
  scope.addEventListener('fetch', (event) => {
    const answer = answerOf(event.request, origin, appFiles);
    if (answer === Answer.Shell) {
      event.respondWith(new Response(shell, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
    } else if (answer === Answer.File) {
      event.respondWith(fromCache(event.request));
    }
  });
}
