import { supportedApiVersions } from '@lorewyrm/plugin-api';

import type { OidcSession } from './auth/oidc-session';
import type { StudioConfig } from './studio-config';

export type GraphQLRequest = {
  query: string;
  variables?: Record<string, unknown>;
};

export async function executeGraphQL(
  config: StudioConfig,
  session: OidcSession,
  request: GraphQLRequest,
): Promise<unknown> {
  const accessToken = await session.accessToken();
  if (!accessToken) {
    throw new Error('Not signed in.');
  }

  const response = await fetch(`${config.apiUrl}/graphql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      'X-Plugin-Api': supportedApiVersions.join(', '),
    },
    body: JSON.stringify(request),
  });

  if (!response.ok && !response.headers.get('content-type')?.includes('json')) {
    throw new Error(`GraphQL request failed with ${response.status}.`);
  }

  return response.json();
}
