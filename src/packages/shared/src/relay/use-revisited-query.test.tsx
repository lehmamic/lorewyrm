import { act, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { graphql, RelayEnvironmentProvider } from 'react-relay';
import { createOperationDescriptor, type Environment, getRequest, type GraphQLResponse } from 'relay-runtime';
import { describe, expect, it, vi } from 'vitest';

import type { useRevisitedQueryTestQuery } from './__generated__/useRevisitedQueryTestQuery.graphql';
import { createRelayEnvironment, type FetchGraphQL } from './create-relay-environment';
import { useRevisitedQuery } from './use-revisited-query';

function Name({ fetchKey }: { fetchKey?: string }) {
  const { ruleSystems } = useRevisitedQuery<useRevisitedQueryTestQuery>(
    graphql`
      query useRevisitedQueryTestQuery {
        ruleSystems {
          id
          name
        }
      }
    `,
    {},
    { fetchKey },
  );
  return <p>{ruleSystems.map(({ name }) => name).join()}</p>;
}

// Why: the store keeps the data of the last ten closed queries.
async function openOtherPages(environment: Environment) {
  const query = getRequest(graphql`
    query useRevisitedQueryTestOtherQuery($id: ID!) {
      character(id: $id) {
        name
      }
    }
  `);
  for (let id = 0; id < 20; id += 1) {
    environment.retain(createOperationDescriptor(query, { id: `${id}` })).dispose();
  }
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
}

function setUp(reactStrictMode: boolean) {
  const answers: Array<() => void> = [];
  const fetchGraphQL = vi.fn<FetchGraphQL>(
    () =>
      new Promise<GraphQLResponse>((resolve) => {
        const name = `v${answers.length + 1}`;
        answers.push(() => resolve({ data: { ruleSystems: [{ id: 'one', name }] } }));
      }),
  );
  const environment = createRelayEnvironment(fetchGraphQL);
  const view = (isOpen: boolean, fetchKey?: string) => (
    <RelayEnvironmentProvider environment={environment}>
      <Suspense fallback="Loading">{isOpen && <Name fetchKey={fetchKey} />}</Suspense>
    </RelayEnvironmentProvider>
  );
  const { rerender } = render(view(true), { reactStrictMode });

  return {
    environment,
    fetchGraphQL,
    answer: () => act(async () => answers.forEach((resolve) => resolve())),
    show: (isOpen: boolean, fetchKey?: string) => act(async () => rerender(view(isOpen, fetchKey))),
  };
}

describe.each([
  ['in strict mode', true],
  ['outside strict mode', false],
])('useRevisitedQuery %s', (_mode, isStrict) => {
  async function leaveBeforeTheAnswer() {
    const page = setUp(isStrict);
    await page.answer();
    await page.show(false);
    await page.show(true);
    await page.show(false);
    await page.answer();
    return page;
  }

  it('shows the stored data at once and then the new answer', async () => {
    const { show, answer } = setUp(isStrict);
    await answer();
    await show(false);
    await show(true);

    expect(screen.getByText('v1')).toBeVisible();
    await answer();
    expect(screen.getByText('v2')).toBeVisible();
  });

  it('asks again after it was left before the answer', async () => {
    const { fetchGraphQL, show, answer } = await leaveBeforeTheAnswer();
    const before = fetchGraphQL.mock.calls.length;

    await show(true);
    await answer();

    expect(fetchGraphQL).toHaveBeenCalledTimes(before + 1);
    expect(screen.getByText(`v${before + 1}`)).toBeVisible();
  });

  it('loads again when the store has dropped its data', async () => {
    const { environment, show, answer } = await leaveBeforeTheAnswer();
    await openOtherPages(environment);

    await show(true);
    await answer();

    expect(screen.getByText(/^v\d$/)).toBeVisible();
  });

  it('asks again for another fetch key, also when it changes back before the answer', async () => {
    const { fetchGraphQL, show, answer } = setUp(isStrict);
    await answer();
    // Why: strict mode mounts twice, and the second mount asks again.
    await answer();

    for (const fetchKey of ['a', 'b', 'a', 'b']) {
      const before = fetchGraphQL.mock.calls.length;
      await show(true, fetchKey);
      expect(screen.getByText(`v${before}`)).toBeVisible();
      expect(fetchGraphQL).toHaveBeenCalledTimes(before + 1);
      await answer();
      expect(screen.getByText(`v${before + 1}`)).toBeVisible();
    }

    await show(true, 'c');
    await show(true, 'd');
    await answer();
    const before = fetchGraphQL.mock.calls.length;
    await show(true, 'c');
    expect(fetchGraphQL).toHaveBeenCalledTimes(before + 1);
  });
});
