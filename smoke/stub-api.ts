import type { Page } from '@playwright/test';

import type { ErrorCollector } from './collect-errors';
import { smokeUser } from './smoke-routes';

const apiPatterns = [
  '**/bff/**',
  '**/graphql',
  '**/graphql?*',
  '**/mcp',
  '**/mcp/**',
  '**/signin-oidc*',
  '**/signout-callback-oidc*',
];

export const ApiSession = {
  SignedOut: 'signed-out' as ApiSession,
  SignedIn: 'signed-in' as ApiSession,
};
export type ApiSession = 'signed-out' | 'signed-in';

export async function stubApi(page: Page, collector: ErrorCollector, session: ApiSession) {
  for (const pattern of apiPatterns) {
    await page.route(pattern, (route) => {
      const request = route.request();
      collector.errors.push(`Unexpected API call: ${request.method()} ${request.url()}`);
      return route.fulfill({ status: 500, body: 'unexpected API call in smoke test' });
    });
  }

  await page.route('**/bff/user', (route) => {
    if (session === ApiSession.SignedIn) {
      return route.fulfill({ status: 200, json: smokeUser });
    }
    collector.allow(route.request().url());
    return route.fulfill({ status: 401 });
  });
}
