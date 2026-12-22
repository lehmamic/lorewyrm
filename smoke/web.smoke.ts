import { join } from 'node:path';

import { test } from '@playwright/test';

import { expectCampaignTheme, expectCharacterPages, expectStatblockPage } from './campaign-theme';
import {
  characterFlowSeed,
  createAndAssignCharacter,
  expectCharacterFlowMutations,
  playAndLevelUp,
} from './character-flow';
import { collectErrors, expectAppShell, expectSignInPage } from './collect-errors';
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
import {
  expectBookColumns,
  expectEntryTypesReachable,
  expectFullWidthTable,
  expectNoSidewaysScroll,
  layoutWidths,
} from './layout';
import { expectNarrowNavigation, expectNpcPage } from './npc-page';
import { webIndexPath } from './paths';
import { expectPlanMode } from './plan-mode';
import { expectPlayerArticles } from './player-articles';
import { expectPluginsRunInWorker, pluginWorkerAsset } from './plugin-worker';
import { switchThemeAndLanguage } from './preferences';
import { expectCardPrints, expectCharacterPrints, expectTwoPages } from './print-views';
import { expectOfflineNotice, expectRefresh } from './refresh';
import { expectDockedTools, expectToolsOnSmallScreens, sideToolRoutes } from './side-tools';
import { createSmokeGraphQLStore } from './smoke-graphql-store';
import { signedInRoutes } from './smoke-routes';
import {
  createSrdCleric,
  expectSrdFlowMutations,
  readSheetAndLevelUp,
  srdCharacterFlowSeed,
} from './srd-character-flow';
import { ApiSession, stubApi } from './stub-api';
import { expectNoStudioDownload, expectStudioDownload, pretendToBeOn } from './studio-download';

test('web shows the sign-in page when signed out', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedOut);

  await page.goto('/');
  await expectSignInPage(page);

  collector.expectNone();
});

for (const route of [...signedInRoutes, ...sideToolRoutes]) {
  test(`web renders ${route} in the app shell when signed in`, async ({ page }) => {
    const collector = collectErrors(page);
    await stubApi(page, collector, ApiSession.SignedIn);

    await page.goto(route);
    await expectAppShell(page);
    for (const width of layoutWidths) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoSidewaysScroll(page, `${route} at ${width} px`);
    }

    collector.expectNone();
  });
}

test('web shows the theme of the rule plugin inside a campaign', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);
  const open = (route: string) => page.goto(route);

  await open('/');
  await expectCampaignTheme(page, open);

  collector.expectNone();
});

test('web shows the sheet, the creation flow and a stat block of the rule plugin', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);
  const open = (route: string) => page.goto(route);

  await expectCharacterPages(page, open);
  await expectStatblockPage(page, open);

  collector.expectNone();
});

test('web shows the details of an NPC', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);
  const open = (route: string) => page.goto(route);

  await expectNpcPage(page, open);

  collector.expectNone();
});

test('web shows players the published articles read-only', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn, { isPlayer: true });

  await expectPlayerArticles(page, (route) => page.goto(route));

  collector.expectNone();
});

test.describe('web on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('web keeps the campaign navigation usable on a phone', async ({ page }) => {
    const collector = collectErrors(page);
    await stubApi(page, collector, ApiSession.SignedIn);

    await expectNarrowNavigation(page, (route) => page.goto(route));

    collector.expectNone();
  });
});

test('web reaches every entry type of the compendium in every width', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);

  for (const width of layoutWidths) {
    await page.setViewportSize({ width, height: 900 });
    await expectEntryTypesReachable(page, (route) => page.goto(route));
  }

  collector.expectNone();
});

test('web uses a large screen for lists and keeps the text of a book readable', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);
  await page.setViewportSize({ width: 1920, height: 1080 });

  await expectFullWidthTable(page, (route) => page.goto(route));
  await expectBookColumns(page, (route) => page.goto(route));

  collector.expectNone();
});

test('web refreshes the view without a reload and says when it is offline', async ({ page, context }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);
  let queries = 0;
  page.on('request', (request) => (queries += request.url().endsWith('/graphql') ? 1 : 0));
  const countQueries = () => queries;

  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto('/');
  await expectOfflineNotice(page, { countQueries, setOffline: (isOffline) => context.setOffline(isOffline) });
  await expectRefresh(page, { open: (route) => page.goto(route), countQueries });

  collector.expectNone();
});

test('web switches the theme and the language in the avatar menu', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);

  await page.goto('/');
  await switchThemeAndLanguage(page);

  collector.expectNone();
});

test('web offers the Studio on a Mac until the banner is closed', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);
  await pretendToBeOn(page, { platform: 'MacIntel', maxTouchPoints: 0 });

  await expectStudioDownload(page, () => page.goto('/'));

  collector.expectNone();
});

test('web does not offer the Studio on an iPad', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);
  await pretendToBeOn(page, { platform: 'MacIntel', maxTouchPoints: 5 });

  await page.goto('/');
  await expectNoStudioDownload(page);

  collector.expectNone();
});

test('web prints cards in both languages', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);

  await expectCardPrints(page, (route) => page.goto(route));

  collector.expectNone();
});

test('web shows a plot with its scene graph in the plan mode', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);

  await expectPlanMode(page, (route) => page.goto(route));

  collector.expectNone();
});

test('web links entries in a text, shows their short version and opens them in the side panel', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);

  await expectEntryLinks(page, (route) => page.goto(route));

  collector.expectNone();
});

test('web docks the tools beside the page and keeps the width', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);
  await page.setViewportSize({ width: 1440, height: 900 });

  await expectDockedTools(page, (route) => page.goto(route));

  collector.expectNone();
});

test('web shows the tools as an overlay on a tablet and as a sheet on a phone', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);

  await expectToolsOnSmallScreens(
    page,
    (route) => page.goto(route),
    (width, height) => page.setViewportSize({ width, height }),
  );

  collector.expectNone();
});

test('web finds an article and a compendium entry through the command bar', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedIn);

  await page.goto('/');
  await findThroughCommandBar(page);

  collector.expectNone();
});

test('web creates a world and a campaign with a rule system, builds an encounter, runs a session and rolls from a compendium entry', async ({
  page,
}) => {
  const collector = collectErrors(page);
  const store = createSmokeGraphQLStore(flowSeed);
  await stubApi(page, collector, ApiSession.SignedIn, { store });

  await page.goto('/');
  await createWorldAndCampaign(page);
  await createSession(page);
  await buildEncounter(page);
  await runSession(page);
  await writeSessionLog(page);
  await createNpc(page);
  await rollFromCompendium(page);

  expectFlowMutations(store.mutations, store.unexpected);
  collector.expectNone();
});

test('web creates a D&D character through every step, assigns it to a campaign and levels it up', async ({ page }) => {
  const collector = collectErrors(page);
  const store = createSmokeGraphQLStore(characterFlowSeed);
  await stubApi(page, collector, ApiSession.SignedIn, { store });

  await page.goto('/');
  await createAndAssignCharacter(page);
  await playAndLevelUp(page);

  expectCharacterFlowMutations(store.mutations, store.unexpected);
  collector.expectNone();
});

test('web creates a cleric and levels it up without a single book', async ({ page }) => {
  const collector = collectErrors(page);
  const store = createSmokeGraphQLStore(srdCharacterFlowSeed);
  await stubApi(page, collector, ApiSession.SignedIn, { store });

  await page.goto('/');
  await createSrdCleric(page);
  await expectCharacterPrints(page, () => expectTwoPages(page));
  await readSheetAndLevelUp(page);

  expectSrdFlowMutations(store.mutations, store.unexpected);
  collector.expectNone();
});

test('web runs every rule plugin in the built plugin worker with the golden results', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedOut);
  await page.goto('/');
  await expectSignInPage(page);

  await expectPluginsRunInWorker(page, `/assets/${pluginWorkerAsset(join(webIndexPath, '../assets'))}`);

  collector.expectNone();
});
