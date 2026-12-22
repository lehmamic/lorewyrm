import { act, render, screen, waitFor } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { graphql, RelayEnvironmentProvider, useLazyLoadQuery } from 'react-relay';
import { commitMutation, createOperationDescriptor, fetchQuery, getRequest } from 'relay-runtime';
import { describe, expect, it, vi } from 'vitest';

import { deferred } from '../test/deferred';
import type { appRelayEnvironmentTestCharacterQuery } from './__generated__/appRelayEnvironmentTestCharacterQuery.graphql';
import type { appRelayEnvironmentTestEntriesQuery } from './__generated__/appRelayEnvironmentTestEntriesQuery.graphql';
import type { appRelayEnvironmentTestMutation } from './__generated__/appRelayEnvironmentTestMutation.graphql';
import { createRelayEnvironment, type FetchGraphQL } from './create-relay-environment';
import { QueryBoundary } from './query-boundary';
import { RefreshResult } from './refresh-result';

const characterQuery = graphql`
  query appRelayEnvironmentTestCharacterQuery($id: ID!) {
    character(id: $id) {
      id
      name
    }
  }
`;

const entriesQuery = graphql`
  query appRelayEnvironmentTestEntriesQuery($ids: [String!]!) {
    compendiumEntriesByIds(ids: $ids) {
      id
      name
    }
  }
`;

void graphql`
  fragment appRelayEnvironmentTest_entries on Query @argumentDefinitions(ids: { type: "[String!]!" }) {
    compendiumEntriesByIds(ids: $ids) {
      id
      name
    }
  }
`;

const fragmentQuery = graphql`
  query appRelayEnvironmentTestFragmentQuery($ids: [String!]!) {
    ...appRelayEnvironmentTest_entries @arguments(ids: $ids)
  }
`;

const mutation = graphql`
  mutation appRelayEnvironmentTestMutation($input: DeleteCharacterInput!) {
    deleteCharacter(input: $input) {
      id
    }
  }
`;

const character = (id: unknown, name: string) => ({
  data: { character: { __typename: 'Character', id: id as string, name } },
});

const operationOf = (id: string) => createOperationDescriptor(getRequest(characterQuery), { id });

async function setUp(fetchGraphQL: FetchGraphQL) {
  const environment = createRelayEnvironment(fetchGraphQL);
  const load = (id: string) =>
    fetchQuery<appRelayEnvironmentTestCharacterQuery>(environment, characterQuery, { id }).toPromise();
  const nameOf = (id: string) =>
    (environment.lookup(operationOf(id).fragment).data as appRelayEnvironmentTestCharacterQuery['response']).character
      ?.name;
  await load('one');
  const retained = environment.retain(operationOf('one'));

  return { environment, load, nameOf, retained };
}

describe('AppRelayEnvironment', () => {
  it('loads only the queries in use again and makes everything else stale', async () => {
    let version = 1;
    const fetchGraphQL = vi.fn<FetchGraphQL>(async ({ variables }) => character(variables.id, `v${version}`));
    const { environment, load, nameOf } = await setUp(fetchGraphQL);
    await load('two');
    environment.retain(operationOf('two')).dispose();
    version = 2;
    fetchGraphQL.mockClear();

    expect(await environment.refresh()).toBe(RefreshResult.Refreshed);

    expect(fetchGraphQL.mock.calls.map(([{ variables }]) => variables.id)).toEqual(['one']);
    expect(nameOf('one')).toBe('v2');
    expect(environment.check(operationOf('one')).status).toBe('available');
    expect(environment.check(operationOf('two')).status).toBe('stale');
  });

  it('keeps a query that two components use until both have released it, each once', async () => {
    const fetchGraphQL = vi.fn<FetchGraphQL>(async ({ variables }) => character(variables.id, 'Aria'));
    const { environment, retained } = await setUp(fetchGraphQL);
    const second = environment.retain(operationOf('one'));
    fetchGraphQL.mockClear();

    retained.dispose();
    retained.dispose();
    await environment.refresh();
    expect(fetchGraphQL).toHaveBeenCalledOnce();

    second.dispose();
    await environment.refresh();
    expect(fetchGraphQL).toHaveBeenCalledOnce();
  });

  it.each([
    ['the server cannot be reached', () => Promise.reject(new Error('offline'))],
    [
      'the answer has errors',
      () => Promise.resolve({ data: { character: null }, errors: [{ message: 'Busy' }] } as never),
    ],
  ])('keeps the data and does not make it stale when %s', async (_case, answer) => {
    const fetchGraphQL = vi.fn<FetchGraphQL>(async ({ variables }) => character(variables.id, 'Aria'));
    const { environment, nameOf } = await setUp(fetchGraphQL);
    fetchGraphQL.mockImplementation(answer);

    expect(await environment.refresh()).toBe(RefreshResult.Failed);

    expect(nameOf('one')).toBe('Aria');
    expect(environment.check(operationOf('one')).status).toBe('available');
  });

  it('takes over what could be loaded when one query fails', async () => {
    let version = 1;
    const { environment, load, nameOf } = await setUp(async ({ variables }) => {
      if (version === 2 && variables.id === 'two') {
        throw new Error('broken');
      }
      return character(variables.id, `v${version}`);
    });
    await load('two');
    environment.retain(operationOf('two'));
    version = 2;

    expect(await environment.refresh()).toBe(RefreshResult.Failed);

    expect([nameOf('one'), nameOf('two')]).toEqual(['v2', 'v1']);
  });

  it('drops an answer that is older than a mutation and loads again', async () => {
    const old = deferred<ReturnType<typeof character>>();
    const answers = [Promise.resolve(character('one', 'first')), old.promise];
    const { environment, nameOf } = await setUp(({ query }) =>
      query.startsWith('mutation')
        ? Promise.resolve({ data: { deleteCharacter: { __typename: 'DeleteCharacterPayload', id: 'x' } } })
        : (answers.shift() ?? Promise.resolve(character('one', 'after the mutation'))),
    );
    const seen: unknown[] = [];
    environment.subscribe(environment.lookup(operationOf('one').fragment), ({ data }) => seen.push(data));

    const refreshed = environment.refresh();
    await vi.waitFor(() => expect(answers).toHaveLength(0));
    commitMutation<appRelayEnvironmentTestMutation>(environment, { mutation, variables: { input: { id: 'x' } } });
    old.resolve(character('one', 'before the mutation'));

    expect(await refreshed).toBe(RefreshResult.Refreshed);
    expect(nameOf('one')).toBe('after the mutation');
    expect(JSON.stringify(seen)).not.toContain('before the mutation');
  });

  it('also loads a query that came into use during the refresh', async () => {
    let version = 1;
    const slow = deferred<void>();
    const { environment, load, nameOf } = await setUp(async ({ variables }) => {
      const answer = character(variables.id, `v${version}`);
      if (version === 2 && variables.id === 'one') {
        await slow.promise;
      }
      return answer;
    });
    await load('two');
    version = 2;

    const refreshed = environment.refresh();
    environment.retain(operationOf('two'));
    slow.resolve();

    expect(await refreshed).toBe(RefreshResult.Refreshed);
    expect(nameOf('two')).toBe('v2');
  });

  it.each([
    ['fields', operationOf('two')],
    ['only a fragment', createOperationDescriptor(getRequest(fragmentQuery), { ids: ['two'] })],
  ])('does not count a query with %s that failed before and was left', async (_case, failing) => {
    const { environment, nameOf } = await setUp(async ({ variables }) => {
      if (variables.id !== 'one') {
        throw new Error('broken');
      }
      return character('one', 'Aria');
    });
    environment.retain(failing);

    expect(await environment.refresh()).toBe(RefreshResult.Refreshed);
    expect(nameOf('one')).toBe('Aria');
  });

  it('counts a query with only a fragment that fails after it had data', async () => {
    let isReachable = true;
    const { environment } = await setUp(async ({ variables }) => {
      if (variables.id) {
        return character(variables.id, 'Aria');
      }
      if (!isReachable) {
        throw new Error('broken');
      }
      return { data: { compendiumEntriesByIds: [{ __typename: 'CompendiumEntry', id: 'two', name: 'Entry' }] } };
    });
    await fetchQuery(environment, fragmentQuery, { ids: ['two'] }).toPromise();
    environment.retain(createOperationDescriptor(getRequest(fragmentQuery), { ids: ['two'] }));
    isReachable = false;

    expect(await environment.refresh()).toBe(RefreshResult.Failed);
  });

  it('says that it was superseded when a mutation makes the answer of a late query outdated', async () => {
    const first = deferred<void>();
    const late = deferred<void>();
    let version = 1;
    const fetchGraphQL = vi.fn<FetchGraphQL>(async ({ query, variables }) => {
      if (query.startsWith('mutation')) {
        return { data: { deleteCharacter: { __typename: 'DeleteCharacterPayload', id: 'x' } } };
      }
      const answer = character(variables.id, `v${version}`);
      if (version === 2) {
        await (variables.id === 'one' ? first : late).promise;
      }
      return answer;
    });
    const { environment, load, nameOf } = await setUp(fetchGraphQL);
    await load('two');
    version = 2;
    fetchGraphQL.mockClear();

    const refreshed = environment.refresh();
    await vi.waitFor(() => expect(fetchGraphQL).toHaveBeenCalledOnce());
    environment.retain(operationOf('two'));
    first.resolve();
    await vi.waitFor(() => expect(fetchGraphQL).toHaveBeenCalledTimes(2));
    commitMutation<appRelayEnvironmentTestMutation>(environment, { mutation, variables: { input: { id: 'x' } } });
    late.resolve();

    expect(await refreshed).toBe(RefreshResult.Superseded);
    expect([nameOf('one'), nameOf('two')]).toEqual(['v2', 'v1']);
  });

  function Entries({ id }: { id: string }) {
    const { compendiumEntriesByIds } = useLazyLoadQuery<appRelayEnvironmentTestEntriesQuery>(entriesQuery, {
      ids: [id],
    });
    return <p>{compendiumEntriesByIds.map(({ name }) => name).join()}</p>;
  }

  function Character() {
    const data = useLazyLoadQuery<appRelayEnvironmentTestCharacterQuery>(characterQuery, { id: 'one' });
    return <Entries id={data.character?.name ?? ''} />;
  }

  it('keeps the old view while new data makes a component load something else', async () => {
    let name = 'old';
    const slow = deferred<void>();
    const environment = createRelayEnvironment(async ({ variables }) => {
      if (variables.id) {
        return character(variables.id, name);
      }
      const [id] = variables.ids as string[];
      if (id === 'new') {
        await slow.promise;
      }
      return { data: { compendiumEntriesByIds: [{ __typename: 'CompendiumEntry', id, name: `Entry ${id}` }] } };
    });
    const onFallback = vi.fn();
    const Fallback = () => {
      useLayoutEffect(() => onFallback(), []);
      return null;
    };
    render(
      <RelayEnvironmentProvider environment={environment}>
        <QueryBoundary fallback={<Fallback />} errorFallback="Failed">
          <Character />
        </QueryBoundary>
      </RelayEnvironmentProvider>,
    );
    expect(await screen.findByText('Entry old')).toBeVisible();
    onFallback.mockClear();
    name = 'new';

    await act(() => environment.refresh());
    expect(screen.getByText('Entry old')).toBeVisible();
    await act(async () => slow.resolve());

    expect(await screen.findByText('Entry new')).toBeVisible();
    expect(onFallback).not.toHaveBeenCalled();
  });

  it('shows a view that failed to load after a refresh', async () => {
    let isReachable = false;
    const environment = createRelayEnvironment(async ({ variables }) => {
      if (!isReachable) {
        throw new Error('offline');
      }
      return variables.id
        ? character(variables.id, 'back')
        : { data: { compendiumEntriesByIds: [{ __typename: 'CompendiumEntry', id: 'back', name: 'Entry back' }] } };
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <RelayEnvironmentProvider environment={environment}>
        <QueryBoundary fallback="Loading" errorFallback="Failed">
          <Character />
        </QueryBoundary>
      </RelayEnvironmentProvider>,
    );
    expect(await screen.findByText('Failed')).toBeVisible();
    isReachable = true;

    await act(() => environment.refresh());

    await waitFor(() => expect(screen.getByText('Entry back')).toBeVisible());
    vi.restoreAllMocks();
  });
});
