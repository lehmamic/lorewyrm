import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../../i18n/locale';
import {
  type ArticleFixture,
  articleFixture,
  campaignFixture,
  createFixtureApi,
  noVitalsFixture,
  statblockFixture,
} from '../../test/api-fixtures';
import { createArticleNpcMutations } from '../../test/article-npc-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const campaign = '/campaigns/campaign-1';
const player = { viewerRole: 'PLAYER', viewerCanEdit: false };

const reference = (field: string, name: string) => ({
  __typename: 'ArticleReference',
  field,
  target: {
    __typename: 'ArticleSummary',
    articleId: `${field}-1`,
    name,
    category: 'GENERAL',
    isCampaignArticle: true,
  },
});

const emptyNpc = {
  __typename: 'NpcDetails',
  appearance: null,
  background: null,
  motivation: null,
  relationships: null,
  rumours: null,
  secret: null,
  statblock: null as Record<string, unknown> | null,
  vitals: noVitalsFixture(),
  loot: [],
};

const statblockChoice = (statblockId: string) => ({
  __typename: 'NpcStatblock',
  entryId: null,
  statblockId,
  characterId: null,
  choices: [],
  character: null,
});

const article = (id: string, name: string, category: string, overrides: Partial<ArticleFixture> = {}) =>
  articleFixture({ id, name, category, isCampaignArticle: true, ...overrides });

const person = (id: string, name: string, overrides: Partial<ArticleFixture> = {}) =>
  article(id, name, 'PERSON', { npc: emptyNpc, ...overrides });

const vex = () =>
  person('vex', 'Captain Vex', {
    role: 'Smuggler',
    references: [reference('faction', 'Fog Guild'), reference('location', 'Port Lantern')],
  });

type SetUpOptions = { overrides?: Partial<Record<string, unknown>>; locale?: Locale; message?: string };

function setUp(path: string, articles: ArticleFixture[], { overrides = {}, locale, message }: SetUpOptions = {}) {
  const calls: { name: string; variables: Record<string, unknown> }[] = [];
  const app = renderApp({
    path: `${campaign}${path}`,
    locale,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ rulePlugin: rulePluginFixture(testBundle('dnd-2024')), ...overrides })],
      articles,
      onMutation: (name, variables) => {
        calls.push({ name, variables });
        if (name === 'useCreateArticleMutation') {
          const created = person('new-npc', variables.name as string, { category: variables.category as string });
          articles.push(created);
          return { createArticle: { article: created, errors: null } };
        }
        if (name === 'useDeleteArticleMutation') {
          articles.splice(
            articles.findIndex(({ id }) => id === variables.id),
            1,
          );
          return { deleteArticle: { id: variables.id, errors: null } };
        }
        if (message) {
          return {
            setNpcStatblock: {
              article: null,
              errors: [{ __typename: 'ValidationError', __isError: 'ValidationError', message }],
            },
          };
        }
        const index = articles.findIndex(({ id }) => id === variables.id);
        const choice = variables.statblock as { statblockId: string } | null;
        articles[index] = {
          ...articles[index]!,
          npc: { ...emptyNpc, statblock: choice && statblockChoice(choice.statblockId) },
        };
        return { setNpcStatblock: { article: articles[index], errors: null } };
      },
    }),
  });

  return { ...app, user: userEvent.setup(), calls };
}

const npcItems = async () => within(await screen.findByRole('list', { name: 'NPCs' })).getAllByRole('link');

describe('the NPC list', () => {
  it('shows only NPCs with role, faction and place, below the planning of the campaign', async () => {
    const { container } = setUp('/npcs', [
      vex(),
      person('mate', 'Old Marrow'),
      article('town', 'Port Lantern', 'SETTLEMENT'),
    ]);

    const items = await npcItems();
    expect(items.map(({ textContent }) => textContent)).toEqual([
      expect.stringMatching(/^Captain Vex.*Smuggler \u00b7 Fog Guild \u00b7 Port Lantern$/),
      expect.stringMatching(/^Old Marrow/),
    ]);
    expect(items[0]).toHaveAttribute('href', `${campaign}/npcs/vex`);
    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'true');
    const planning = await screen.findByRole('navigation', { name: 'Planning' });
    expect(
      within(planning)
        .getAllByRole('link')
        .map(({ textContent }) => textContent),
    ).toEqual(['Plots & scenes', 'NPCs', 'Stat blocks', 'Articles', 'Encounters']);
    expect(within(planning).getByRole('link', { name: 'NPCs' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);
  });

  it('restores the search from the URL and keeps it when an NPC is opened', async () => {
    const { user, router } = setUp('/npcs?q=fog', [vex(), person('mate', 'Old Marrow')]);

    expect(await screen.findByRole('searchbox', { name: 'Search NPCs' })).toHaveValue('fog');
    const [item, ...others] = await npcItems();
    expect(others).toHaveLength(0);
    await user.click(item!);

    expect(router.state.location).toMatchObject({ pathname: `${campaign}/npcs/vex`, search: '?q=fog' });
    expect(await npcItems()).toHaveLength(1);
  });

  it('keeps the search after a delete', async () => {
    const { user, router } = setUp('/npcs/vex?q=fog', [
      vex(),
      person('mate', 'Old Marrow', { references: [reference('faction', 'Fog Guild')] }),
      person('cook', 'Bram'),
    ]);

    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(router.state.location).toMatchObject({ pathname: `${campaign}/npcs`, search: '?q=fog' }),
    );
    await waitFor(async () => expect(await npcItems()).toHaveLength(1));
    expect(screen.getByRole('link', { name: /Old Marrow/ })).toBeInTheDocument();
    await waitFor(() => user.click(screen.getByRole('button', { name: 'Dismiss' })));
  });

  it('adds no history entry while typing', async () => {
    const { user, router } = setUp('/npcs', [vex(), person('mate', 'Old Marrow')]);
    const search = await screen.findByRole('searchbox', { name: 'Search NPCs' });
    await act(() => router.navigate(`${campaign}/npcs/mate`));

    await user.type(search, 've');
    fireEvent.change(search, { target: { value: 'vex' } });
    await act(() => vi.waitFor(() => expect(router.state.location.search).toBe('?q=vex')));
    await act(() => router.navigate(-1));

    expect(router.state.location).toMatchObject({ pathname: `${campaign}/npcs`, search: '' });
    expect(search).toHaveValue('');
  });

  it.each(['vex', 'smuggler', 'fog guild', 'lantern'])('finds an NPC by %s', async (text) => {
    const { user } = setUp('/npcs', [vex(), person('mate', 'Old Marrow')]);

    await user.type(await screen.findByRole('searchbox', { name: 'Search NPCs' }), text);

    expect(await npcItems()).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Captain Vex/ })).toBeInTheDocument();
  });

  const heist = () => article('heist', 'The heist', 'PLOT');
  const heistCrew = () => [
    { ...vex(), parentId: 'heist', summary: 'Runs the night boats.' },
    person('mate', 'Old Marrow', { parentId: 'heist' }),
    person('cook', 'Bram'),
    heist(),
  ];

  it('shows the summary and what an NPC belongs to', async () => {
    const { container, user } = setUp('/npcs', heistCrew());

    const [captain, , cook] = await npcItems();
    expect(captain).toHaveTextContent('Runs the night boats.');
    expect(captain).toHaveTextContent('Belongs to The heist');
    expect(cook).not.toHaveTextContent('Belongs to');
    await expectNoAxeViolations(container);

    await user.type(screen.getByRole('searchbox', { name: 'Search NPCs' }), 'night boats');
    expect(await npcItems()).toHaveLength(1);
  });

  it('filters by what an NPC belongs to and keeps the filter when one is opened', async () => {
    const { user, router } = setUp('/npcs', heistCrew());

    await user.click(await screen.findByRole('button', { name: 'Filter by «Belongs to»: All NPCs' }));
    await user.click(await screen.findByRole('option', { name: 'The heist' }));
    expect(await npcItems()).toHaveLength(2);
    expect(router.state.location.search).toBe('?parent=heist');

    await user.click(screen.getByRole('link', { name: /Old Marrow/ }));
    expect(router.state.location).toMatchObject({ pathname: `${campaign}/npcs/mate`, search: '?parent=heist' });
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(router.state.location).toMatchObject({ pathname: `${campaign}/npcs`, search: '?parent=heist' }),
    );
    await waitFor(() => user.click(screen.getByRole('button', { name: 'Dismiss' })));
  });

  const prepared = () => [person('ready', 'Ada', { status: 'READY' }), person('draft', 'Bram')];

  it('shows a ready NPC with its mark and filters by status in the URL', async () => {
    const { user, router } = setUp('/npcs', prepared());

    const [ada] = await npcItems();
    expect(ada).toHaveTextContent('Ready');
    expect(ada!.querySelector('.lucide-circle-check')).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Filter by status' }));
    await user.click(await screen.findByRole('option', { name: 'Not ready yet' }));

    expect(router.state.location.search).toBe('?status=not-ready');
    expect(await npcItems()).toHaveLength(1);
    await user.click(screen.getByRole('link', { name: /Bram/ }));
    expect(router.state.location).toMatchObject({ pathname: `${campaign}/npcs/draft`, search: '?status=not-ready' });
  });

  it('resets the status filter', async () => {
    const { user, router } = setUp('/npcs?status=stub', prepared());

    await user.click(await screen.findByRole('button', { name: 'Show all NPCs' }));

    expect(await npcItems()).toHaveLength(2);
    expect(router.state.location.search).toBe('');
  });

  it('ignores the status filter of a player', async () => {
    setUp('/npcs?status=stub', prepared(), { overrides: player });

    expect(await npcItems()).toHaveLength(2);
    expect(screen.queryByRole('combobox', { name: 'Filter by status' })).not.toBeInTheDocument();
  });

  it('groups by what an NPC belongs to, the others last', async () => {
    const { container, user, router } = setUp('/npcs', heistCrew());

    await user.click(await screen.findByRole('combobox', { name: 'Group by' }));
    await user.click(await screen.findByRole('option', { name: 'Grouped by «Belongs to»' }));

    expect(router.state.location.search).toBe('?group=parent');
    const groups = await screen.findAllByRole('list', { name: /The heist|Belongs to nothing/ });
    expect(groups.map((group) => within(group).getAllByRole('link').length)).toEqual([2, 1]);
    expect(within(groups[1]!).getByRole('link', { name: /Bram/ })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('restores filters from the URL and ignores an unknown article', async () => {
    const { router } = setUp('/npcs?parent=none', heistCrew());
    expect(await npcItems()).toHaveLength(1);

    await act(() => router.navigate(`${campaign}/npcs?parent=gone`));

    expect(await npcItems()).toHaveLength(3);
    expect(router.state.location.search).toBe('?parent=gone');
  });

  it('resets search and filter but keeps the grouping', async () => {
    const { user, router } = setUp('/npcs?q=dragon&parent=heist&group=parent', heistCrew());

    expect(await screen.findByText('No NPC matches.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show all NPCs' }));

    expect(await screen.findByRole('list', { name: 'The heist' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?group=parent');
    expect(screen.getByRole('searchbox', { name: 'Search NPCs' })).toHaveValue('');
  });

  it('creates an NPC from the form and opens it', async () => {
    const { user, calls, router, container } = setUp('/npcs', []);
    expect(await screen.findByText('Start with a first NPC')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New NPC' }));
    const form = await screen.findByRole('form', { name: 'New NPC' });
    await user.type(within(form).getByRole('textbox', { name: /^Name/ }), 'Mother Fog');
    await user.type(within(form).getByRole('textbox', { name: 'Role' }), 'Fortune teller');
    expect(calls).toEqual([]);
    await expectNoAxeViolations(container);
    await user.click(within(form).getByRole('button', { name: 'Create' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Mother Fog' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${campaign}/npcs/new-npc`);
    expect(calls[0]!.variables).toMatchObject({
      campaignId: 'campaign-1',
      name: 'Mother Fog',
      category: 'PERSON',
      role: 'Fortune teller',
    });
    await waitFor(async () => expect(await npcItems()).toHaveLength(1));
  });

  it('speaks German', async () => {
    setUp('/npcs', [vex()], { locale: Locale.German });

    expect(await screen.findByRole('searchbox', { name: 'NSCs suchen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Neuer NSC' })).toBeInTheDocument();
  });
});

describe('links to an NPC', () => {
  it.each(['articles', 'plan'])('leads the old address under /%s to the NPC area', async (area) => {
    const { router } = setUp(`/${area}/vex?from=mail#secret`, [vex()]);

    expect(await screen.findByRole('heading', { level: 1, name: 'NPCs' })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: `${campaign}/npcs/vex`,
      search: '?from=mail',
      hash: '#secret',
    });
  });

  it('leads other articles out of the NPC area', async () => {
    const { router } = setUp('/npcs/town', [article('town', 'Port Lantern', 'SETTLEMENT')]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Articles' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${campaign}/articles/town`);
  });

  it('leads a player from the articles to a published NPC', async () => {
    const { router } = setUp('/articles/vex', [{ ...vex(), status: 'PUBLISHED', viewerCanEdit: false }], {
      overrides: player,
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'NPCs' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${campaign}/npcs/vex`);
    expect(screen.queryByRole('navigation', { name: 'Planning' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New NPC' })).not.toBeInTheDocument();
  });

  it('keeps NPCs out of the article tree', async () => {
    setUp('/articles', [vex(), article('town', 'Port Lantern', 'SETTLEMENT')]);

    const tree = await screen.findByRole('tree');
    expect(within(tree).getByRole('treeitem', { name: /Port Lantern/ })).toBeInTheDocument();
    expect(within(tree).queryByRole('treeitem', { name: /Captain Vex/ })).not.toBeInTheDocument();
  });

  it('opens an NPC that holds an article from the tree in the NPC area', async () => {
    const { user, router } = setUp('/articles', [
      vex(),
      article('ship', 'The Grey Gull', 'VEHICLE', { parentId: 'vex' }),
    ]);

    await user.click(within(await screen.findByRole('tree')).getByText('Captain Vex'));

    await waitFor(() => expect(router.state.location.pathname).toBe(`${campaign}/npcs/vex`));
  });
});

describe('the sidebar of an NPC', () => {
  const statblocks = [
    statblockFixture({ id: 'guard', name: 'Harbour Guard' }),
    statblockFixture({ id: 'toad', name: 'Old Toad' }),
  ];

  it('shows where the NPC appears', async () => {
    setUp('/npcs/vex', [
      {
        ...vex(),
        appearsIn: {
          __typename: 'NpcAppearances',
          articles: [
            { __typename: 'ArticleSummary', articleId: 'arrival', name: 'Arrival by night', category: 'SCENE' },
          ],
          encounters: [{ __typename: 'NpcEncounter', encounterId: 'ambush', title: 'Ambush at the docks' }],
          assignedArticleIds: [],
        },
      },
    ]);

    const appearances = await screen.findByRole('list', { name: 'Appears in' });
    expect(within(appearances).getByRole('link', { name: 'Arrival by night' })).toHaveAttribute(
      'href',
      `${campaign}/plan/arrival`,
    );
    expect(within(appearances).getByRole('link', { name: 'Ambush at the docks' })).toHaveAttribute(
      'href',
      `${campaign}/encounters/ambush`,
    );
  });

  const inPlay = () => [
    {
      ...vex(),
      appearsIn: {
        __typename: 'NpcAppearances',
        articles: [{ __typename: 'ArticleSummary', articleId: 'arrival', name: 'Arrival by night', category: 'SCENE' }],
        encounters: [],
        assignedArticleIds: ['arrival'],
      },
    },
    article('arrival', 'Arrival by night', 'SCENE'),
    article('heist', 'The heist', 'PLOT'),
  ];
  function openAppearances() {
    const articles = inPlay();
    const api = createArticleNpcMutations(articles);
    const app = renderApp({
      path: `${campaign}/npcs/vex`,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        articles,
        onMutation: api.onMutation,
      }),
    });
    return { ...app, ...api, user: userEvent.setup() };
  }
  const appearances = async () =>
    within(await screen.findByRole('list', { name: 'Appears in' }))
      .getAllByRole('link')
      .map(({ textContent }) => textContent);

  it('adds the NPC to a plot and shows it under its appearances at once', async () => {
    const { user, calls, container } = openAppearances();
    await waitFor(async () => expect(await appearances()).toEqual(['Arrival by night']));

    await user.click(screen.getByRole('button', { name: 'Add to a plot or scene' }));
    expect(screen.queryByRole('option', { name: /Arrival by night/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: /The heist.*Plot/ }));

    await waitFor(async () => expect(await appearances()).toEqual(['Arrival by night', 'The heist']));
    expect(screen.getByRole('button', { name: 'Remove from The heist' })).toBeInTheDocument();
    expect(calls).toEqual([{ id: 'heist', npcId: 'vex', isAssigned: true }]);
    await expectNoAxeViolations(container);
  });

  it('takes the NPC out of a scene at once, keeps the focus there and brings it back with undo', async () => {
    const { user, calls } = openAppearances();

    await user.click(await screen.findByRole('button', { name: 'Remove from Arrival by night' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Remove from Arrival by night' })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(screen.getByRole('link', { name: 'Arrival by night' }).closest('li')).toHaveFocus());
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByRole('button', { name: 'Remove from Arrival by night' })).toBeInTheDocument();
    expect(calls.map(({ isAssigned }) => isAssigned)).toEqual([false, true]);
  });

  it('says when the NPC could not be added to a scene', async () => {
    const { user, failures } = openAppearances();
    failures.push('This plot does not exist any more.');

    await user.click(await screen.findByRole('button', { name: 'Add to a plot or scene' }));
    await user.click(await screen.findByRole('option', { name: /The heist/ }));

    expect(await screen.findByText('This plot does not exist any more.')).toBeInTheDocument();
    expect(await appearances()).toEqual(['Arrival by night']);
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
  });

  it('assigns a stat block, opens it and takes the change back', async () => {
    const { user, calls } = setUp('/npcs/vex', [vex()], { overrides: { statblocks } });
    const details = await screen.findByRole('complementary', { name: 'Details' });

    await user.click(await within(details).findByRole('button', { name: 'Choose a stat block' }));
    await user.click(await within(details).findByRole('option', { name: /Harbour Guard/ }));

    expect(await within(details).findByRole('link', { name: 'Harbour Guard' })).toHaveAttribute(
      'href',
      `${campaign}/statblocks/guard`,
    );
    await user.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(within(details).queryByRole('link', { name: 'Harbour Guard' })).not.toBeInTheDocument());
    expect(calls.map(({ variables }) => variables)).toEqual([
      { id: 'vex', statblock: { entryId: null, statblockId: 'guard', characterId: null } },
      { id: 'vex', statblock: null },
    ]);
  });

  it('removes a stat block at once and offers undo', async () => {
    const { user, calls } = setUp(
      '/npcs/vex',
      [person('vex', 'Captain Vex', { npc: { ...emptyNpc, statblock: statblockChoice('guard') } })],
      { overrides: { statblocks } },
    );

    await user.click(await screen.findByRole('button', { name: 'Remove Harbour Guard' }));

    expect(await screen.findByText('Stat block removed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('button', { name: 'Remove Harbour Guard' })).toBeInTheDocument();
    expect(calls).toHaveLength(2);
  });

  it('keeps the old stat block when the change is refused', async () => {
    const { user } = setUp('/npcs/vex', [vex()], {
      overrides: { statblocks },
      message: 'The stat block does not exist in this campaign.',
    });

    await user.click(await screen.findByRole('button', { name: 'Choose a stat block' }));
    await user.click(await screen.findByRole('option', { name: /Harbour Guard/ }));

    expect(await screen.findByText('The stat block does not exist in this campaign.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose a stat block' })).toBeInTheDocument();
  });

  it('shows a player neither stat block nor appearances', async () => {
    setUp('/npcs/vex', [{ ...vex(), status: 'PUBLISHED', viewerCanEdit: false }], { overrides: player });

    expect(await screen.findByRole('complementary', { name: 'Details' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Appears in' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Stat block' })).not.toBeInTheDocument();
  });

  it('is listed on the stat block that the NPC uses', async () => {
    setUp(
      '/statblocks/guard',
      [person('vex', 'Captain Vex', { npc: { ...emptyNpc, statblock: statblockChoice('guard') } })],
      { overrides: { statblocks } },
    );

    const usage = await screen.findByRole('region', { name: 'Used by' });
    expect(await within(usage).findByRole('link', { name: 'Captain Vex' })).toHaveAttribute(
      'href',
      `${campaign}/npcs/vex`,
    );
  });
});

describe('NPC commands', () => {
  it('opens the area and creates an NPC in it', async () => {
    const { user, router } = setUp('/npcs', [vex()]);
    await npcItems();

    await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('npc');
    expect(await within(bar).findByRole('option', { name: /Go to NPCs/ })).toBeInTheDocument();
    await user.click(within(bar).getByRole('option', { name: /New NPC/ }));
    await user.keyboard('Mother Fog{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe(`${campaign}/npcs/new-npc`));
    await waitFor(async () => expect(await npcItems()).toHaveLength(2));
  });
});
