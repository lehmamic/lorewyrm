import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { collectErrors, expectSignInPage } from './collect-errors';
import { webIndexPath } from './paths';
import { expectPluginsRunInWorker, pluginWorkerAsset } from './plugin-worker';

// The preview server passes these on to a server that may be running on this computer.
const apiPaths = /^\/(graphql|mcp|bff|images|api|signin-oidc|signout-callback-oidc)\b/;

test('web runs every rule plugin in the built plugin worker with the golden results', async ({ page }) => {
  const collector = collectErrors(page);
  const unexpectedCalls: string[] = [];
  await page.route(
    (url) => apiPaths.test(url.pathname),
    (route) => {
      unexpectedCalls.push(route.request().url());
      return route.abort();
    },
  );
  await page.route('**/bff/user', (route) => {
    collector.allow(route.request().url());
    return route.fulfill({ status: 401 });
  });
  await page.goto('/');
  await expectSignInPage(page);

  await expectPluginsRunInWorker(page, `/assets/${pluginWorkerAsset(join(webIndexPath, '../assets'))}`);

  expect(unexpectedCalls, 'calls to the API').toEqual([]);
  collector.expectNone();
});
