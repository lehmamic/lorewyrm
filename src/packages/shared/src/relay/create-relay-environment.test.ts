import { createOperationDescriptor, fetchQuery, getRequest, graphql } from 'relay-runtime';
import { describe, expect, it, vi } from 'vitest';

import type { createRelayEnvironmentTestEntryQuery } from './__generated__/createRelayEnvironmentTestEntryQuery.graphql';
import type { createRelayEnvironmentTestQuery } from './__generated__/createRelayEnvironmentTestQuery.graphql';
import { createRelayEnvironment, type FetchGraphQL } from './create-relay-environment';
import { invalidateStore } from './invalidate-store';

const entryQuery = graphql`
  query createRelayEnvironmentTestEntryQuery($campaignId: ID) {
    compendiumEntriesByIds(ids: ["dnd-2024:spell:frost-veil"], campaignId: $campaignId) {
      id
      restricted
      description
    }
  }
`;

const entryApi = vi.fn<FetchGraphQL>(async ({ variables }) => {
  const isOpen = variables.campaignId === 'open';

  return {
    data: {
      compendiumEntriesByIds: [
        {
          __typename: 'CompendiumEntry',
          id: 'dnd-2024:spell:frost-veil',
          restricted: !isOpen,
          description: isOpen ? 'Book text' : null,
        },
      ],
    },
  };
});

describe('createRelayEnvironment', () => {
  it('keeps the same entry of two campaigns apart', async () => {
    const environment = createRelayEnvironment(entryApi);
    const read = (campaignId: string) => {
      const operation = createOperationDescriptor(getRequest(entryQuery), { campaignId });
      return environment.lookup(operation.fragment).data as createRelayEnvironmentTestEntryQuery['response'];
    };
    const load = (campaignId: string) =>
      fetchQuery<createRelayEnvironmentTestEntryQuery>(environment, entryQuery, { campaignId }).toPromise();

    await load('open');
    await load('locked');

    expect(read('open').compendiumEntriesByIds[0]).toMatchObject({ restricted: false, description: 'Book text' });
    expect(read('locked').compendiumEntriesByIds[0]).toMatchObject({ restricted: true, description: null });
  });

  it('makes loaded data stale when the store is invalidated', async () => {
    const environment = createRelayEnvironment(entryApi);
    const operation = createOperationDescriptor(getRequest(entryQuery), { campaignId: 'open' });
    await fetchQuery<createRelayEnvironmentTestEntryQuery>(environment, entryQuery, {
      campaignId: 'open',
    }).toPromise();
    const retained = environment.retain(operation);
    expect(environment.check(operation).status).toBe('available');

    environment.commitUpdate((store) => invalidateStore(store as Parameters<typeof invalidateStore>[0]));

    expect(environment.check(operation).status).toBe('stale');
    retained.dispose();
  });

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
