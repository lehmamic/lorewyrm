import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi, storyEntryFixture, storySessionFixture } from '../../test/api-fixtures';
import { deferred } from '../../test/deferred';
import { renderApp } from '../../test/render-app';

const print = '/campaigns/campaign-1/story/print';
const sessions = [
  storySessionFixture({
    title: 'Log night',
    entries: [storyEntryFixture({ text: 'The lamps went out at [the mill](https://example.com).' })],
  }),
];
const many = Array.from({ length: 60 }, (_, index) =>
  storySessionFixture({ sessionId: `session-${index}`, title: `Night ${index}` }),
);

function open({
  search = '',
  isGameMaster = true,
  story = sessions,
  onQuery = () => {},
}: {
  search?: string;
  isGameMaster?: boolean;
  story?: typeof sessions;
  onQuery?: (name: string) => void;
} = {}) {
  const fetchGraphQL = createFixtureApi({
    campaigns: [campaignFixture({ viewerCanEdit: isGameMaster, story })],
    onQuery: (name, variables) => {
      onQuery(name);
      // The fixture does not know about secrets, so that a test can see what was asked for.
      return name === 'useStorySessionsQuery' && !variables.asPlayers
        ? {
            campaign: {
              __typename: 'Campaign',
              id: 'campaign-1',
              story: {
                __typename: 'StoryConnection',
                edges: [
                  {
                    __typename: 'StoryEdge',
                    cursor: '0',
                    node: storySessionFixture({
                      title: 'Log night',
                      entries: [storyEntryFixture({ secret: 'The keeper did it.', isSecretReleased: false })],
                    }),
                  },
                ],
                pageInfo: { __typename: 'PageInfo', endCursor: '0', hasNextPage: false },
              },
            },
          }
        : {};
    },
  });
  const app = renderApp({ path: `${print}${search}`, fetchGraphQL });
  return { ...app, user: userEvent.setup() };
}

const printButton = () => screen.getByRole('button', { name: 'Print' });
const findSession = (name: string) => screen.findByRole('article', { name });

describe('Printing the story', () => {
  it('prints what the players read, without links', async () => {
    const { container } = open({ search: '?order=oldest&as=players' });

    const session = await findSession('Log night');

    expect(session).toHaveTextContent('The lamps went out at the mill.');
    expect(screen.queryByText('The keeper did it.')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'the mill' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/story?order=oldest&as=players',
    );
    await waitFor(() => expect(printButton()).toBeEnabled());
    await expectNoAxeViolations(container);
  });

  it('prints the secret parts after the switch and marks them', async () => {
    const { user, router } = open();
    await findSession('Log night');

    await user.click(screen.getByRole('switch', { name: 'Print the secret parts' }));

    expect(await screen.findByText('The keeper did it.')).toBeInTheDocument();
    expect(screen.getByText('Only game masters')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?secrets=1');
  });

  it('prints nothing for a diary that its readers cannot see', async () => {
    open({ search: '?show=diary-hidden' });

    expect(await screen.findByText('No entry matches this filter')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(printButton()).toBeDisabled();
  });

  it('has no switch for a player, who prints the own view', async () => {
    open({ isGameMaster: false, search: '?secrets=1' });

    await findSession('Log night');

    expect(screen.queryByRole('switch', { name: 'Print the secret parts' })).not.toBeInTheDocument();
  });

  it('waits for all pages before it can be printed', async () => {
    const page = deferred<void>();
    const fetchGraphQL = createFixtureApi({ campaigns: [campaignFixture({ story: many })] });
    renderApp({
      path: print,
      fetchGraphQL: async (request, ...rest) => {
        if (request.query.includes('query useStorySessionsPaginationQuery')) {
          await page.promise;
        }
        return fetchGraphQL(request, ...rest);
      },
    });

    await screen.findByRole('switch', { name: 'Print the secret parts' });
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(printButton()).toBeDisabled();

    page.resolve();

    expect(await findSession('Night 59')).toBeInTheDocument();
    await waitFor(() => expect(printButton()).toBeEnabled());
  });

  it('never prints a part of the story', async () => {
    let isFailing = true;
    const { user } = open({
      story: many,
      onQuery: (name) => {
        if (isFailing && name === 'useStorySessionsPaginationQuery') {
          throw new Error('No connection');
        }
      },
    });

    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(printButton()).toBeDisabled();

    isFailing = false;
    await user.click(retry);

    expect(await findSession('Night 59')).toBeInTheDocument();
    await waitFor(() => expect(printButton()).toBeEnabled());
  });
});
