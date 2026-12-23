import { supportedApiVersions } from '@lorewyrm/plugin-api';
import type { FetchGraphQL } from '@lorewyrm/shared';

import { loginUrl } from '../auth/login-url';

const keepaliveLimit = 60_000;

function outlivesThePage(body: string): boolean {
  return document.visibilityState === 'hidden' && new Blob([body]).size < keepaliveLimit;
}

export const fetchGraphQL: FetchGraphQL = async (request) => {
  const body = JSON.stringify(request);
  const response = await fetch('/graphql', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF': '1',
      'X-Plugin-Api': supportedApiVersions.join(', '),
    },
    body,
    keepalive: outlivesThePage(body),
  });

  if (response.status === 401) {
    window.location.assign(loginUrl(document.documentElement.lang));
    throw new Error('The session has expired.');
  }

  if (!response.ok && !response.headers.get('content-type')?.includes('json')) {
    throw new Error(`GraphQL request failed with ${response.status}.`);
  }

  return response.json();
};
