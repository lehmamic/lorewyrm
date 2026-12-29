import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { AppCommandEffect, AppCommandSection } from '../app-commands/app-command';
import { useRegisterAppCommands } from '../app-commands/app-commands-context';
import { FailureKind, MutationError } from '../relay/failure';
import {
  articleFixture,
  campaignFixture,
  characterFixture,
  compendiumEntryFixture,
  createFixtureApi,
  encounterFixture,
  type FixtureApiOptions,
  ruleSystemsFixture,
  sessionFixture,
  statblockFixture,
  worldFixture,
} from '../test/api-fixtures';
import { findDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';

const content: FixtureApiOptions = {
  worlds: [worldFixture()],
  campaigns: [campaignFixture(), campaignFixture({ id: 'campaign-2', name: 'Shadows of Sharn', viewerRole: 'PLAYER' })],
  articles: [articleFixture(), articleFixture({ id: 'article-2', name: 'Captain Vex', isCampaignArticle: true })],
  compendium: [
    compendiumEntryFixture(),
    compendiumEntryFixture({ id: 'monster:bandit-lord', name: 'Bandit Lord', restricted: true }),
  ],
};

async function openBar(options: Parameters<typeof renderApp>[0] = {}, shortcut = '{Control>}p{/Control}') {
  const user = userEvent.setup();
  const app = renderApp({ fetchGraphQL: createFixtureApi(content), ...options });
  await screen.findByRole('button', { name: 'Search and commands' });
  await user.keyboard(shortcut);
  const bar = await screen.findByRole('dialog', { name: 'Command bar' });

  return { ...app, user, bar };
}

const option = (name: string | RegExp) => screen.findByRole('option', { name });
const groupNames = () => [...document.querySelectorAll('[cmdk-group-heading]')].map((heading) => heading.textContent);

describe('CommandBar', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens and closes with the shortcut and stops the print dialog', async () => {
    const { user } = await openBar();
    const event = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, cancelable: true, bubbles: true });

    act(() => void window.dispatchEvent(event));

    expect(event.defaultPrevented).toBe(true);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Search and commands' }));
    expect(await screen.findByRole('dialog', { name: 'Command bar' })).toBeInTheDocument();
  });

  it('listens to the command key on a Mac and leaves Ctrl P alone', async () => {
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel');
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole('button', { name: 'Search and commands' });

    await user.keyboard('{Control>}p{/Control}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.keyboard('{Meta>}p{/Meta}');
    expect(await screen.findByRole('dialog', { name: 'Command bar' })).toBeInTheDocument();
  });

  it('opens with the commands and from a focused input', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/worlds/new', fetchGraphQL: createFixtureApi(content) });
    const name = await screen.findByRole('textbox', { name: /^Name/ });
    await user.click(name);

    await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');

    expect(await screen.findByRole('combobox')).toHaveValue('>');
    expect(groupNames()).toEqual([
      expect.stringMatching(/^Go to · 5 of \d+$/),
      'New',
      'Appearance',
      'On this page',
      'App',
    ]);
    for (const group of screen.getAllByRole('group')) {
      expect(within(group).getAllByRole('option').length).toBeLessThanOrEqual(5);
    }

    await user.keyboard('{Escape}');
    await waitFor(() => expect(name).toHaveFocus());
  });

  it('lists the areas and the new entries in the order of the navigation', async () => {
    const { user } = await openBar();

    await user.keyboard('>');
    await option('Go to dashboard');
    const optionsOf = (group: string) =>
      within(screen.getByRole('group', { name: new RegExp(`^${group}( ·|$)`) }))
        .getAllByRole('option')
        .map((entry) => entry.textContent);

    expect(optionsOf('Go to').slice(0, 4)).toEqual([
      'Go to dashboard',
      'Go to worlds',
      'Go to campaigns',
      'Go to my characters',
    ]);
    expect(optionsOf('New').slice(0, 3)).toEqual(['New world', 'New campaign', 'New character']);
  });

  it('finds and opens a world article', async () => {
    const { user, router } = await openBar();

    await user.keyboard('prt lan');
    const hit = await option(/Port Lantern/);
    expect([...hit.querySelectorAll('mark')].map((mark) => mark.textContent).join('')).toBe('PrtLan');
    await waitFor(() => expect(hit).toHaveAttribute('aria-selected', 'true'));
    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/worlds/world-1/wiki/article-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('limits @ to world and campaign content and opens a campaign article', async () => {
    const { user, router } = await openBar();

    await user.keyboard('@');
    await option(/Port Lantern/);
    expect(groupNames()).toEqual(['World', 'Campaign content']);

    await user.keyboard('vex');
    await user.click((await screen.findAllByRole('option', { name: /Captain Vex/ }))[0]);

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/articles/article-2'));
  });

  it('finds and opens a stat block of a campaign', async () => {
    const { user, router } = await openBar({
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture({ statblocks: [statblockFixture()] })] }),
    });

    await user.keyboard('@harbour');
    await user.click(await option(/Harbour Guard/));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/statblocks/statblock-1'));
  });

  it('finds and opens an encounter without asking for ratings', async () => {
    const fetchGraphQL = createFixtureApi({ campaigns: [campaignFixture({ encounters: [encounterFixture()] })] });
    const { user, router } = await openBar({ fetchGraphQL });

    await user.keyboard('@ambush');
    const found = await option(/Ambush at the docks/);
    expect(fetchGraphQL.mock.calls.some(([{ query }]) => /\brating\b/.test(query))).toBe(false);
    await user.click(found);

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/encounters/encounter-1'));
  });

  it.each([
    ['>new sess', 'New session', 'sessions'],
    ['>new art', 'New article', 'articles'],
    ['>new npc', 'New NPC', 'npcs'],
    ['>new enc', 'New encounter', 'encounters'],
    ['>new stat', 'New stat block', 'statblocks'],
  ])('opens the empty form on %s and creates nothing', async (text, title, area) => {
    const onMutation = vi.fn();
    const { user, router } = await openBar({
      path: '/campaigns/campaign-1',
      fetchGraphQL: createFixtureApi({ ...content, onMutation }),
    });

    await user.keyboard(text);
    await option(title);
    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe(`/campaigns/campaign-1/${area}/new`));
    expect(onMutation).not.toHaveBeenCalled();
  });

  it('loads the content once per opening and not before', async () => {
    const fetchGraphQL = createFixtureApi(content);
    const loads = () => fetchGraphQL.mock.calls.filter(([{ query }]) => query.includes('loadCommandContentQuery'));
    const user = userEvent.setup();
    renderApp({ fetchGraphQL });
    await screen.findByRole('heading', { level: 1 });
    expect(loads()).toHaveLength(0);

    await user.keyboard('{Control>}p{/Control}port');
    await option(/Port Lantern/);

    expect(loads()).toHaveLength(1);
  });

  it('adds the wiki of a world that only a campaign gives access to', async () => {
    const { user } = await openBar({
      fetchGraphQL: vi.fn(async (request) => {
        const response = await createFixtureApi(content)(request);
        return request.query.includes('loadCommandContentQuery')
          ? ({ data: { ...(response as { data: object }).data, myWorlds: [] } } as never)
          : response;
      }),
    });

    await user.keyboard('port');

    expect(await option(/Port Lantern/)).toBeInTheDocument();
  });

  it('switches the campaign in pick mode and steps back with Escape and Backspace', async () => {
    const { user, router } = await openBar();

    await user.keyboard('>switch camp');
    await user.click(await option('Switch campaign…'));
    expect(await screen.findByRole('dialog', { name: 'Switch campaign' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(await screen.findByRole('dialog', { name: 'Command bar' })).toBeInTheDocument();

    await user.keyboard('>switch camp{Enter}');
    expect(await screen.findByRole('dialog', { name: 'Switch campaign' })).toBeInTheDocument();
    await user.keyboard('{Backspace}');
    expect(await screen.findByRole('dialog', { name: 'Command bar' })).toBeInTheDocument();

    await user.keyboard('>switch camp{Enter}');
    act(() => screen.getByRole('button', { name: 'Back to the search' }).focus());
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: 'Command bar' })).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveFocus();

    await user.keyboard('>switch camp{Enter}sharn');
    expect(await option(/Shadows of Sharn/)).toHaveAccessibleName('Shadows of Sharn Aerthos · Player');
    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-2'));
  });

  it('switches theme and language', async () => {
    const { user } = await openBar();

    await user.keyboard('>theme light');
    await option('Theme: Light');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));

    await user.keyboard('{Control>}p{/Control}>deutsch');
    await option('Language: Deutsch');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('button', { name: 'Suche und Befehle' })).toBeInTheDocument();
  });

  it('asks for a text and keeps it when the command fails', async () => {
    let fails = true;
    const run = vi.fn((_parameters: Readonly<Record<string, string>>) =>
      fails
        ? Promise.reject(new MutationError({ kind: FailureKind.Refused, message: 'Name is taken' }, 'Name is taken'))
        : Promise.resolve(),
    );
    function NamingCommand() {
      useRegisterAppCommands(
        useMemo(
          () => [
            {
              id: 'test.name',
              title: 'Name the harbour',
              section: AppCommandSection.Page,
              effect: AppCommandEffect.Change,
              icon: null,
              parameters: {
                type: 'object' as const,
                properties: { name: { type: 'string' as const, title: 'Name', minLength: 1 } },
                required: ['name'],
              },
              isAvailable: true,
              run,
            },
          ],
          [],
        ),
      );
      return null;
    }
    const { user } = await openBar({ shellExtension: <NamingCommand /> });

    await user.keyboard('>name the');
    await option('Name the harbour…');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: 'Name the harbour' })).toBeInTheDocument();
    await user.keyboard('Harbour{Enter}');

    expect(await screen.findByText('Name is taken')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('Harbour');

    fails = false;
    await user.keyboard('{Enter}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(run.mock.calls.map(([parameters]) => parameters)).toEqual([{ name: 'Harbour' }, { name: 'Harbour' }]);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('Harbour');
  });

  it.each([
    ['/', content],
    [
      '/campaigns/campaign-1',
      { ...content, campaigns: [campaignFixture({ viewerCanEdit: false, viewerRole: 'PLAYER' })] },
    ],
  ])('offers no new article on %s without the right to write', async (path, options) => {
    const { user } = await openBar({ path, fetchGraphQL: createFixtureApi(options) });

    await user.keyboard('>new');

    expect(await option('New campaign')).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /New article/ })).not.toBeInTheDocument();
  });

  it('finds an unlocked compendium entry with # and shows it', async () => {
    const { user } = await openBar();

    await user.keyboard('#b');
    expect(screen.getAllByText('Type at least 2 letters to search.')[0]).toBeInTheDocument();
    await user.keyboard('andit');
    expect(await option(/^Bandit/)).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Bandit Lord/ })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');

    const entry = await findDetails('Bandit');
    expect(entry).toHaveTextContent('Source: SRD 5.2, page 344');
    expect(within(entry).getByText('rough')).toBeInTheDocument();
    await expectNoAxeViolations(entry);
  });

  it.each([
    ['/campaigns/campaign-1', 'campaign-1'],
    ['/', null],
  ])('searches and shows compendium entries on %s with the campaign %s', async (path, campaignId) => {
    const fetchGraphQL = createFixtureApi(content);
    const { user } = await openBar({ path, fetchGraphQL });
    const campaignsOf = (name: string) =>
      fetchGraphQL.mock.calls
        .filter(([{ query }]) => query.includes(name))
        .map(([{ variables }]) => variables.campaignId);

    await user.keyboard('#bandit');
    await user.click(await option(/^Bandit/));
    await screen.findByText('rough');

    expect(campaignsOf('query findCompendiumEntriesQuery')).toEqual([campaignId]);
    expect(campaignsOf('query compendiumPeekQuery')).toEqual([campaignId]);
  });

  it('opens the compendium, the books and a found entry of the active campaign', async () => {
    const { user, router } = await openBar({ path: '/campaigns/campaign-1' });

    await user.keyboard('>go to compendium');
    await option('Go to compendium');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/compendium'));

    await user.keyboard('{Control>}p{/Control}>go to books');
    await option('Go to books');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/compendium/books'));

    await user.keyboard('{Control>}p{/Control}#bandit');
    await user.click(await option(/^Bandit/));
    const entry = await findDetails('Bandit');
    await user.click(within(entry).getByRole('link', { name: 'Open' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/campaigns/campaign-1/compendium/entries/monster%3Abandit'),
    );
  });

  it('opens a readable book of the active campaign', async () => {
    const book = { __typename: 'ReadableBook', bookId: 'dnd-2024:tides', name: 'Tome of Tides' };
    const fetchGraphQL = createFixtureApi({
      ...content,
      onQuery: (name) => (name === 'loadReadableBooksQuery' ? { readableBooks: [book] } : {}),
    });
    const { user, router } = await openBar({ path: '/campaigns/campaign-1', fetchGraphQL });

    await user.keyboard('#tides');
    await user.click(await option(/^Tome of Tides/));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/campaigns/campaign-1/compendium/books/dnd-2024%3Atides'),
    );
  });

  it('opens a book and the admin area for administrators without a campaign', async () => {
    const book = { __typename: 'ReadableBook', bookId: 'dnd-2024:tides', name: 'Tome of Tides' };
    const fetchGraphQL = createFixtureApi({
      ...content,
      isAdministrator: true,
      onQuery: (name) => (name === 'loadReadableBooksQuery' ? { readableBooks: [book] } : {}),
    });
    const { user, router } = await openBar({ fetchGraphQL });

    await user.keyboard('#tides');
    await user.click(await option(/^Tome of Tides/));
    await waitFor(() => expect(router.state.location.pathname).toBe('/compendium/books/dnd-2024%3Atides'));

    await user.keyboard('{Control>}p{/Control}>go to the compendium of');
    await option('Go to the compendium of all rule systems');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/compendium'));

    await user.keyboard('{Control>}p{/Control}>go to administration');
    await option('Go to administration');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/books'));
  });

  it('opens a book of the free rules without a campaign and without a role', async () => {
    const book = { __typename: 'ReadableBook', bookId: 'dnd-2024:tides', name: 'Tome of Tides' };
    const fetchGraphQL = createFixtureApi({
      ...content,
      campaigns: [],
      onQuery: (name) => (name === 'loadReadableBooksQuery' ? { readableBooks: [book] } : {}),
    });
    const { user, router } = await openBar({ fetchGraphQL });

    await user.keyboard('#tides');
    await user.click(await option(/^Tome of Tides/));

    await waitFor(() => expect(router.state.location.pathname).toBe('/compendium/books/dnd-2024%3Atides'));
  });

  it('opens the compendium of all rule systems for everyone', async () => {
    const { user, router } = await openBar({ fetchGraphQL: createFixtureApi({ ...content, campaigns: [] }) });

    await user.keyboard('>go to the compendium of');
    await option('Go to the compendium of all rule systems');
    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/compendium'));
  });

  it('offers no administration to others', async () => {
    const { user } = await openBar();

    await user.keyboard('>go to administration');

    expect(screen.queryByRole('option', { name: 'Go to administration' })).not.toBeInTheDocument();
  });

  it('finds nothing of a locked entry', async () => {
    const { user } = await openBar({ path: '/campaigns/campaign-1' });

    await user.keyboard('#bandit lord');

    expect((await screen.findAllByText('Nothing found. Try another name.'))[0]).toBeInTheDocument();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('says how many entries were found when it shows only some', async () => {
    const bandits = Array.from({ length: 100 }, (_, index) =>
      compendiumEntryFixture({ id: `monster:bandit-${index}`, name: `Bandit ${index}` }),
    );
    const fetchGraphQL = createFixtureApi({
      ...content,
      onQuery: (name) =>
        name === 'findCompendiumEntriesQuery' ? { compendiumEntries: { totalCount: 137, nodes: bandits } } : {},
    });
    const { user } = await openBar({ fetchGraphQL });

    await user.keyboard('#bandit');

    expect(await screen.findByRole('group', { name: 'Compendium · 5 of 137' })).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(5);
    expect(screen.getByText('5 of 137 results shown')).toBeInTheDocument();
  });

  it('finds compendium entries without a campaign', async () => {
    const { user } = await openBar({ fetchGraphQL: createFixtureApi({ ...content, campaigns: [] }) });

    await user.keyboard('#bandit');

    expect(await screen.findAllByRole('option', { name: /^Bandit/ })).toHaveLength(1);
  });

  it.each([
    { isAdministrator: true, expected: ['dnd-2024', 'mausritter'] },
    { isAdministrator: false, expected: ['dnd-2024'] },
  ])(
    'searches $expected outside a campaign when isAdministrator is $isAdministrator',
    async ({ isAdministrator, expected }) => {
      const searched = new Set<unknown>();
      const fetchGraphQL = createFixtureApi({
        ...content,
        isAdministrator,
        onQuery: (name, { systemId }) => {
          if (name === 'findCompendiumEntriesQuery') {
            searched.add(systemId);
          }
          return { ruleSystems: ruleSystemsFixture.map((system) => ({ ...system, status: 'ACTIVE' })) };
        },
      });
      const { user } = await openBar({ fetchGraphQL });

      await user.keyboard('#bandit');
      await screen.findAllByRole('option', { name: /^Bandit/ });

      await waitFor(() => expect([...searched]).toEqual(expected));
    },
  );

  it('keeps the compendium entry beside the page that the bar opens', async () => {
    const { user, router } = await openBar();
    await user.keyboard('#bandit');
    await option(/^Bandit/);
    await user.keyboard('{Enter}');
    await findDetails('Bandit');

    await user.keyboard('{Control>}p{/Control}port');
    await option(/Port Lantern/);
    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/worlds/world-1/wiki/article-1'));
    expect(await screen.findByRole('complementary', { name: 'Tool: Details' })).toBeInTheDocument();
  });

  it('opens the articles and the members of the active campaign', async () => {
    const { user, router } = await openBar({ path: '/campaigns/campaign-1' });

    await user.keyboard('>campaign articles');
    await option('Go to campaign articles');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/articles'));

    await user.keyboard('{Control>}p{/Control}>campaign members');
    await option('Go to campaign members');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/members'));
  });

  it('finds an own character outside a campaign and opens it', async () => {
    const { user, router } = await openBar({
      fetchGraphQL: createFixtureApi({
        ...content,
        characters: [
          characterFixture({ name: 'Aria', currentCampaign: null }),
          characterFixture({ id: 'character-2', name: 'Ariadne', viewerIsOwner: false }),
        ],
      }),
    });

    await user.keyboard('@aria');
    const hit = await option(/Aria/);
    expect(hit).toHaveTextContent('D&D 2024');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await waitFor(() => expect(hit).toHaveAttribute('aria-selected', 'true'));
    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/characters/character-1'));
  });

  it('finds the characters of a campaign that belong to others, and an own one only once', async () => {
    const characters = [
      characterFixture({ name: 'Aria' }),
      characterFixture({ id: 'character-2', name: 'Ariadne', viewerIsOwner: false }),
    ];
    const { user, router } = await openBar({
      fetchGraphQL: createFixtureApi({ ...content, campaigns: [campaignFixture({ characters })] }),
    });

    await user.keyboard('@aria');
    await option(/Ariadne/);
    expect(screen.getAllByRole('option')).toHaveLength(2);
    await user.click(await option(/Ariadne/));

    await waitFor(() => expect(router.state.location.pathname).toBe('/characters/character-2'));
  });

  it('goes to the characters and starts a new one', async () => {
    const { user, router } = await openBar({ path: '/campaigns/campaign-1' });

    await user.keyboard('>campaign characters');
    await option('Go to campaign characters');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/characters'));

    await user.keyboard('{Control>}p{/Control}>new character');
    await option('New character');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: 'New character' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/characters');
  });

  it('opens the members of the active world', async () => {
    const { user, router } = await openBar({ path: '/worlds/world-1' });

    await user.keyboard('>world members');
    await option('Go to world members');
    await user.keyboard('{Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/worlds/world-1/members'));
  });

  it('opens the campaign articles for players, but not the planning', async () => {
    const fetchGraphQL = createFixtureApi({
      ...content,
      campaigns: [campaignFixture({ viewerCanEdit: false, viewerRole: 'PLAYER' })],
    });
    const { user } = await openBar({ path: '/campaigns/campaign-1', fetchGraphQL });
    await waitFor(() =>
      expect(fetchGraphQL.mock.calls.some(([{ query }]) => query.includes('articleCommandsQuery'))).toBe(true),
    );

    await user.keyboard('>go to campaign');
    expect(await option('Go to campaign articles')).toBeInTheDocument();

    await user.clear(screen.getByRole('combobox'));
    await user.keyboard('>planning');
    await waitFor(() =>
      expect(screen.queryByRole('option', { name: 'Go to campaign articles' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('option', { name: 'Go to planning' })).not.toBeInTheDocument();
  });

  it('keeps the selection of the user when compendium hits arrive late', async () => {
    let release: (() => void) | undefined;
    const api = createFixtureApi({
      ...content,
      articles: [articleFixture({ name: 'Old bandit camp' }), articleFixture({ id: 'a2', name: 'Old bandit hut' })],
    });
    const { user } = await openBar({
      fetchGraphQL: vi.fn(async (request) => {
        if (request.query.includes('findCompendiumEntriesQuery')) {
          await new Promise<void>((resolve) => {
            release = resolve;
          });
        }
        return api(request);
      }),
    });

    await user.keyboard('bandit');
    await option(/Old bandit camp/);
    await waitFor(() => expect(release).toBeDefined());
    await user.keyboard('{ArrowDown}');
    const [, second] = screen.getAllByRole('option');
    expect(second).toHaveAttribute('aria-selected', 'true');
    release?.();

    expect(await option(/^Bandit/)).toHaveAttribute('aria-selected', 'false');
    expect(groupNames()[0]).toBe('Compendium');
    expect(second).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the other results and a notice when a source fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const api = createFixtureApi(content);
    const { user } = await openBar({
      fetchGraphQL: vi.fn((request) =>
        request.query.includes('loadCommandContentQuery') ? Promise.reject(new Error('offline')) : api(request),
      ),
    });

    await user.keyboard('settings');

    expect(await option('Go to settings')).toBeInTheDocument();
    expect(await screen.findByText('Some results could not be loaded.')).toBeInTheDocument();
  });

  it('shows recent choices first and drops the ones that are gone', async () => {
    window.localStorage.setItem(
      'dm-tool-recent-commands:mira@example.com',
      JSON.stringify([
        { commandId: 'worldArticle.open', parameters: { worldId: 'world-1', articleId: 'gone' }, title: 'Old place' },
        { commandId: 'unknown.command', parameters: {}, title: 'Unknown' },
      ]),
    );
    const { user } = await openBar();
    await waitFor(() => expect(screen.queryByRole('option', { name: 'Old place' })).not.toBeInTheDocument());
    expect(screen.queryByRole('option')).not.toBeInTheDocument();

    await user.keyboard('port');
    await option(/Port Lantern/);
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.keyboard('{Control>}p{/Control}');

    expect(await option(/Port Lantern/)).toBeInTheDocument();
    expect(groupNames()).toEqual(['Recent']);
  });

  it('shows an empty state without any session', async () => {
    const { user } = await openBar();

    await user.keyboard('!');

    expect((await screen.findAllByText('There are no sessions yet.'))[0]).toBeInTheDocument();
  });

  it('shows the next session, finds the others and opens one', async () => {
    const sessions = [
      sessionFixture({ id: 's1', title: 'Session 3: The ruin', status: 'SCHEDULED', date: '2099-01-02T19:00:00' }),
      sessionFixture({ id: 's2', title: 'Session 4: The vault' }),
    ];
    const { user, router } = await openBar({
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture({ sessions })] }),
    });

    expect(await option(/Session 3: The ruin/)).toBeInTheDocument();
    expect(groupNames()).toEqual(['Next session']);

    await user.keyboard('!vault');
    await waitFor(() => expect(groupNames()).toEqual(['Sessions']));
    await user.click(await option(/Session 4: The vault/));

    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/s2');
  });

  it('offers no agent command without an extension', async () => {
    const { user } = await openBar();

    await user.keyboard('>agent');

    expect((await screen.findAllByText('Nothing found. Try another name.'))[0]).toBeInTheDocument();
  });

  it('ignores the shortcut during text composition', async () => {
    renderApp();
    await screen.findByRole('button', { name: 'Search and commands' });

    fireEvent.keyDown(window, { key: 'p', ctrlKey: true, isComposing: true });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    const { user } = await openBar();
    await user.keyboard('a');
    await option(/Port Lantern/);

    await expectNoAxeViolations(document.body);
  });
});
