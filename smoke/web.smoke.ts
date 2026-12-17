import { join } from 'node:path';

import { test } from '@playwright/test';

import { collectErrors, expectAppShell, expectSignInPage } from './collect-errors';
import { webIndexPath } from './paths';
import { expectPluginsRunInWorker, pluginWorkerAsset } from './plugin-worker';
import { signedInRoutes } from './smoke-routes';
import { ApiSession, stubApi } from './stub-api';

test('web shows the sign-in page when signed out', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedOut);

  await page.goto('/');
  await expectSignInPage(page);

  collector.expectNone();
});

for (const route of signedInRoutes) {
  test(`web renders ${route} in the app shell when signed in`, async ({ page }) => {
    const collector = collectErrors(page);
    await stubApi(page, collector, ApiSession.SignedIn);

    await page.goto(route);
    await expectAppShell(page);

    collector.expectNone();
  });
}

test('web runs every rule plugin in the built plugin worker with the golden results', async ({ page }) => {
  const collector = collectErrors(page);
  await stubApi(page, collector, ApiSession.SignedOut);
  await page.goto('/');
  await expectSignInPage(page);

  await expectPluginsRunInWorker(page, `/assets/${pluginWorkerAsset(join(webIndexPath, '../assets'))}`);

  collector.expectNone();
});
