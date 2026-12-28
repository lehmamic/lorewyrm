import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GraphQLResponse } from 'relay-runtime';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  type ArticleFixture,
  articleFixture,
  assignedNpcFixture,
  campaignFixture,
  createFixtureApi,
  transitionFixture,
} from '../../test/api-fixtures';
import { createArticleNpcMutations } from '../../test/article-npc-api';
import { renderApp } from '../../test/render-app';

const inCampaign = (overrides: Parameters<typeof articleFixture>[0]) =>
  articleFixture({ isCampaignArticle: true, ...overrides });

const actTwo = inCampaign({ id: 'act-two', name: 'Act two', category: 'PLOT', order: 2 });
const harbour = inCampaign({ id: 'harbour', name: 'Harbour', category: 'SCENE', parentId: 'act-two' });
const camp = inCampaign({
  id: 'camp',
  name: 'Camp',
  category: 'SCENE',
  parentId: 'act-one',
  order: 1,
  status: 'PUBLISHED',
});
const dream = inCampaign({
  id: 'dream',
  name: 'Dream',
  category: 'SCENE',
  order: 3,
  transitions: [transitionFixture(camp)],
});
const road = inCampaign({
  id: 'road',
  name: 'Road',
  category: 'SCENE',
  parentId: 'act-one',
  order: 0,
  transitions: [transitionFixture(camp, 'if they rest'), transitionFixture(harbour)],
});
const actOne = inCampaign({ id: 'act-one', name: 'Act one', category: 'PLOT', order: 0, summary: 'The way south' });
const side = inCampaign({ id: 'side', name: 'The lost ring', category: 'PLOT', parentId: 'act-one', order: 2 });
const notes = inCampaign({ id: 'notes', name: 'Notes', category: 'GENERAL', order: 1 });
const articles = [actOne, notes, actTwo, dream, road, camp, side, harbour];

function renderPlan(path: string, onMutation = vi.fn(), campaign = campaignFixture()) {
  const app = renderApp({
    path: `/campaigns/campaign-1/plan${path}`,
    fetchGraphQL: createFixtureApi({ campaigns: [campaign], articles, onMutation }),
  });
  return { ...app, onMutation };
}

type SavedTransition = { targetId: string; condition: string | null };

function renderPlanWithServer() {
  const stored = articles.map((article) => ({ ...article }));
  const find = (id: unknown) => stored.find((article) => article.id === id)!;
  const store = (id: string, transitions: readonly SavedTransition[]) => {
    find(id).transitions = transitions.map(({ targetId, condition }) => transitionFixture(find(targetId), condition));
  };
  const saves: SavedTransition[][] = [];
  const answers: ((error?: string) => void)[] = [];
  const reload = { fails: false };
  const api = createFixtureApi({
    campaigns: [campaignFixture()],
    articles: stored,
    onMutation: async (name, variables) => {
      if (name === 'useReorderArticlesMutation') {
        return { reorderArticles: { __typename: 'Payload', articles: [], errors: null } };
      }
      const transitions = variables.transitions as SavedTransition[];
      saves.push(transitions);
      const error = await new Promise<string | undefined>((resolve) => answers.push(resolve));
      if (error) {
        return {
          setSceneTransitions: {
            __typename: 'Payload',
            article: null,
            errors: [{ __typename: 'ValidationError', __isError: 'ValidationError', message: error }],
          },
        };
      }
      store(variables.id as string, transitions);
      const article: ArticleFixture = { ...find(variables.id) };
      return { setSceneTransitions: { __typename: 'Payload', article, errors: null } };
    },
  });
  const fetchGraphQL: typeof api = vi.fn(async (request) =>
    reload.fails && request.query.includes('query loadSceneLinksQuery')
      ? ({ data: { node: null }, errors: [{ message: 'Database error' }] } as GraphQLResponse)
      : api(request),
  );
  const answer = async (index: number, error?: string) => {
    await waitFor(() => expect(answers.length).toBeGreaterThan(index));
    await act(async () => {
      answers[index]!(error);
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  };

  return { ...renderApp({ path: '/campaigns/campaign-1/plan/act-one', fetchGraphQL }), store, saves, answer, reload };
}

async function changeCondition(transition: string, condition: string) {
  fireEvent.click(await screen.findByRole('button', { name: transition }));
  const input = screen.getByRole('textbox', { name: 'Condition' });
  await userEvent.clear(input);
  await userEvent.type(input, `${condition}{Enter}`);
}

const savedTransitions = vi.fn((name: string) =>
  name === 'useSetSceneTransitionsMutation'
    ? { setSceneTransitions: { __typename: 'Payload', article: road, errors: null } }
    : undefined,
);

describe('CampaignPlanPage', () => {
  beforeAll(async () => {
    await import('../../articles/scene-graph');
  }, 60_000);

  it('shows the storyline and the scenes, side plots and graph of a plot', async () => {
    const { container } = renderPlan('/act-one');

    expect(await screen.findByRole('heading', { level: 1, name: 'Plan' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'Act one' })).toBeInTheDocument();
    expect(screen.queryByRole('treeitem', { name: 'Notes' })).not.toBeInTheDocument();

    const scenes = screen.getByRole('region', { name: 'Scenes' });
    expect(
      within(scenes)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Road', 'Camp']);
    expect(within(scenes).getByText('Published')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Side plots' })).getByRole('link')).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/plan/side',
    );

    expect(await screen.findByRole('button', { name: 'Harbour, Other plot: Act two' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dream, Free scene' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Road leads to Camp: if they rest' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('opens a scene from the graph inside the plan', async () => {
    const { router } = renderPlan('/act-one');

    fireEvent.click(await screen.findByRole('button', { name: 'Harbour, Other plot: Act two' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/plan/harbour'));
  });

  it('opens a scene from the graph with the keyboard', async () => {
    const { router } = renderPlan('/act-one');
    const scene = await screen.findByRole('button', { name: 'Harbour, Other plot: Act two' });

    act(() => scene.focus());
    await userEvent.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/plan/harbour'));
  });

  it('shows where a scene comes from and what happens next, also across plots', async () => {
    renderPlan('/road');

    const next = await screen.findByRole('region', { name: 'What happens next?' });
    expect(
      within(next)
        .getAllByRole('listitem')
        .map((entry) => entry.textContent),
    ).toEqual(['if they restCamp', 'Harbour']);
    expect(within(next).getByRole('link', { name: 'Harbour' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/plan/harbour',
    );
    expect(within(screen.getByRole('region', { name: 'Comes from' })).getByText(/No scene leads here/)).toBeVisible();
  });

  it('lists a free scene under "Comes from"', async () => {
    renderPlan('/camp');

    const from = await screen.findByRole('region', { name: 'Comes from' });
    expect(
      within(from)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Dream', 'Road']);
    expect(screen.getByText('No next scene yet.')).toBeInTheDocument();
  });

  it('restores the selected transition from the URL', async () => {
    renderPlan(`/act-one?transition=${encodeURIComponent('road>camp')}`);

    expect(await screen.findByRole('textbox', { name: 'Condition' })).toHaveValue('if they rest');
  });

  it('selects a transition in the URL and goes back', async () => {
    const { router } = renderPlan('/act-one');

    fireEvent.click(await screen.findByRole('button', { name: 'Road leads to Camp: if they rest' }));
    expect(screen.getByRole('textbox', { name: 'Condition' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?transition=road%3Ecamp');

    await act(() => router.navigate(-1));
    expect(screen.queryByRole('textbox', { name: 'Condition' })).not.toBeInTheDocument();
  });

  it.each([
    ['an unknown transition', 'road>nowhere', {}],
    ['a player', 'road>camp', { viewerCanEdit: false }],
  ])('ignores the transition for %s', async (_case, transition, overrides) => {
    const plot = { ...actOne, ...overrides };
    renderApp({
      path: `/campaigns/campaign-1/plan/act-one?transition=${encodeURIComponent(transition)}`,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        articles: articles.map((article) => (article.id === plot.id ? plot : article)),
      }),
    });

    expect(await screen.findByRole('button', { name: 'Dream, Free scene' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Condition' })).not.toBeInTheDocument();
  });

  it('changes a condition in the graph once', async () => {
    const { onMutation } = renderPlan('/act-one', savedTransitions);

    fireEvent.click(await screen.findByRole('button', { name: 'Road leads to Camp: if they rest' }));
    const input = screen.getByRole('textbox', { name: 'Condition' });
    await userEvent.clear(input);
    await userEvent.type(input, 'at night{Enter}');

    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('useSetSceneTransitionsMutation', {
        id: 'road',
        transitions: [
          { targetId: 'camp', condition: 'at night' },
          { targetId: 'harbour', condition: null },
        ],
      }),
    );
    expect(onMutation).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('textbox', { name: 'Condition' })).not.toBeInTheDocument();
    savedTransitions.mockClear();
  });

  it('discards a condition with Escape', async () => {
    const { onMutation } = renderPlan('/act-one');

    fireEvent.click(await screen.findByRole('button', { name: 'Road leads to Camp: if they rest' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Condition' }), ' or not{Escape}');

    expect(screen.queryByRole('textbox', { name: 'Condition' })).not.toBeInTheDocument();
    expect(onMutation).not.toHaveBeenCalled();
  });

  it('removes a transition at once and brings it back with undo', async () => {
    const { onMutation } = renderPlan('/act-one', savedTransitions);

    fireEvent.click(await screen.findByRole('button', { name: 'Road leads to Camp: if they rest' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove transition' }));
    await waitFor(() =>
      expect(onMutation).toHaveBeenLastCalledWith('useSetSceneTransitionsMutation', {
        id: 'road',
        transitions: [{ targetId: 'harbour', condition: null }],
      }),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(onMutation).toHaveBeenLastCalledWith('useSetSceneTransitionsMutation', {
        id: 'road',
        transitions: [
          { targetId: 'camp', condition: 'if they rest' },
          { targetId: 'harbour', condition: null },
        ],
      }),
    );
    savedTransitions.mockClear();
  });

  it('keeps a pending edit when the campaign is reloaded in between', async () => {
    const { saves, answer } = renderPlanWithServer();

    await changeCondition('Road leads to Camp: if they rest', 'at night');
    await changeCondition('Road leads to Harbour', 'by ship');
    await answer(0);
    (await screen.findByRole('treeitem', { name: 'Act one' })).focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    await changeCondition('Road leads to Camp: at night', 'at dawn');
    await answer(1);
    await answer(2);

    expect(saves).toHaveLength(3);
    expect(saves[2]).toEqual([
      { targetId: 'camp', condition: 'at dawn' },
      { targetId: 'harbour', condition: 'by ship' },
    ]);
    expect(screen.getByRole('button', { name: 'Road leads to Camp: at dawn' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Road leads to Harbour: by ship' })).toBeInTheDocument();
  });

  it('drops the edits behind a failed one and continues from the saved transitions', async () => {
    const { saves, answer } = renderPlanWithServer();

    await changeCondition('Road leads to Camp: if they rest', 'at night');
    await changeCondition('Road leads to Harbour', 'by ship');
    await changeCondition('Road leads to Harbour: by ship', 'by cart');
    await answer(0);
    await answer(1, 'No ships today');

    expect(await screen.findByText('No ships today')).toBeInTheDocument();
    expect(saves).toHaveLength(2);

    await changeCondition('Road leads to Harbour', 'on foot');
    await answer(2);

    expect(saves[2]).toEqual([
      { targetId: 'camp', condition: 'at night' },
      { targetId: 'harbour', condition: 'on foot' },
    ]);
  });

  it('undoes on another page without losing transitions that were added since', async () => {
    const { router, store, saves, answer } = renderPlanWithServer();

    fireEvent.click(await screen.findByRole('button', { name: 'Road leads to Camp: if they rest' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove transition' }));
    await answer(0);
    await act(() => router.navigate('/campaigns/campaign-1/articles/act-one'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Articles' })).toBeInTheDocument();
    store('road', [
      { targetId: 'harbour', condition: null },
      { targetId: 'dream', condition: 'asleep' },
    ]);

    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await answer(1);

    expect(saves[1]).toEqual([
      { targetId: 'camp', condition: 'if they rest' },
      { targetId: 'harbour', condition: null },
      { targetId: 'dream', condition: 'asleep' },
    ]);
    expect(await screen.findByRole('button', { name: 'Road leads to Camp: if they rest' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Road leads to Dream: asleep' })).toBeInTheDocument();
  });

  it('sends nothing when the transitions cannot be loaded before an undo', async () => {
    const { saves, answer, reload } = renderPlanWithServer();

    fireEvent.click(await screen.findByRole('button', { name: 'Road leads to Camp: if they rest' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove transition' }));
    await answer(0);
    reload.fails = true;
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    expect(await screen.findByText('Something went wrong. Check your connection and try again.')).toBeInTheDocument();
    expect(saves).toEqual([[{ targetId: 'harbour', condition: null }]]);
    expect(screen.getByRole('button', { name: 'Road leads to Harbour' })).toBeInTheDocument();
  });

  it('edits transitions by keyboard in the editor and saves them with the article', async () => {
    const onMutation = vi.fn(() => ({ updateArticle: { __typename: 'Payload', article: camp, errors: null } }));
    renderPlan('/camp', onMutation);

    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add next scene' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next scene 1' }));
    await userEvent.keyboard('Harb{Enter}');
    await userEvent.type(screen.getByRole('textbox', { name: 'Condition for next scene 1' }), 'by ship');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith(
        'useUpdateArticleMutation',
        expect.objectContaining({ id: 'camp', transitions: [{ targetId: 'harbour', condition: 'by ship' }] }),
      ),
    );
  });

  it('leaves transitions alone when only the text was edited', async () => {
    const onMutation = vi.fn(() => ({ updateArticle: { __typename: 'Payload', article: road, errors: null } }));
    renderPlan('/road', onMutation);

    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), ' south');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith(
        'useUpdateArticleMutation',
        expect.objectContaining({ name: 'Road south', transitions: null }),
      ),
    );
  });

  it('creates a scene under the plot', async () => {
    const onMutation = vi.fn(() => ({
      createArticle: {
        __typename: 'Payload',
        article: { __typename: 'Article', id: 'new', name: 'Ambush', category: 'SCENE' },
        errors: null,
      },
    }));
    const { router } = renderPlan('/act-one', onMutation);

    await userEvent.click(await screen.findByRole('button', { name: 'New scene' }));
    await userEvent.type(screen.getByRole('textbox', { name: /Name/ }), 'Ambush{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/plan/new'));
    expect(onMutation).toHaveBeenCalledWith(
      'useCreateArticleMutation',
      expect.objectContaining({ name: 'Ambush', category: 'SCENE', parentId: 'act-one' }),
    );
  });

  it('moves a plot and keeps the hidden articles in their place', async () => {
    const onMutation = vi.fn(() => ({ reorderArticles: { __typename: 'Payload', articles: [], errors: null } }));
    renderPlan('', onMutation);

    (await screen.findByRole('treeitem', { name: 'Act one' })).focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');

    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith(
        'useReorderArticlesMutation',
        expect.objectContaining({ parentId: null, orderedIds: ['act-two', 'notes', 'act-one', 'dream'] }),
      ),
    );
  });

  it('is closed for players', async () => {
    renderPlan('', vi.fn(), campaignFixture({ viewerRole: 'PLAYER', viewerCanEdit: false }));

    expect(await screen.findByText('Only the game masters plan the campaign')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Plan' })).not.toBeInTheDocument();
  });
});

describe('CampaignPlanPage, NPCs of a plot and a scene', () => {
  const person = (id: string, name: string, role: string) => inCampaign({ id, name, role, category: 'PERSON' });

  function openCast(path: string, viewer: { viewerRole?: string; viewerCanEdit?: boolean } = {}) {
    const stored = [
      ...articles,
      person('bram', 'Bram', 'Cook'),
      person('mira', 'Mira', 'Fence'),
      person('oda', 'Oda', 'Scribe'),
    ].map((article) => ({ ...article, viewerCanEdit: viewer.viewerCanEdit ?? true }));
    const find = (id: string) => stored.find((article) => article.id === id)!;
    find('act-one').assignedNpcs = [assignedNpcFixture('mira', 'Mira', 'act-one', 'Act one')];
    find('road').assignedNpcs = [
      assignedNpcFixture('bram', 'Bram', 'road', 'Road'),
      assignedNpcFixture('mira', 'Mira', 'act-one', 'Act one'),
    ];
    const api = createArticleNpcMutations(stored);
    const app = renderApp({
      path: `/campaigns/campaign-1/${path}`,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture(viewer)],
        articles: stored,
        onMutation: api.onMutation,
      }),
    });

    return { ...app, ...api, user: userEvent.setup() };
  }

  const block = () => screen.findByRole('region', { name: 'NPCs' });
  const rows = async () =>
    within(await block())
      .queryAllByRole('listitem')
      .map(({ textContent }) => textContent);
  const pick = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => {
    await user.click(await within(await block()).findByRole('button', { name: 'Add an NPC' }));
    await user.click(await screen.findByRole('option', { name }));
  };

  it('assigns an NPC to a plot', async () => {
    const { user, calls, container } = openCast('plan/act-one');
    await waitFor(async () => expect(await rows()).toEqual(['Mira']));

    await pick(user, /Oda.*Scribe/);

    await waitFor(async () => expect(await rows()).toEqual(['Mira', 'OdaScribe']));
    expect(calls).toEqual([{ id: 'act-one', npcId: 'oda', isAssigned: true }]);
    expect(within(await block()).getByRole('link', { name: 'Oda' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/npcs/oda',
    );
    await expectNoAxeViolations(container);
  });

  it('shows in a scene what the plot holds, removes its own NPCs only and brings them back', async () => {
    const { user, calls } = openCast('plan/road');
    await waitFor(async () => expect(await rows()).toEqual(['Bram', 'MiraFrom Act one']));
    expect(screen.queryByRole('button', { name: 'Remove Mira from here' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Bram from here' }));
    await waitFor(async () => expect(await rows()).toEqual(['MiraFrom Act one']));
    await waitFor(async () => expect(within(await block()).getByRole('listitem')).toHaveFocus());
    expect(await screen.findByText('Removed Bram from here')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Undo/ }));

    await waitFor(async () => expect(await rows()).toContain('BramCook'));
    expect(calls.map(({ npcId, isAssigned }) => [npcId, isAssigned])).toEqual([
      ['bram', false],
      ['bram', true],
    ]);
  });

  it('says when an NPC could not be assigned', async () => {
    const { user, failures } = openCast('plan/act-one');
    failures.push('This NPC does not exist any more.');

    await pick(user, /Oda/);

    expect(await screen.findByText('This NPC does not exist any more.')).toBeInTheDocument();
    expect(await rows()).toEqual(['Mira']);
  });

  it('shows a player no NPCs of a scene', async () => {
    openCast('articles/camp', { viewerRole: 'PLAYER', viewerCanEdit: false });

    expect(await screen.findByRole('heading', { level: 2, name: 'Camp' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'NPCs' })).not.toBeInTheDocument();
  });

  it('shows a ready scene with its own mark among the scenes of a plot', async () => {
    renderApp({
      path: '/campaigns/campaign-1/plan/act-one',
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        articles: [actOne, { ...camp, status: 'READY' }],
      }),
    });

    const scenes = await screen.findByRole('region', { name: 'Scenes' });
    expect(within(scenes).getByText('Ready')).toBeInTheDocument();
    expect(scenes.querySelector('.lucide-circle-check')).toBeInTheDocument();
  });
});
