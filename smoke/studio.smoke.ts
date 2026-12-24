import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { _electron as electron, type ElectronApplication, expect, type Page, test } from '@playwright/test';

import { collectErrors, type ErrorCollector, expectSignInPage } from './collect-errors';
import { studioMainPath, studioRoot } from './paths';
import { expectPluginsRunInWorker, pluginWorkerAsset } from './plugin-worker';

const electronPath = createRequire(join(studioRoot, 'package.json'))('electron') as string;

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
    env: {
      ...process.env,
      ELECTRON_RENDERER_URL: '',
      DM_STUDIO_HIDDEN: '1',
      DM_STUDIO_AGENT_PATH: join(userDataDir, 'agent-programs'),
      DM_STUDIO_AGENT_WORKSPACE: join(userDataDir, 'agent-workspace'),
      DM_STUDIO_UPDATE_FAKE: '',
    },
    timeout: 30_000,
  });
  app.process().stderr?.on('data', (chunk: Buffer) => mainOutput.push(chunk.toString()));
  app.on('console', (message) => {
    if (message.type() === 'error') {
      mainConsoleErrors.push(message.text());
    }
  });

  window = await app.firstWindow({ timeout: 30_000 });
  collector = collectErrors(window);
  await window.reload();
});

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

test('studio runs every rule plugin in the built plugin worker under its CSP', async () => {
  await expectSignInPage(window);
  const asset = pluginWorkerAsset(join(studioRoot, 'out/renderer/assets'));

  await expectPluginsRunInWorker(window, `./assets/${asset}`);

  expect(mainConsoleErrors, 'console errors in the main process').toEqual([]);
  collector.expectNone();
});
