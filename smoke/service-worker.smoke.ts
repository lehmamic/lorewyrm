import { expect, type Page, test } from '@playwright/test';

import { buildServiceWorker } from '../tooling/service-worker-plugin.ts';
import { startAppServer } from './app-server';
import { expectSignInPage } from './collect-errors';

let app: Awaited<ReturnType<typeof startAppServer>>;

test.beforeEach(async () => {
  app = await startAppServer();
});

test.afterEach(() => app.stop());

async function openControlled(page: Page, path = '/') {
  await page.goto(`${app.url}${path}`);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

const offlineHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Offline' });

const update = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update();
  });

const cachedPaths = (page: Page) =>
  page.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return requests.flat().map(({ url }) => new URL(url).pathname);
  });

test('the second start takes the app from the cache', async ({ page }) => {
  await openControlled(page);
  await expectSignInPage(page);
  app.requests.length = 0;

  await page.reload();
  await expectSignInPage(page);

  expect(app.requests).toContain('/bff/user');
  expect(app.requests.filter((path) => path === '/' || path.startsWith('/assets/'))).toEqual([]);
});

test('without a connection the app says so, and goes on by itself', async ({ page, context }) => {
  await openControlled(page);
  await expectSignInPage(page);
  await context.setOffline(true);

  await page.reload();
  await expect(offlineHeading(page)).toBeVisible();
  await page.goto(`${app.url}/campaigns`);
  await expect(offlineHeading(page)).toBeVisible();
  await context.setOffline(false);

  await expectSignInPage(page);
});

test('nothing of the server goes through the worker', async ({ page }) => {
  await openControlled(page);
  const paths = ['/graphql', '/mcp', '/bff/user', '/bff/login', '/images/x', '/api/plugin-host'];
  const fromWorker: string[] = [];
  page.on('response', (response) => {
    if (response.fromServiceWorker() && paths.includes(new URL(response.url()).pathname)) {
      fromWorker.push(response.url());
    }
  });
  app.requests.length = 0;

  await page.evaluate(async (all) => {
    for (const path of all) {
      await fetch(path);
      await fetch(path, { method: 'POST' });
    }
  }, paths);
  for (const path of paths) {
    const response = await page.goto(`${app.url}${path}`);
    expect(response!.fromServiceWorker(), path).toBe(false);
  }

  expect(fromWorker).toEqual([]);
  for (const path of paths) {
    expect(app.requests.filter((request) => request === path).length, path).toBeGreaterThanOrEqual(3);
  }
  await openControlled(page);
  const cached = await cachedPaths(page);
  expect(cached).toContain('/manifest.webmanifest');
  expect(cached.filter((path) => !/^\/(assets\/[^/]+|[^/]+\.(png|ico|svg|webmanifest))$/.test(path))).toEqual([]);
});

test('a new version waits until the person asks for it', async ({ page }) => {
  app.signIn();
  await openControlled(page, '/settings/appearance');
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await page.evaluate(() => Object.assign(window, { stillTheSamePage: true }));
  await app.write('index.html', (await app.read('index.html')).replace('<head>', '<head><!-- next version -->'));
  await app.write('sw.js', await buildServiceWorker(app.folder, true));

  await update(page);
  await page.getByRole('button', { name: 'Update', exact: true }).click();
  expect(await page.evaluate(() => 'stillTheSamePage' in window)).toBe(true);
  await page.getByRole('button', { name: 'Reload', exact: true }).click();

  await page.waitForFunction(() => !('stillTheSamePage' in window));
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  expect(await page.content()).toContain('<!-- next version -->');
  await expect(page.getByRole('button', { name: 'Update', exact: true })).toBeHidden();
});

test('a tab of the old version still gets its files after another tab took the new version', async ({
  page,
  context,
}) => {
  app.signIn();
  await openControlled(page, '/settings/appearance');
  const oldChunk = (await cachedPaths(page)).find((path) => /^\/assets\/scene-graph-.*\.js$/.test(path))!;
  await app.write('assets/scene-graph-next.js', await app.read(oldChunk));
  await app.remove(oldChunk);
  await app.write('sw.js', await buildServiceWorker(app.folder, true));
  await update(page);
  await expect(page.getByRole('button', { name: 'Update', exact: true })).toBeVisible();

  // A new tab takes the new version over and loads itself again
  const second = await context.newPage();
  await second.goto(`${app.url}/settings/appearance`);
  const active = () => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.waiting === null);
  await expect.poll(active).toBe(true);
  app.requests.length = 0;
  const status = await page.evaluate(async (path) => (await fetch(path, { cache: 'no-store' })).status, oldChunk);

  expect(status).toBe(200);
  expect(app.requests).not.toContain(oldChunk);
  await expect(page.getByRole('button', { name: 'Update', exact: true })).toBeVisible();
});

test('a turned off worker removes itself and its cache', async ({ page }) => {
  await openControlled(page);
  await expectSignInPage(page);
  await app.write('sw.js', await buildServiceWorker(app.folder, false));

  await update(page);

  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  expect(await cachedPaths(page)).toEqual([]);
  await page.reload();
  await expectSignInPage(page);
});
