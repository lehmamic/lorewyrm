import { fetchQuery, graphql } from 'relay-runtime';
import { describe, expect, it, vi } from 'vitest';

import type { createRelayEnvironmentTestQuery } from './__generated__/createRelayEnvironmentTestQuery.graphql';
import { createRelayEnvironment, type FetchGraphQL } from './create-relay-environment';

describe('createRelayEnvironment', () => {
  it('sends query text and variables to the fetch function', async () => {
    const fetchGraphQL = vi.fn<FetchGraphQL>(async () => ({ data: { apiVersion: '2.0.0' } }));
    const environment = createRelayEnvironment(fetchGraphQL);

    const data = await fetchQuery<createRelayEnvironmentTestQuery>(
      environment,
      graphql`
        query createRelayEnvironmentTestQuery {
          apiVersion
        }
      `,
      {},
    ).toPromise();

    expect(data?.apiVersion).toBe('2.0.0');
    expect(fetchGraphQL).toHaveBeenCalledWith({
      query: expect.stringContaining('query createRelayEnvironmentTestQuery'),
      variables: {},
    });
  });
});
