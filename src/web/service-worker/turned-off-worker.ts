import { cachePrefix } from './cache-prefix';

export type TurnedOffScope = Pick<
  ServiceWorkerGlobalScope,
  'addEventListener' | 'caches' | 'registration' | 'skipWaiting'
>;

export function startTurnedOffWorker(scope: TurnedOffScope): void {
  async function remove(): Promise<void> {
    const names = (await scope.caches.keys()).filter((name) => name.startsWith(cachePrefix));
    await Promise.all(names.map((name) => scope.caches.delete(name)));
    await scope.registration.unregister();
  }

  scope.addEventListener('install', (event) => event.waitUntil(scope.skipWaiting()));
  scope.addEventListener('activate', (event) => event.waitUntil(remove()));
}
