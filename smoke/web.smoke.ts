import { test } from '@playwright/test';

import { collectErrors, expectAppShell, expectSignInPage } from './collect-errors';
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
