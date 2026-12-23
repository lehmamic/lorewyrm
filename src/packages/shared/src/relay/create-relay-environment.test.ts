import { commitMutation, createOperationDescriptor, fetchQuery, getRequest, graphql } from 'relay-runtime';
import { describe, expect, it, vi } from 'vitest';

import type { createRelayEnvironmentTestCharacterQuery } from './__generated__/createRelayEnvironmentTestCharacterQuery.graphql';
import type { createRelayEnvironmentTestDeleteMutation } from './__generated__/createRelayEnvironmentTestDeleteMutation.graphql';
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

const characterQuery = graphql`
  query createRelayEnvironmentTestCharacterQuery {
    character(id: "character-1") {
      id
      name
    }
  }
`;

const deleteMutation = graphql`
  mutation createRelayEnvironmentTestDeleteMutation($input: DeleteCharacterInput!) {
    deleteCharacter(input: $input) {
      id
    }
  }
`;

describe('createRelayEnvironment', () => {
  it('keeps the record of an entity whose id comes back from its deletion', async () => {
    const environment = createRelayEnvironment(async ({ query }) => ({
      data: query.startsWith('mutation')
        ? { deleteCharacter: { __typename: 'DeleteCharacterPayload', id: 'character-1' } }
        : { character: { __typename: 'Character', id: 'character-1', name: 'Aria' } },
    }));
    await fetchQuery<createRelayEnvironmentTestCharacterQuery>(environment, characterQuery, {}).toPromise();

    const response = await new Promise((resolve, reject) => {
      commitMutation<createRelayEnvironmentTestDeleteMutation>(environment, {
        mutation: deleteMutation,
        variables: { input: { id: 'character-1' } },
        onCompleted: resolve,
        onError: reject,
      });
    });

    expect(response).toEqual({ deleteCharacter: { id: 'character-1' } });
    expect(environment.getStore().getSource().get('character-1')).toMatchObject({
      __typename: 'Character',
      name: 'Aria',
    });
  });

  it('loads a query again that a mutation has overtaken', async () => {
    const answers: ((name: string) => void)[] = [];
    let finishMutation = () => {};
    const environment = createRelayEnvironment(({ query }) =>
      query.startsWith('mutation')
        ? new Promise((resolve) => {
            finishMutation = () =>
              resolve({ data: { deleteCharacter: { __typename: 'DeleteCharacterPayload', id: 'character-1' } } });
          })
        : new Promise((resolve) => {
            answers.push((name) =>
              resolve({ data: { character: { __typename: 'Character', id: 'character-1', name } } }),
            );
          }),
    );
    const loaded = fetchQuery<createRelayEnvironmentTestCharacterQuery>(environment, characterQuery, {}).toPromise();
    commitMutation<createRelayEnvironmentTestDeleteMutation>(environment, {
      mutation: deleteMutation,
      variables: { input: { id: 'character-1' } },
    });

    answers[0]!('Before');
    await new Promise((resolve) => setTimeout(resolve));
    expect(answers).toHaveLength(1);
    finishMutation();
    await vi.waitFor(() => expect(answers).toHaveLength(2));
    answers[1]!('After');

    expect((await loaded)?.character?.name).toBe('After');
  });

  it('shows the third answer even when mutations keep overtaking the query', async () => {
    let queries = 0;
    const environment = createRelayEnvironment(async ({ query }) => {
      if (query.startsWith('mutation')) {
        return { data: { deleteCharacter: { __typename: 'DeleteCharacterPayload', id: 'character-1' } } };
      }
      queries += 1;
      commitMutation<createRelayEnvironmentTestDeleteMutation>(environment, {
        mutation: deleteMutation,
        variables: { input: { id: 'character-1' } },
      });
      return { data: { character: { __typename: 'Character', id: 'character-1', name: `Answer ${queries}` } } };
    });

    const data = await fetchQuery<createRelayEnvironmentTestCharacterQuery>(
      environment,
      characterQuery,
      {},
    ).toPromise();

    expect(data?.character?.name).toBe('Answer 3');
  });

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

    environment.commitUpdate(invalidateStore);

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
