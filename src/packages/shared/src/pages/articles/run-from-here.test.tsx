import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../../i18n/locale';
import {
  articleFixture,
  campaignFixture,
  createFixtureApi,
  sessionFixture,
  sessionPlanFixture,
  sessionRunFixture,
} from '../../test/api-fixtures';
import { deferred } from '../../test/deferred';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';

const inCampaign = (overrides: Parameters<typeof articleFixture>[0]) =>
  articleFixture({ isCampaignArticle: true, isPlayed: false, ...overrides });
const act1 = inCampaign({ id: 'act', name: 'Act one', category: 'PLOT' });
const empty = inCampaign({ id: 'empty', name: 'Loose ends', category: 'PLOT' });
const road = inCampaign({ id: 'road', name: 'Road', category: 'SCENE', parentId: 'act', order: 0, isPlayed: true });
const camp = inCampaign({ id: 'camp', name: 'Camp', category: 'SCENE', parentId: 'act', order: 1 });
const harbour = inCampaign({ id: 'harbour', name: 'Harbour', category: 'SCENE', parentId: 'act', order: 2 });
const dream = inCampaign({ id: 'dream', name: 'Dream', category: 'SCENE' });
const notes = inCampaign({ id: 'notes', name: 'Notes', category: 'GENERAL' });
const articles = [act1, empty, road, camp, harbour, dream, notes];

const sceneRef = ({ id, name }: typeof road) => ({ __typename: 'SessionScene', articleId: id, name });
const step = (stepId: string, scene: typeof road | null, note: string | null = null) => ({
  __typename: 'SessionPathStep',
  stepId,
  sceneId: scene?.id ?? null,
  sceneName: scene?.name ?? null,
  isSceneAvailable: scene !== null,
  note,
});
const played = sessionFixture({ id: 'past', title: 'Session 1', status: 'PLAYED', date: '2020-01-01T19:00:00' });
const open = (id: string, title: string, overrides: Parameters<typeof sessionFixture>[0] = {}) =>
  sessionFixture({ id, title, ...overrides });

function renderArticle(
  articleId: string,
  sessions: ReturnType<typeof sessionFixture>[],
  {
    viewer = {},
    locale = Locale.English,
    isServerReady = Promise.resolve(),
  }: { viewer?: Parameters<typeof campaignFixture>[0]; locale?: Locale; isServerReady?: Promise<void> } = {},
) {
  const campaign = campaignFixture({ sessions, ...viewer });
  const canEdit = campaign.viewerCanEdit;
  const server = createSessionMutations(campaign, Object.fromEntries(articles.map(({ id, name }) => [id, name])));
  const app = renderApp({
    path: `/campaigns/campaign-1/articles/${articleId}`,
    locale,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaign],
      articles: articles.map((article) => ({ ...article, viewerCanEdit: canEdit, status: 'PUBLISHED' })),
      onMutation: async (...mutation) => {
        await isServerReady;
        return server.onMutation!(...mutation);
      },
    }),
  });

  return { ...app, ...server, campaign, user: userEvent.setup() };
}

const runButton = (name = 'Run from here') => screen.findByRole('button', { name });
const runPath = (id: string) => `/campaigns/campaign-1/sessions/${id}/run`;

describe('Run from here', () => {
  it('creates a session without a date when none is open, once for a double click', async () => {
    const { user, calls, router } = renderArticle('camp', [played]);

    await user.dblClick(await runButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(runPath('session-2')));
    expect(calls).toEqual([
      {
        name: 'createSession',
        input: { campaignId: 'campaign-1', title: 'Session 2', date: null, startSceneId: 'camp' },
      },
    ]);
  });

  it('takes the only open session, keeps its path and notes, and changes nothing on the way back', async () => {
    const { user, calls, router } = renderArticle('camp', [
      played,
      open('next', 'Session 2', {
        plan: sessionPlanFixture({ startScene: sceneRef(dream) }),
        run: sessionRunFixture({ path: [step('step-a', road), step('step-b', null, 'They are late')] }),
      }),
    ]);

    await user.click(await runButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(runPath('next')));
    expect(await screen.findByRole('heading', { level: 1, name: 'Session 2' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Camp' })).toBeInTheDocument();
    expect(calls).toEqual([
      {
        name: 'changeSessionPath',
        input: {
          id: 'next',
          steps: [
            { id: 'step-a', sceneId: 'road', note: null },
            { id: 'step-b', sceneId: undefined, note: 'They are late' },
            { id: null, sceneId: 'camp', note: null },
          ],
        },
      },
    ]);

    await act(() => router.navigate(-1));
    await runButton();
    await act(() => router.navigate(1));
    expect(await screen.findByRole('heading', { level: 1, name: 'Session 2' })).toBeInTheDocument();
    expect(calls).toHaveLength(1);
  });

  it('reads the path anew before it saves', async () => {
    const { user, calls, campaign } = renderArticle('camp', [open('next', 'Session 2')]);
    const button = await runButton();
    campaign.sessions = [
      open('next', 'Session 2', { run: sessionRunFixture({ path: [step('from-elsewhere', harbour)] }) }),
    ];

    await user.click(button);

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.input.steps).toEqual([
      { id: 'from-elsewhere', sceneId: 'harbour', note: null },
      { id: null, sceneId: 'camp', note: null },
    ]);
  });

  it('offers several open sessions, the next one first, and a new one', async () => {
    const { user, calls, router, container } = renderArticle('camp', [
      played,
      open('draft', 'No date yet'),
      open('late', 'Later', { status: 'SCHEDULED', date: '2999-02-01T19:00:00' }),
      open('soon', 'Soon', { status: 'SCHEDULED', date: '2999-01-01T19:00:00' }),
    ]);

    await user.click(await runButton());

    const menu = await screen.findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map(({ textContent }) => textContent),
    ).toEqual([
      expect.stringMatching(/^Soon · /),
      expect.stringMatching(/^Later · /),
      'No date yet · Draft',
      'New session',
    ]);
    expect(calls).toEqual([]);
    await expectNoAxeViolations(container);

    await user.click(within(menu).getByRole('menuitem', { name: /^Later/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(runPath('late')));
    expect(calls).toMatchObject([{ name: 'changeSessionPath', input: { id: 'late' } }]);
  });

  it('creates another session from the menu, also with the keyboard', async () => {
    const { user, calls, router } = renderArticle('camp', [open('a', 'One'), open('b', 'Two')]);
    (await runButton()).focus();

    await user.keyboard('{ArrowDown}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    await screen.findByRole('menu');
    await user.keyboard('{End}{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe(runPath('session-3')));
    expect(calls).toMatchObject([{ name: 'createSession', input: { startSceneId: 'camp' } }]);
  });

  it('starts from the command bar', async () => {
    const { user, router } = renderArticle('camp', [open('a', 'One'), open('b', 'Two')]);
    await runButton();

    await user.click(screen.getByRole('button', { name: /^Search and commands/ }));
    await user.type(await screen.findByRole('combobox'), '>Run from here');
    await user.click(await screen.findByRole('option', { name: /Run from here/ }));
    await user.click(await screen.findByRole('menuitem', { name: /^One/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe(runPath('a')));
  });

  it('names the first scene of a plot that is not played', async () => {
    const { user, calls } = renderArticle('act', [open('next', 'Session 2')], { locale: Locale.German });

    await user.click(await runButton('Ab hier leiten: Camp'));

    await waitFor(() => expect(calls).toMatchObject([{ input: { steps: [{ sceneId: 'camp' }] } }]));
  });

  it('opens a session that already is in the plot without a jump', async () => {
    const { user, calls } = renderArticle('act', [
      open('next', 'Session 2', { plan: sessionPlanFixture({ startScene: sceneRef(harbour) }) }),
    ]);

    await user.click(await runButton('Run from here: Camp'));

    expect(await screen.findByRole('heading', { level: 2, name: 'Harbour' })).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it('stays on the page and says why when the server refuses', async () => {
    const { user, failures, router } = renderArticle('camp', [open('next', 'Session 2')]);
    failures.set('changeSessionPath', 'The path is too long.');

    await user.click(await runButton());

    expect(await screen.findByText('The path is too long.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/articles/camp');
    expect(await runButton()).toBeEnabled();
  });

  it('does not pull anybody back who left before the answer came', async () => {
    const server = deferred<void>();
    const { user, calls, router } = renderArticle('camp', [open('next', 'Session 2')], {
      isServerReady: server.promise,
    });
    await user.click(await runButton());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Run from here' })).toBeDisabled());

    await act(() => router.navigate('/campaigns/campaign-1/articles/notes'));
    await screen.findByRole('heading', { level: 2, name: 'Notes' });
    await act(async () => server.resolve());

    await waitFor(() => expect(calls).toHaveLength(1));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/articles/notes');
  });

  it.each([
    ['players', 'camp', { viewerRole: 'PLAYER', viewerCanEdit: false }],
    ['a plot without scenes', 'empty', {}],
    ['other articles', 'notes', {}],
  ])('is not there for %s', async (_, articleId, viewer) => {
    renderArticle(articleId, [open('next', 'Session 2')], { viewer });
    const { name } = articles.find(({ id }) => id === articleId)!;

    expect(await screen.findByRole('heading', { level: 2, name })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Run from here/ })).not.toBeInTheDocument();
  });
});
