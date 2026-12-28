import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  campaignFixture,
  createFixtureApi,
  sessionFixture,
  storyEntryFixture,
  storySessionFixture,
} from '../../test/api-fixtures';
import { deferred } from '../../test/deferred';
import { stubIntersections } from '../../test/intersection';
import { renderApp } from '../../test/render-app';

const story = '/campaigns/campaign-1/story';
const paul = { __typename: 'SessionLogCharacter', characterId: 'character-1', name: 'Paul' };
const own = { __typename: 'SessionLogAuthor', displayName: 'Mira Stone', isViewer: true };
const gmLog = storyEntryFixture({ secret: 'The keeper did it.', isSecretReleased: false });
const diary = storyEntryFixture({
  logId: 'log-2',
  kind: 'DIARY',
  text: 'My torch is wet.',
  author: own,
  character: paul,
});
const sessions = [
  storySessionFixture({ sessionId: 'session-2', title: 'Into the vault', entries: [] }),
  storySessionFixture({ title: 'Log night', entries: [gmLog, diary] }),
];

type Options = {
  search?: string;
  isGameMaster?: boolean;
  campaign?: Parameters<typeof campaignFixture>[0];
  onQuery?: (name: string, variables: Record<string, unknown>) => void;
};

function open({ search = '', isGameMaster = true, campaign: overrides = {}, onQuery }: Options = {}) {
  const campaign = campaignFixture({
    viewerCanEdit: isGameMaster,
    story: sessions,
    storyCharacters: [paul],
    ...overrides,
  });
  const fetchGraphQL = createFixtureApi({
    campaigns: [campaign],
    onQuery: (name, variables) => {
      onQuery?.(name, variables);
      return {};
    },
  });
  const app = renderApp({ path: `${story}${search}`, fetchGraphQL });
  const variablesOf = (name: string) =>
    fetchGraphQL.mock.calls
      .map(([request]) => request)
      .filter(({ query }) => query.includes(`query ${name}`))
      .map(({ variables }) => variables);

  return { ...app, variablesOf, user: userEvent.setup() };
}

const findSession = (name: string) => screen.findByRole('article', { name });
const titles = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

describe('CampaignStoryPage', () => {
  it('shows the newest session first and keeps the chosen order in the URL', async () => {
    const { user, router, variablesOf, container } = open();

    await findSession('Log night');
    expect(titles()).toEqual(['Into the vault', 'Log night']);
    expect(router.state.location.search).toBe('');
    expect(variablesOf('useStorySessionsQuery').at(-1)).toMatchObject({
      oldestFirst: false,
      asPlayers: false,
      kind: null,
      characterId: null,
      count: 10,
    });
    expect(screen.getByRole('link', { name: 'Log night' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/sessions/session-1',
    );
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('radio', { name: 'Oldest first' }));

    await waitFor(() => expect(titles()).toEqual(['Log night', 'Into the vault']));
    expect(router.state.location.search).toBe('?order=oldest');
    expect(screen.getByRole('link', { name: 'Print the story' })).toHaveAttribute(
      'href',
      `${story}/print?order=oldest`,
    );
  });

  it('filters by the diary of a character', async () => {
    const { user, router, variablesOf } = open();
    await findSession('Log night');

    await user.click(screen.getByRole('combobox', { name: 'Show' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Everything',
      'Game master log',
      'Summaries',
      'Diary of Paul',
    ]);
    await user.click(screen.getByRole('option', { name: 'Diary of Paul' }));

    await waitFor(() => expect(titles()).toEqual(['Log night']));
    expect(router.state.location.search).toBe('?show=diary-character-1');
    expect(variablesOf('useStorySessionsQuery').at(-1)).toMatchObject({ kind: 'DIARY', characterId: 'character-1' });
  });

  it('shows everything for a diary of an unknown character', async () => {
    const { variablesOf } = open({ search: '?show=diary-nobody' });

    await findSession('Log night');

    expect(screen.getByRole('combobox', { name: 'Show' })).toHaveTextContent('Everything');
    expect(variablesOf('useStorySessionsQuery')).toEqual([expect.objectContaining({ characterId: null, kind: null })]);
  });

  it('offers to show everything when the filter matches nothing', async () => {
    const { user, router } = open({ search: '?show=summaries' });

    expect(await screen.findByText('No entry matches this filter')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show everything' }));

    await findSession('Log night');
    expect(router.state.location.search).toBe('');
  });

  it('says so when no session was played', async () => {
    open({ campaign: { story: [], storyCharacters: [] } });

    expect(await screen.findByText('No session played yet')).toBeInTheDocument();
  });

  it('marks the secret part and the own private entry', async () => {
    open();

    const session = await findSession('Log night');
    const secret = within(session).getByRole('region', { name: 'Secret part' });

    expect(secret).toHaveTextContent('The keeper did it.');
    expect(within(secret).getByText('Only game masters')).toBeInTheDocument();
    expect(within(session).getByRole('button', { name: /Diary of Paul.*Only you/ })).toBeInTheDocument();
  });

  it('collapses an entry of a player', async () => {
    const { user } = open();
    const trigger = await screen.findByRole('button', { name: /Diary of Paul/ });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('My torch is wet.')).not.toBeInTheDocument();
  });

  it('offers to write an entry for a session without one', async () => {
    open();

    const session = await findSession('Into the vault');

    expect(within(session).getByText('No entry yet.')).toBeInTheDocument();
    expect(within(session).getByRole('link', { name: 'Write entry' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/sessions/session-2?writeLog=1',
    );
  });

  it('shows the story and the links as the players see them', async () => {
    const { user, router, variablesOf } = open();
    await findSession('Log night');

    await user.click(screen.getByRole('switch', { name: 'As the players see it' }));

    await waitFor(() => expect(variablesOf('useStorySessionsQuery').at(-1)).toMatchObject({ asPlayers: true }));
    expect(variablesOf('useStoryCharactersQuery').at(-1)).toMatchObject({ asPlayers: true });
    await waitFor(() =>
      expect(variablesOf('linkIndexProviderCampaignQuery').at(-1)).toMatchObject({ asPlayers: true }),
    );
    expect(router.state.location.search).toBe('?as=players');
  });

  it('leads to the print with the filter and the preview', async () => {
    open({ search: '?show=log&order=oldest&as=players' });

    expect(await screen.findByRole('link', { name: 'Print the story' })).toHaveAttribute(
      'href',
      `${story}/print?show=log&order=oldest&as=players`,
    );
  });

  it('has no preview for players, also with the parameter', async () => {
    const { variablesOf } = open({ isGameMaster: false, search: '?as=players' });

    await findSession('Log night');

    expect(screen.queryByRole('switch', { name: 'As the players see it' })).not.toBeInTheDocument();
    expect(variablesOf('useStorySessionsQuery').at(-1)).toMatchObject({ asPlayers: false });
    expect(variablesOf('linkIndexProviderCampaignQuery').at(-1)).toMatchObject({ asPlayers: false });
  });

  describe('with more than one page', () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      storySessionFixture({ sessionId: `session-${index}`, title: `Night ${index}`, entries: [] }),
    );

    it('loads the next page when the last session comes into view', async () => {
      const view = stubIntersections();
      const { router } = open({ campaign: { story: many } });
      const last = await findSession('Night 9');
      expect(screen.queryByRole('article', { name: 'Night 10' })).not.toBeInTheDocument();

      await view.scrollIntoViewport(last);

      expect(await findSession('Night 11')).toBeInTheDocument();
      expect(router.state.location.search).toBe('?page=2');
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('tries a failed page only once by itself and keeps the button', async () => {
      const view = stubIntersections();
      let isFailing = true;
      const { user, variablesOf } = open({
        campaign: { story: many },
        onQuery: (name) => {
          if (isFailing && name === 'useStorySessionsPaginationQuery') {
            throw new Error('No connection');
          }
        },
      });
      const last = await findSession('Night 9');

      await view.scrollIntoViewport(last);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled());
      await view.scrollIntoViewport(last);
      expect(variablesOf('useStorySessionsPaginationQuery')).toHaveLength(1);

      isFailing = false;
      await user.click(screen.getByRole('button', { name: 'Load more' }));

      expect(await findSession('Night 11')).toBeInTheDocument();
    });

    it('does not count a page of the former list for a new filter', async () => {
      const view = stubIntersections();
      const answer = deferred<void>();
      const fixtureApi = createFixtureApi({ campaigns: [campaignFixture({ viewerCanEdit: true, story: many })] });
      const { router } = renderApp({
        path: story,
        fetchGraphQL: async (request, ...rest) => {
          if (request.query.includes('query useStorySessionsQuery') && request.variables.oldestFirst) {
            await answer.promise;
          }
          return fixtureApi(request, ...rest);
        },
      });
      const last = await findSession('Night 9');

      await userEvent.click(screen.getByRole('radio', { name: 'Oldest first' }));
      await view.scrollIntoViewport(last);

      expect(router.state.location.search).toBe('?order=oldest');
      answer.resolve();
      expect(await findSession('Night 2')).toBeInTheDocument();
      expect(router.state.location.search).toBe('?order=oldest');
    });

    it('loads the pages of the URL', async () => {
      open({ search: '?page=2', campaign: { story: many } });

      expect(await findSession('Night 11')).toBeInTheDocument();
    });
  });
});

describe('Ways to the story', () => {
  const visit = (path: string, campaign: Parameters<typeof campaignFixture>[0] = {}) =>
    renderApp({ path, fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture(campaign)] }) });
  const link = () => screen.findByRole('link', { name: 'The story so far' });

  it('leads from the overview of the campaign', async () => {
    visit('/campaigns/campaign-1');

    expect(await link()).toHaveAttribute('href', story);
  });

  it('leads from a played session', async () => {
    visit('/campaigns/campaign-1/sessions/session-1', { sessions: [sessionFixture({ status: 'PLAYED' })] });

    expect(await link()).toHaveAttribute('href', story);
  });

  it('does not lead from a planned session', async () => {
    visit('/campaigns/campaign-1/sessions/session-1', { sessions: [sessionFixture({ status: 'SCHEDULED' })] });

    await screen.findByRole('region', { name: 'Session log' });
    expect(screen.queryByRole('link', { name: 'The story so far' })).not.toBeInTheDocument();
  });

  it('is in the command bar', async () => {
    const user = userEvent.setup();
    const { router } = visit('/campaigns/campaign-1');
    await link();

    await user.click(screen.getByRole('button', { name: 'Search and commands' }));
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    await user.type(within(bar).getByRole('combobox'), 'story so far');
    await user.click(await within(bar).findByRole('option', { name: /Go to the story so far/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe(story));
  });
});
