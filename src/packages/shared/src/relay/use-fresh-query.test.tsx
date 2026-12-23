import { act, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { graphql, RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it, vi } from 'vitest';

import type { useFreshQueryTestQuery } from './__generated__/useFreshQueryTestQuery.graphql';
import { createRelayEnvironment, type FetchGraphQL } from './create-relay-environment';
import { useFreshQuery } from './use-fresh-query';

function Name({ id, fetchKey }: { id: string; fetchKey?: string }) {
  const { character } = useFreshQuery<useFreshQueryTestQuery>(
    graphql`
      query useFreshQueryTestQuery($id: ID!) {
        character(id: $id) {
          name
        }
      }
    `,
    { id },
    { fetchKey },
  );
  return <p>{character?.name}</p>;
}

function setUp(reactStrictMode: boolean) {
  let version = 0;
  const fetchGraphQL = vi.fn<FetchGraphQL>(async ({ variables }) => {
    version += 1;
    const id = variables.id as string;
    return { data: { character: { __typename: 'Character', id, name: `${id} v${version}` } } };
  });
  const environment = createRelayEnvironment(fetchGraphQL);
  const view = (id: string | null, fetchKey?: string) => (
    <RelayEnvironmentProvider environment={environment}>
      <Suspense fallback="Loading">{id && <Name id={id} fetchKey={fetchKey} />}</Suspense>
    </RelayEnvironmentProvider>
  );
  const { rerender } = render(view('one'), { reactStrictMode });

  return { fetchGraphQL, show: (id: string | null, fetchKey?: string) => rerender(view(id, fetchKey)) };
}

describe.each([
  ['in strict mode', true],
  ['outside strict mode', false],
])('useFreshQuery %s', (_mode, isStrict) => {
  it('loads once and keeps the content', async () => {
    const { fetchGraphQL } = setUp(isStrict);

    expect(await screen.findByText('one v1')).toBeVisible();
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));

    expect(screen.getByText('one v1')).toBeVisible();
    expect(fetchGraphQL).toHaveBeenCalledOnce();
  });

  it('never shows stored data when it is opened again or asks for something else', async () => {
    const { fetchGraphQL, show } = setUp(isStrict);
    await screen.findByText('one v1');

    show(null);
    show('one');
    expect(await screen.findByText('one v2')).toBeVisible();
    show('two');
    expect(await screen.findByText('two v3')).toBeVisible();
    show('one');
    expect(await screen.findByText('one v4')).toBeVisible();
    show('one', 'again');
    expect(await screen.findByText('one v5')).toBeVisible();

    expect(fetchGraphQL).toHaveBeenCalledTimes(5);
  });
});
