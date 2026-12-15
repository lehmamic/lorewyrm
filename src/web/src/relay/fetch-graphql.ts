import type { FetchGraphQL } from '@dm-tool/shared';

export const fetchGraphQL: FetchGraphQL = async (request) => {
  const response = await fetch('/graphql', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRF': '1' },
    body: JSON.stringify(request),
  });

  if (response.status === 401) {
    window.location.assign(
      `/bff/login?returnUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`,
    );
    throw new Error('The session has expired.');
  }

  if (!response.ok && !response.headers.get('content-type')?.includes('json')) {
    throw new Error(`GraphQL request failed with ${response.status}.`);
  }

  return response.json();
};
