import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { _electron as electron, type ElectronApplication, expect, type Page, test } from '@playwright/test';

import { collectErrors, type ErrorCollector, expectAppShell, expectSignInPage } from './collect-errors';
import { studioMainPath, studioRoot } from './paths';
import { expectPluginsRunInWorker, pluginWorkerAsset } from './plugin-worker';
import { smokeGraphQLData } from './smoke-graphql';
import { signedInRoutes, smokeUser } from './smoke-routes';

const electronPath = createRequire(join(studioRoot, 'package.json'))('electron') as string;

test.describe.configure({ mode: 'serial' });

let userDataDir: string;
let app: ElectronApplication;
let window: Page;
let collector: ErrorCollector;
const mainOutput: string[] = [];
const mainConsoleErrors: string[] = [];

test.beforeAll(async () => {
  userDataDir = await realpath(await mkdtemp(join(tmpdir(), 'dm-tool-studio-smoke-')));
  app = await electron.launch({
    executablePath: electronPath,
    args: [studioMainPath, `--user-data-dir=${userDataDir}`, '--lang=en-US'],
    cwd: studioRoot,
    env: { ...process.env, ELECTRON_RENDERER_URL: '', DM_STUDIO_HIDDEN: '1' },
    timeout: 30_000,
  });
  app.process().stderr?.on('data', (chunk: Buffer) => mainOutput.push(chunk.toString()));
  app.on('console', (message) => {
    if (message.type() === 'error') {
      mainConsoleErrors.push(message.text());
    }
  });

  await app.evaluate(({ ipcMain }, data) => {
    const calls: string[] = [];
    (globalThis as { smokeGraphQLCalls?: string[] }).smokeGraphQLCalls = calls;
    ipcMain.removeHandler('studio:graphql');
    ipcMain.handle('studio:graphql', (_event, request: { query?: string }) => {
      const match = /(query|mutation|subscription)\s+(\w+)/.exec(request?.query ?? '');
      if (match?.[1] === 'query') {
        return { data };
      }
      calls.push(`Unexpected GraphQL call: ${match?.[2] ?? 'anonymous'}`);
      throw new Error('unexpected GraphQL call in smoke test');
    });
  }, smokeGraphQLData);

  window = await app.firstWindow({ timeout: 30_000 });
  collector = collectErrors(window);
  await window.reload();
});

async function expectNoErrors() {
  const graphQLCalls = await app.evaluate(
    () => (globalThis as { smokeGraphQLCalls?: string[] }).smokeGraphQLCalls ?? [],
  );
  expect(graphQLCalls, 'unexpected GraphQL calls').toEqual([]);
  expect(mainConsoleErrors, 'console errors in the main process').toEqual([]);
  collector.expectNone();
}

test.afterAll(async () => {
  await app?.close();
  if (userDataDir) {
    await rm(userDataDir, { recursive: true, force: true });
  }
});

test.afterEach(async ({}, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus && mainOutput.length > 0) {
    await testInfo.attach('electron-main-stderr', { body: mainOutput.join(''), contentType: 'text/plain' });
  }
});

test('studio keeps its user data in the temporary directory', async () => {
  const userData = await app.evaluate(({ app: electronApp }) => electronApp.getPath('userData'));
  expect(userData).toBe(userDataDir);
});

test('studio shows the sign-in page when signed out', async () => {
  await expectSignInPage(window);
  await expectNoErrors();
});

test('studio renders the app shell on every route when signed in', async () => {
  await app.evaluate(({ ipcMain }, user) => {
    ipcMain.removeHandler('studio:auth:user');
    ipcMain.handle('studio:auth:user', () => ({ displayName: user.displayName, email: user.email }));
  }, smokeUser);

  const indexUrl = window.url().split('#')[0];

  for (const route of signedInRoutes) {
    await window.goto(`${indexUrl}#${route}`);
    await window.reload();
    await expectAppShell(window);
  }

  await expectNoErrors();
});

test('studio runs every rule plugin in the built plugin worker under its CSP', async () => {
  const asset = pluginWorkerAsset(join(studioRoot, 'out/renderer/assets'));

  await expectPluginsRunInWorker(window, `./assets/${asset}`);

  await expectNoErrors();
});
