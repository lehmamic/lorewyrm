import type { Page } from '@playwright/test';

import type { ErrorCollector } from './collect-errors';
import {
  smokeGraphQLData,
  smokeNodes,
  smokePlayerData,
  smokePlayerNodes,
  smokePreferencesAnswer,
} from './smoke-graphql';
import type { SmokeGraphQLRequest, SmokeGraphQLStore } from './smoke-graphql-store';
import { smokeUser } from './smoke-routes';

const apiPatterns = [
  '**/bff/**',
  '**/graphql',
  '**/graphql?*',
  '**/images/**',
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

function withoutUnaskedBundles(data: unknown, query: string): string {
  const unasked = ['pack', 'script'].filter((field) => !new RegExp(`\\b${field}\\b`).test(query));
  return JSON.stringify({ data }, (key, value: unknown) => (unasked.includes(key) ? undefined : value));
}

export async function stubApi(
  page: Page,
  collector: ErrorCollector,
  session: ApiSession,
  options: { store?: SmokeGraphQLStore; isPlayer?: boolean } = {},
) {
  for (const pattern of apiPatterns) {
    await page.route(pattern, (route) => {
      const request = route.request();
      collector.errors.push(`Unexpected API call: ${request.method()} ${request.url()}`);
      return route.fulfill({ status: 500, body: 'unexpected API call in smoke test' });
    });
  }

  await page.route('**/graphql', (route) => {
    const body = route.request().postDataJSON() as SmokeGraphQLRequest | null;

    if (session === ApiSession.SignedIn && options.store) {
      const response = options.store.resolve(body ?? {});
      return route.fulfill({ status: 200, json: response });
    }

    if (session === ApiSession.SignedIn && /^\s*query\s/.test(body?.query ?? '')) {
      const id = String(body?.variables?.id);
      const data = options.isPlayer
        ? { ...smokePlayerData, node: smokePlayerNodes[id] ?? null }
        : { ...smokeGraphQLData, node: smokeNodes[id] ?? smokeGraphQLData.node };
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: withoutUnaskedBundles(data, body?.query ?? ''),
      });
    }

    if (session === ApiSession.SignedIn && /\bupdateMyPreferences\s*\(/.test(body?.query ?? '')) {
      return route.fulfill({ status: 200, json: { data: smokePreferencesAnswer } });
    }

    collector.errors.push(`Unexpected GraphQL call: ${body?.query?.slice(0, 80) ?? ''}`);
    return route.fulfill({ status: 500, body: 'unexpected GraphQL call in smoke test' });
  });

  await page.route('**/bff/user', (route) => {
    if (session === ApiSession.SignedIn) {
      return route.fulfill({ status: 200, json: smokeUser });
    }
    collector.allow(route.request().url());
    return route.fulfill({ status: 401 });
  });
}
