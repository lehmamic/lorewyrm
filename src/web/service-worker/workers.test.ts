// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { type AppWorkerScope, startAppWorker } from './app-worker';
import { activateMessage } from './messages';
import { startTurnedOffWorker, type TurnedOffScope } from './turned-off-worker';

const origin = 'https://lorewyrm.example';
const app = { version: '2', shell: '<!doctype html><title>2</title>', files: ['/assets/a.js', '/favicon.svg'] };

type Listener = (event: Record<string, unknown>) => void;

function fakeScope({ cacheNames = [] as string[], windows = 1 } = {}) {
  const listeners = new Map<string, Listener>();
  const caches = new Map(cacheNames.map((name) => [name, new Map<string, Response>()]));
  const cache = (name: string) => {
    const entries = caches.get(name) ?? new Map<string, Response>();
    caches.set(name, entries);
    return entries;
  };
  const addAll = vi.fn<(requests: Request[]) => Promise<void>>();
  const put = vi.fn();
  const scope = {
    location: { origin },
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: vi.fn(() => Promise.resolve()),
    clients: { matchAll: () => Promise.resolve(Array(windows).fill({})), claim: vi.fn(() => Promise.resolve()) },
    registration: { unregister: vi.fn(() => Promise.resolve(true)) },
    fetch: vi.fn(() => Promise.resolve(new Response('from the network'))),
    caches: {
      open: (name: string) => {
        const entries = cache(name);
        addAll.mockImplementation((requests) => {
          requests.forEach((request) => entries.set(request.url, new Response(`${name} ${request.url}`)));
          return Promise.resolve();
        });
        return Promise.resolve({ addAll, put });
      },
      keys: () => Promise.resolve([...caches.keys()]),
      delete: (name: string) => Promise.resolve(caches.delete(name)),
      match: (url: string, { cacheName }: { cacheName?: string }) => {
        const names = cacheName === undefined ? [...caches.keys()] : [cacheName];
        const hit = names.map((name) => caches.get(name)?.get(url)).find(Boolean);
        return Promise.resolve(hit?.clone());
      },
    },
  };

  const dispatch = async (type: string, event: Record<string, unknown> = {}) => {
    const waited: Promise<unknown>[] = [];
    listeners.get(type)?.({ ...event, waitUntil: (promise: Promise<unknown>) => waited.push(promise) });
    await Promise.all(waited);
  };

  const request = async (path: string, mode = 'cors', method = 'GET') => {
    const respondWith = vi.fn<(response: Response | Promise<Response>) => void>();
    await dispatch('fetch', { request: { method, mode, url: new URL(path, origin).href }, respondWith });
    const answer = respondWith.mock.calls[0]?.[0];
    return answer && (await answer);
  };

  return { scope, caches, cache, addAll, put, dispatch, request };
}

function appWorker(options?: Parameters<typeof fakeScope>[0]) {
  const fake = fakeScope(options);
  startAppWorker(fake.scope as unknown as AppWorkerScope, app);
  return fake;
}

describe('service worker', () => {
  it('fetches every file of the app past the cache of the browser and does not take over by itself', async () => {
    const { scope, addAll, dispatch } = appWorker();

    await dispatch('install');

    const requests = addAll.mock.calls[0]![0];
    expect(requests.map(({ url, cache }) => [url, cache])).toEqual([
      [`${origin}/assets/a.js`, 'no-cache'],
      [`${origin}/favicon.svg`, 'no-cache'],
    ]);
    expect(scope.skipWaiting).not.toHaveBeenCalled();
  });

  it('takes over when the page asks for it', async () => {
    const { scope, dispatch } = appWorker();

    await dispatch('message', { data: 'something else' });
    expect(scope.skipWaiting).not.toHaveBeenCalled();
    await dispatch('message', { data: activateMessage });

    expect(scope.skipWaiting).toHaveBeenCalledOnce();
  });

  it('answers the pages of the app with the shell and its files from the cache', async () => {
    const { scope, request, dispatch } = appWorker();
    await dispatch('install');

    const page = await request('/campaigns/1', 'navigate');
    const file = await request('/assets/a.js?x=1');

    expect(await page!.text()).toBe(app.shell);
    expect(page!.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(await file!.text()).toBe(`lorewyrm-app-2 ${origin}/assets/a.js`);
    expect(scope.fetch).not.toHaveBeenCalled();
  });

  it('takes a file from its own cache first, then from an older one, then from the network', async () => {
    const { cache, request } = appWorker({ cacheNames: ['lorewyrm-app-1', 'lorewyrm-app-2'] });
    cache('lorewyrm-app-1').set(`${origin}/assets/a.js`, new Response('old'));
    cache('lorewyrm-app-2').set(`${origin}/assets/a.js`, new Response('own'));
    cache('lorewyrm-app-1').set(`${origin}/assets/old-chunk.js`, new Response('only old'));

    expect(await (await request('/assets/a.js'))!.text()).toBe('own');
    expect(await (await request('/assets/old-chunk.js'))!.text()).toBe('only old');
    cache('lorewyrm-app-1').clear();
    expect(await (await request('/assets/old-chunk.js'))!.text()).toBe('from the network');
  });

  it.each([
    '/graphql',
    '/mcp',
    '/bff/user',
    '/bff/login',
    '/bff/logout',
    '/images/1',
    '/api/plugin-host',
    '/signin-oidc',
    '/signout-callback-oidc',
    '/health',
    '/admin/packages',
    '/admin/content-packs',
  ])('never answers or stores %s', async (path) => {
    const { caches, put, addAll, request } = appWorker();

    expect(await request(path, 'navigate')).toBeUndefined();
    expect(await request(path)).toBeUndefined();
    expect(await request(path, 'cors', 'POST')).toBeUndefined();
    expect(put).not.toHaveBeenCalled();
    expect(addAll).not.toHaveBeenCalled();
    expect(caches.size).toBe(0);
  });

  it('removes the older caches when one window is left, and nothing else', async () => {
    const names = ['lorewyrm-app-0', 'other', 'lorewyrm-app-1', 'lorewyrm-app-2', 'lorewyrm-app-3'];
    const { scope, caches, dispatch } = appWorker({ cacheNames: names });

    await dispatch('activate');

    expect([...caches.keys()]).toEqual(['other', 'lorewyrm-app-2', 'lorewyrm-app-3']);
    expect(scope.clients.claim).toHaveBeenCalledOnce();
  });

  it('keeps the older caches while another window may need them', async () => {
    const { caches, dispatch } = appWorker({ cacheNames: ['lorewyrm-app-1', 'lorewyrm-app-2'], windows: 2 });

    await dispatch('activate');

    expect([...caches.keys()]).toEqual(['lorewyrm-app-1', 'lorewyrm-app-2']);
  });
});

describe('turned off worker', () => {
  it('takes over at once, removes the caches of the app and unregisters', async () => {
    const fake = fakeScope({ cacheNames: ['lorewyrm-app-1', 'other'] });
    startTurnedOffWorker(fake.scope as unknown as TurnedOffScope);

    await fake.dispatch('install');
    await fake.dispatch('activate');

    expect(fake.scope.skipWaiting).toHaveBeenCalledOnce();
    expect([...fake.caches.keys()]).toEqual(['other']);
    expect(fake.scope.registration.unregister).toHaveBeenCalledOnce();
    expect(await fake.request('/', 'navigate')).toBeUndefined();
  });
});
