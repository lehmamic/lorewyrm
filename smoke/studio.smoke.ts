import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { _electron as electron, type ElectronApplication, expect, type Page, test } from '@playwright/test';

import {
  endAndResumeAgentSession,
  expectAgentSettings,
  expectShippedSkills,
  isRunning,
  workInAgentSession,
} from './agent-panel';
import { steerAppAsAgent } from './app-control';
import { expectCampaignTheme, expectCharacterPages, expectStatblockPage } from './campaign-theme';
import {
  characterFlowSeed,
  createAndAssignCharacter,
  expectCharacterFlowMutations,
  playAndLevelUp,
} from './character-flow';
import { collectErrors, type ErrorCollector, expectAppShell, expectSignInPage } from './collect-errors';
import { findThroughCommandBar } from './command-bar';
import { expectEntryLinks } from './entry-links';
import {
  buildEncounter,
  createNpc,
  createSession,
  createWorldAndCampaign,
  expectFlowMutations,
  flowSeed,
  rollFromCompendium,
  runSession,
  writeSessionLog,
} from './flow';
import { expectNoSidewaysScroll } from './layout';
import { expectNavigationBesideAgent, expectNpcPage } from './npc-page';
import { fakeAgentsPath, studioMainPath, studioRoot } from './paths';
import { expectPlanMode } from './plan-mode';
import { expectPluginsRunInWorker, pluginWorkerAsset } from './plugin-worker';
import { switchThemeAndLanguage } from './preferences';
import { expectCardPrints, expectCharacterPrints } from './print-views';
import { expectOfflineNotice, expectRefresh } from './refresh';
import { expectDockedTools, expectToolsBesideAgent, sideToolRoutes } from './side-tools';
import { smokeGraphQLData, smokeNodes, smokePreferencesAnswer } from './smoke-graphql';
import { createSmokeGraphQLStore, type SmokeGraphQLSeed, type SmokeGraphQLStore } from './smoke-graphql-store';
import { besideAgentRoutes, signedInRoutes, smokeUser } from './smoke-routes';
import {
  createSrdCleric,
  expectSrdFlowMutations,
  readSheetAndLevelUp,
  srdCharacterFlowSeed,
} from './srd-character-flow';
import { expectNoStudioDownload } from './studio-download';
import {
  downloadUpdate,
  expectRestartRefusedByAgent,
  fakeUpdateVersion,
  switchOffAutomaticUpdates,
} from './studio-updates';

const electronPath = createRequire(join(studioRoot, 'package.json'))('electron') as string;

test.describe.configure({ mode: 'serial' });

let userDataDir: string;
let agentWorkspace: string;
let app: ElectronApplication;
let window: Page;
let collector: ErrorCollector;
const mainOutput: string[] = [];
const mainConsoleErrors: string[] = [];

test.beforeAll(async () => {
  userDataDir = await realpath(await mkdtemp(join(tmpdir(), 'dm-tool-studio-smoke-')));
  agentWorkspace = join(userDataDir, 'shared-workspace');
  await switchOffAutomaticUpdates(userDataDir);
  app = await electron.launch({
    executablePath: electronPath,
    args: [studioMainPath, `--user-data-dir=${userDataDir}`, '--lang=en-US'],
    cwd: studioRoot,
    env: {
      ...process.env,
      ELECTRON_RENDERER_URL: '',
      DM_STUDIO_HIDDEN: '1',
      DM_STUDIO_AGENT_PATH: fakeAgentsPath,
      DM_STUDIO_AGENT_WORKSPACE: agentWorkspace,
      DM_STUDIO_UPDATE_FAKE: fakeUpdateVersion,
    },
    timeout: 30_000,
  });
  app.process().stderr?.on('data', (chunk: Buffer) => mainOutput.push(chunk.toString()));
  app.on('console', (message) => {
    if (message.type() === 'error') {
      mainConsoleErrors.push(message.text());
    }
  });

  await stubQueries();

  window = await app.firstWindow({ timeout: 30_000 });
  collector = collectErrors(window);
  await window.reload();
});

async function stubQueries() {
  await app.evaluate(
    ({ ipcMain }, { data, nodes, preferences }) => {
      const calls: string[] = [];
      (globalThis as { smokeGraphQLCalls?: string[] }).smokeGraphQLCalls = calls;
      const counter = globalThis as { smokeQueryCount?: number };
      counter.smokeQueryCount = 0;
      ipcMain.removeHandler('studio:graphql');
      ipcMain.handle('studio:graphql', (_event, request: { query?: string; variables?: { id?: string } }) => {
        const match = /(query|mutation|subscription)\s+(\w+)/.exec(request?.query ?? '');
        if (match?.[1] === 'query') {
          counter.smokeQueryCount = (counter.smokeQueryCount ?? 0) + 1;
          return { data: { ...data, node: nodes[request.variables?.id ?? ''] ?? data.node } };
        }
        if (/\bupdateMyPreferences\s*\(/.test(request?.query ?? '')) {
          return { data: preferences };
        }
        calls.push(`Unexpected GraphQL call: ${match?.[2] ?? 'anonymous'}`);
        throw new Error('unexpected GraphQL call in smoke test');
      });
    },
    { data: smokeGraphQLData, nodes: smokeNodes, preferences: smokePreferencesAnswer },
  );
}

async function resizeWindow(width: number, height: number) {
  await app.evaluate(
    ({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]?.setContentSize(size.width, size.height),
    { width, height },
  );
  await expect.poll(() => window.evaluate(() => innerWidth)).toBe(width);
}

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

async function signIn() {
  await app.evaluate(({ ipcMain }, user) => {
    ipcMain.removeHandler('studio:auth:user');
    ipcMain.handle('studio:auth:user', () => ({ displayName: user.displayName, email: user.email }));
  }, smokeUser);
}

async function openRoute(route: string) {
  await window.goto(`${window.url().split('#')[0]}#${route}`);
  await window.reload();
}

test('studio renders the app shell on every route when signed in and does not scroll sideways at 1024 px', async () => {
  await signIn();
  const { width, height } = await window.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  await resizeWindow(1024, 768);

  for (const route of [...signedInRoutes, ...sideToolRoutes]) {
    await openRoute(route);
    await expectAppShell(window);
    await expectNoSidewaysScroll(window, route);
  }

  await resizeWindow(width, height);

  await expectNoErrors();
});

test('studio shows the theme, the sheet and the creation flow of the rule plugin inside a campaign', async () => {
  await signIn();

  await openRoute('/');
  await expectCampaignTheme(window, openRoute);
  await expectCharacterPages(window, openRoute);
  await expectStatblockPage(window, openRoute);
  await expectNpcPage(window, openRoute);

  await expectNoErrors();
});

test('studio refreshes the view without a reload, says when it is offline and leaves the shortcut to the app', async () => {
  await signIn();
  const { width, height } = await window.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  await resizeWindow(1024, 500);
  const countQueries = () => app.evaluate(() => (globalThis as { smokeQueryCount?: number }).smokeQueryCount ?? 0);
  const setOffline = (isOffline: boolean) =>
    window.evaluate((offline) => {
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => !offline });
      globalThis.dispatchEvent(new Event(offline ? 'offline' : 'online'));
    }, isOffline);

  await openRoute('/');
  await expectOfflineNotice(window, { countQueries, setOffline });
  await expectRefresh(window, { open: openRoute, countQueries });

  const menuRoles = await app.evaluate(({ Menu }) =>
    (Menu.getApplicationMenu()?.items ?? []).flatMap((item) => [
      item.role?.toLowerCase(),
      ...(item.submenu?.items ?? []).map(({ role }) => role?.toLowerCase()),
    ]),
  );
  expect(menuRoles).toContain('forcereload');
  expect(menuRoles).not.toContain('reload');
  await resizeWindow(width, height);
  await expectNoErrors();
});

test('studio switches the theme and the language in the avatar menu', async () => {
  await signIn();
  await openRoute('/');

  await switchThemeAndLanguage(window);

  await expectNoErrors();
});

test('studio does not offer its own download', async () => {
  await signIn();
  await openRoute('/');

  await expectNoStudioDownload(window);

  await expectNoErrors();
});

test('studio prints cards in both languages', async () => {
  await signIn();

  await expectCardPrints(window, openRoute);

  await expectNoErrors();
});

test('studio shows a plot with its scene graph in the plan mode', async () => {
  await signIn();

  await expectPlanMode(window, openRoute);

  await expectNoErrors();
});

test('studio links entries in a text, shows their short version and opens them in the side panel', async () => {
  await signIn();

  await expectEntryLinks(window, openRoute);

  await expectNoErrors();
});

test('studio docks the tools beside the page and keeps the width', async () => {
  await signIn();
  const { width, height } = await window.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  await resizeWindow(1440, 900);

  await expectDockedTools(window, openRoute);

  await resizeWindow(width, height);
  await expectNoErrors();
});

test('studio finds an article and a compendium entry through the command bar', async () => {
  await signIn();
  await openRoute('/');

  await findThroughCommandBar(window);

  await expectNoErrors();
});

test('studio copies the link of the open view without the hash of its router', async () => {
  await signIn();
  await app.evaluate(({ ipcMain }) => {
    const copied: unknown[] = [];
    (globalThis as { smokeCopiedLinks?: unknown[] }).smokeCopiedLinks = copied;
    ipcMain.removeHandler('studio:copy-link');
    ipcMain.handle('studio:copy-link', (_event, path: unknown) => void copied.push(path));
  });
  await openRoute('/compendium?type=spell&q=e');

  await window.getByRole('button', { name: 'Copy link' }).click();

  await expect(window.getByText('Link copied')).toBeVisible();
  const copied = await app.evaluate(() => (globalThis as { smokeCopiedLinks?: unknown[] }).smokeCopiedLinks);
  expect(copied).toEqual(['/compendium?type=spell&q=e']);
  await expectNoErrors();
});

test('studio runs every rule plugin in the built plugin worker under its CSP', async () => {
  const asset = pluginWorkerAsset(join(studioRoot, 'out/renderer/assets'));

  await expectPluginsRunInWorker(window, `./assets/${asset}`);

  await expectNoErrors();
});

type StoreGlobal = { smokeGraphQLStore?: SmokeGraphQLStore };

async function installStore(graphQLSeed: SmokeGraphQLSeed) {
  await app.evaluate(
    ({ ipcMain }, { source, seed }) => {
      let store: SmokeGraphQLStore;
      try {
        const create = new Function(`return (${source})`)() as typeof createSmokeGraphQLStore;
        store = create(seed);
      } catch (error) {
        throw new Error(`The smoke GraphQL store must be self-contained to run in the main process: ${String(error)}`, {
          cause: error,
        });
      }
      (globalThis as StoreGlobal).smokeGraphQLStore = store;
      ipcMain.removeHandler('studio:graphql');
      ipcMain.handle('studio:graphql', (_event, request: Parameters<SmokeGraphQLStore['resolve']>[0]) =>
        store.resolve(request),
      );
    },
    { source: createSmokeGraphQLStore.toString(), seed: graphQLSeed },
  );
}

async function recordedCalls() {
  return app.evaluate(() => {
    const store = (globalThis as StoreGlobal).smokeGraphQLStore;
    return { mutations: store?.mutations ?? [], unexpected: store?.unexpected ?? ['store not installed'] };
  });
}

test('studio creates a world and a campaign, builds an encounter, runs a session and rolls from a compendium entry', async () => {
  await signIn();
  await installStore(flowSeed);

  await openRoute('/');
  await createWorldAndCampaign(window);
  await createSession(window);
  await buildEncounter(window);
  await runSession(window);
  await writeSessionLog(window);
  await createNpc(window);
  await rollFromCompendium(window);

  const { mutations, unexpected } = await recordedCalls();
  expectFlowMutations(mutations, unexpected);
  await expectNoErrors();
});

test('studio creates a D&D character through every step, assigns it to a campaign and levels it up', async () => {
  await signIn();
  await installStore(characterFlowSeed);

  await openRoute('/');
  await createAndAssignCharacter(window);
  await playAndLevelUp(window);

  const { mutations, unexpected } = await recordedCalls();
  expectCharacterFlowMutations(mutations, unexpected);
  await expectNoErrors();
});

test('studio creates a cleric and levels it up without a single book', async () => {
  await signIn();
  await installStore(srdCharacterFlowSeed);

  await openRoute('/');
  await createSrdCleric(window);
  await expectCharacterPrints(window);
  await readSheetAndLevelUp(window);

  const { mutations, unexpected } = await recordedCalls();
  expectSrdFlowMutations(mutations, unexpected);
  await expectNoErrors();
});

test('studio shows the agents of this computer in the settings and tests the connection', async () => {
  await signIn();
  await stubQueries();
  await openRoute('/settings/agent');

  await expectAgentSettings(window);

  await expectNoErrors();
});

test('studio finds an update, downloads it and shows the notice', async () => {
  await signIn();
  await stubQueries();
  await openRoute('/settings/updates');

  await downloadUpdate(window);

  await expectNoErrors();
});

test('studio works with an agent in a terminal, lets it steer the app, resumes it and leaves no process behind', async () => {
  await signIn();
  await stubQueries();
  await openRoute('/');

  const ended = await workInAgentSession(window);
  await expectShippedSkills(agentWorkspace);
  await steerAppAsAgent(window, userDataDir);
  await endAndResumeAgentSession(window);
  await expect.poll(() => isRunning(ended)).toBe(false);

  await expect(window.locator('.xterm-rows')).toContainText(/agent \d+ started/);
  const resumed = Number(/agent (\d+) started/.exec(await window.locator('.xterm-rows').innerText())?.[1]);
  expect(isRunning(resumed)).toBe(true);
  await expectRestartRefusedByAgent(window);

  await resizeWindow(1024, 768);
  for (const route of besideAgentRoutes) {
    await openRoute(route);
    await expectAppShell(window);
    await expectNoSidewaysScroll(window, `${route} beside the agent`);
  }

  await expectToolsBesideAgent(window, openRoute);

  await resizeWindow(800, 600);
  await expectNavigationBesideAgent(window, openRoute);
  await expectNoErrors();

  await app.close();
  await expect.poll(() => isRunning(resumed)).toBe(false);
});
