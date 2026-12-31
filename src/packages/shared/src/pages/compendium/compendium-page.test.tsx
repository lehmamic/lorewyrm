import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi } from '../../test/api-fixtures';
import {
  caveToad,
  compendiumQueries,
  emberDart,
  type EntryFixture,
  entryFixture,
  frostVeil,
  lockedEntry,
  rulePluginFixture,
  tideRing,
} from '../../test/compendium-fixtures';
import { deferred } from '../../test/deferred';
import { findDetails, queryDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';

const path = '/campaigns/campaign-1/compendium';

function renderCompendium(
  search = '',
  entries: EntryFixture[] = [caveToad, emberDart, frostVeil, lockedEntry],
  campaign = campaignFixture(),
) {
  return renderApp({
    path: `${path}${search}`,
    fetchGraphQL: createFixtureApi({ campaigns: [campaign], onQuery: compendiumQueries(entries) }),
  });
}

describe('CompendiumPage', () => {
  it('lists the open entries with counts per type', async () => {
    const { container } = renderCompendium();

    expect(await screen.findByRole('link', { name: 'Cave Toad' })).toHaveAttribute(
      'href',
      `${path}/entries/dnd-2024%3Amonster%3Acave-toad`,
    );
    expect(screen.getByRole('tab', { name: 'All 3' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Spells 2' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Monsters 1' })).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent('3 entries');
    expect(screen.queryByText('Deep Toad')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('leaves unlisted entries out of the list and its counts until something narrows it', async () => {
    const user = userEvent.setup();
    const plusOne = entryFixture({ id: 'dnd-2024:spell:ember-dart-1', name: 'Ember Dart +1', unlisted: true });
    renderCompendium('', [emberDart, plusOne, caveToad]);

    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ember Dart +1' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'All 2' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Spells 1' })).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Search the compendium' }), 'dart');

    expect(await screen.findByRole('link', { name: 'Ember Dart +1' })).toBeInTheDocument();
  });

  it('does not call the compendium empty when a type holds only unlisted entries', async () => {
    const hidden = entryFixture({ id: 'dnd-2024:magic-item:tide-ring-1', type: 'magic-item', unlisted: true });
    renderCompendium('?type=magic-item', [emberDart, hidden]);

    expect(await screen.findByText('These entries are not listed')).toBeInTheDocument();
    expect(screen.getByText('They appear when you search by name or choose a filter.')).toBeInTheDocument();
    expect(screen.queryByText('The compendium is empty')).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Magic items 0' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the short text under a name without growing the name of the row controls', async () => {
    const bare = { ...frostVeil, description: null };
    renderCompendium('', [{ ...emberDart, summary: 'A spark.' }, caveToad, bare]);

    const rowOf = async (name: string) => (await screen.findByRole('link', { name })).closest('tr')!;
    expect(within(await rowOf('Ember Dart')).getByText('A spark.')).toBeInTheDocument();
    expect(within(await rowOf('Ember Dart')).queryByText(/You hurl/)).not.toBeInTheDocument();
    expect(within(await rowOf('Cave Toad')).getByText(/The toad bites/)).toBeInTheDocument();
    expect((await rowOf('Frost Veil')).querySelector('p')).toBeNull();
    expect(screen.getByRole('button', { name: 'Peek at Ember Dart' })).toBeInTheDocument();
  });

  it('names the rarity of an entry in the list and on its page', async () => {
    const user = userEvent.setup();
    const { container } = renderCompendium('', [caveToad, tideRing]);

    const row = (await screen.findByRole('link', { name: 'Tide Ring' })).closest('tr')!;
    expect(within(row).getByText('Rare')).toBeInTheDocument();
    expect(within(screen.getByRole('link', { name: 'Cave Toad' }).closest('tr')!).queryByText('Rare')).toBeNull();
    await expectNoAxeViolations(container);

    await user.click(within(row).getByRole('link', { name: 'Tide Ring' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Tide Ring' })).toBeInTheDocument();
    expect(await screen.findByText('Rare')).toBeInTheDocument();
  });

  it('keeps type, filter and search in the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderCompendium();

    await user.click(await screen.findByRole('tab', { name: 'Spells 2' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Cave Toad' })).not.toBeInTheDocument());
    await user.click(await screen.findByRole('button', { name: 'School' }));
    await user.click(await screen.findByRole('option', { name: /Evocation/ }));

    await waitFor(() => expect(screen.queryByRole('link', { name: 'Frost Veil' })).not.toBeInTheDocument());
    expect(router.state.location.search).toBe('?type=spell&f.school=Evocation');

    await user.type(screen.getByRole('searchbox', { name: 'Search the compendium' }), 'frost');

    expect(await screen.findByText('No entries found')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?type=spell&f.school=Evocation&q=frost');

    await user.click(screen.getByRole('button', { name: 'Reset the search' }));

    expect(await screen.findByRole('link', { name: 'Frost Veil' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(router.state.location.search).toBe('?type=spell');
  });

  it('restores the filters from the URL', async () => {
    renderCompendium('?type=spell&f.level=Cantrip&q=ember');

    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Frost Veil' })).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('ember');
    expect(screen.getByRole('button', { name: 'Level' })).toHaveTextContent('Cantrip');
  });

  it('ignores an unknown type, filter and page', async () => {
    renderCompendium('?type=nothing&f.level=Cantrip&page=abc');
    expect(await screen.findByRole('tab', { name: 'All 3' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('link', { name: 'Cave Toad' })).toBeInTheDocument();
  });

  it('ignores filters the type does not have', async () => {
    renderCompendium('?type=spell&f.level=Nothing&f.cr=1%2F4');

    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Frost Veil' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Print cards' })).toHaveAttribute('href', `${path}/print?type=spell`);
  });

  it('goes back through filter and type', async () => {
    const user = userEvent.setup();
    const { router } = renderCompendium();
    await user.click(await screen.findByRole('tab', { name: 'Spells 2' }));
    await user.click(await screen.findByRole('button', { name: 'School' }));
    await user.click(await screen.findByRole('option', { name: /Evocation/ }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Frost Veil' })).not.toBeInTheDocument());

    await act(() => router.navigate(-1));
    expect(await screen.findByRole('link', { name: 'Frost Veil' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?type=spell');

    await act(() => router.navigate(-1));
    expect(await screen.findByRole('link', { name: 'Cave Toad' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'All 3' })).toHaveAttribute('aria-selected', 'true');
  });

  it('stays on the type after going back when the tab left gets the focus again', async () => {
    const user = userEvent.setup();
    const { router } = renderCompendium();
    await user.click(await screen.findByRole('tab', { name: 'Spells 2' }));
    await act(() => router.navigate(-1));

    const left = screen.getByRole('tab', { name: 'Spells 2' });
    act(() => left.blur());
    act(() => left.focus());

    expect(router.state.location.search).toBe('');
    expect(screen.getByRole('tab', { name: 'All 3' })).toHaveAttribute('aria-selected', 'true');
  });

  it('has the books as a tab of their own address and keeps the focus on the tab', async () => {
    const user = userEvent.setup();
    const { container, router } = renderCompendium('?type=spell&q=frost');

    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['All3', 'Books', 'Monsters1', 'Spells2']);
    const books = screen.getByRole('tab', { name: 'Books' });
    await user.click(books);

    expect(await screen.findByText('No books to read')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: `${path}/books`, search: '' });
    expect(screen.getByRole('tabpanel', { name: 'Books' })).toBeInTheDocument();
    expect(books).toHaveAttribute('aria-selected', 'true');
    expect(books).toHaveFocus();
    expect(screen.getByRole('heading', { level: 1, name: 'Compendium' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    const spells = screen.getByRole('tab', { name: 'Spells 2' });
    await user.click(spells);

    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: path, search: '?type=spell' });
    expect(spells).toHaveFocus();
    expect(screen.queryByText('No books to read')).not.toBeInTheDocument();

    await act(() => router.navigate(-1));
    expect(await screen.findByText('No books to read')).toBeInTheDocument();
    await act(() => router.navigate(-1));
    expect(await screen.findByRole('link', { name: 'Frost Veil' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search the compendium' })).toHaveValue('frost');
  });

  it('takes an unsent search for an entry not along to the books', async () => {
    const user = userEvent.setup();
    const { router } = renderCompendium();

    await user.type(await screen.findByRole('searchbox', { name: 'Search the compendium' }), 'fr');
    await user.click(screen.getByRole('tab', { name: 'Books' }));
    expect(await screen.findByText('No books to read')).toBeInTheDocument();
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));

    expect(router.state.location).toMatchObject({ pathname: `${path}/books`, search: '' });
  });

  it('has the tab with the books also without entries', async () => {
    renderCompendium('/books', []);

    expect(await screen.findByRole('tab', { name: 'Books' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('No books to read')).toBeInTheDocument();
  });

  it('restores the loaded pages from the URL', async () => {
    const many = Array.from({ length: 180 }, (_, index) =>
      entryFixture({ id: `dnd-2024:spell:s-${index}`, name: `Spell ${index}` }),
    );
    renderCompendium('?page=3', many);

    expect(await screen.findByText('150 of 180 entries')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Spell 149' })).toBeInTheDocument();
  });

  it('opens the peek from a row and the page from the name', async () => {
    const user = userEvent.setup();
    const { router } = renderCompendium();

    await user.click(await screen.findByRole('button', { name: 'Peek at Frost Veil' }));
    const peek = await findDetails('Frost Veil');
    expect(within(peek).getByText('Concentration')).toBeInTheDocument();
    await user.click(within(peek).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());

    await user.click(screen.getByRole('cell', { name: 'Monster' }));
    await user.click(within(await findDetails('Cave Toad')).getByRole('link', { name: 'Open' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Cave Toad' })).toBeInTheDocument();
    expect(router.state.location.pathname).toContain('/entries/');
    expect(queryDetails()).not.toBeInTheDocument();
  });

  it('opens the entry in the panel again on the way back', async () => {
    const user = userEvent.setup();
    const { router } = renderCompendium();

    await user.click(await screen.findByRole('button', { name: 'Peek at Frost Veil' }));
    await user.click(within(await findDetails('Frost Veil')).getByRole('link', { name: 'Open' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Frost Veil' })).toBeInTheDocument();
    await act(() => router.navigate(-1));

    expect(await screen.findByRole('button', { name: 'Peek at Frost Veil' })).toBeInTheDocument();
    expect(await findDetails('Frost Veil')).toBeInTheDocument();
  });

  it('loads more entries', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 60 }, (_, index) =>
      entryFixture({ id: `dnd-2024:spell:s-${index}`, name: `Spell ${index}` }),
    );
    const { router } = renderCompendium('', many);

    expect(await screen.findByText('50 of 60 entries')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Load more' }));

    expect(await screen.findByRole('link', { name: 'Spell 59' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
  });

  it('heads the groups of a type once across loaded pages, with the facts of each entry', async () => {
    const user = userEvent.setup();
    const view = JSON.stringify({
      groups: [
        { id: 'throwing', label: { en: 'Throwing tools' }, tags: ['throwing'] },
        { id: 'hand', label: { en: 'Hand tools' }, tags: ['hand'] },
      ],
      facts: [
        { id: 'heft', label: { en: 'Heft' }, path: 'heft' },
        { id: 'reach', label: { en: 'Reach' }, path: 'range' },
      ],
    });
    const tool = (index: number) =>
      entryFixture({
        id: `demo:tool:${index}`,
        type: 'tool',
        name: `Tool ${index}`,
        view,
        tags: index < 30 ? ['throwing'] : index < 55 ? ['hand'] : [],
        data: JSON.stringify({ heft: index, range: 'near' }),
        facets: [
          { __typename: 'EntryFacet', key: 'range', label: 'Reach', values: ['Near the hand'] },
          { __typename: 'EntryFacet', key: 'make', label: 'Make', values: ['Iron'] },
        ],
      });
    const { container } = renderCompendium(
      '?type=tool',
      Array.from({ length: 60 }, (_, index) => tool(index)),
    );
    const headings = () =>
      screen
        .getAllByRole('rowheader')
        .filter((header) => header.getAttribute('scope') === 'rowgroup')
        .map((header) => header.textContent);

    expect(await screen.findByRole('link', { name: 'Tool 3' })).toBeInTheDocument();
    expect(headings()).toEqual(['Throwing tools', 'Hand tools']);
    expect(screen.getByRole('link', { name: 'Tool 3' }).closest('tr')).toHaveTextContent(
      'Heft: 3 \u00b7 Near the hand \u00b7 Iron',
    );
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Load more' }));

    expect(await screen.findByRole('link', { name: 'Tool 59' })).toBeInTheDocument();
    expect(headings()).toEqual(['Throwing tools', 'Hand tools', 'Other']);
  });

  it('says when a rule system has no content', async () => {
    renderCompendium('', []);

    expect(await screen.findByText('The compendium is empty')).toBeInTheDocument();
  });

  it('is linked from the campaign for players', async () => {
    renderApp({
      path: '/campaigns/campaign-1',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture({ viewerRole: 'PLAYER', viewerCanEdit: false })] }),
    });

    const main = await screen.findByRole('main');
    expect(await within(main).findByRole('link', { name: 'Compendium' })).toHaveAttribute('href', path);
    const modes = await screen.findByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'Compendium' })).toHaveAttribute('href', path);
  });
});

describe('CompendiumEntryPage', () => {
  it('shows an entry', async () => {
    const { container } = renderCompendium('/entries/dnd-2024%3Amonster%3Acave-toad');

    expect(await screen.findByRole('heading', { level: 1, name: 'Cave Toad' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Abilities' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows the measures of an entry in the units of the user', async () => {
    window.localStorage.setItem('dm-tool-measurement-system', 'metric');
    renderCompendium('/entries/dnd-2024%3Amonster%3Acave-toad', [
      { ...caveToad, description: `${caveToad.description}\n\n***Croak.*** A 60-foot Cone, 1,000 pounds.` },
    ]);

    expect(await screen.findByText(/Darkvision 18 m/)).toBeInTheDocument();
    expect(screen.getByText(/An 18-meter Cone, 500 kilograms\./)).toBeInTheDocument();
  });

  it('puts the rolls of an entry in a second column', async () => {
    const spell = renderCompendium('/entries/dnd-2024%3Aspell%3Aember-dart');
    expect(await screen.findByRole('heading', { name: 'Rolls' })).toBeInTheDocument();
    expect(spell.container.querySelector('[data-side="rolls"]')).toBeInTheDocument();
  });

  it('puts the facts of an entry without picture and rolls in the second column', async () => {
    const { container } = renderCompendium('/entries/dnd-2024%3Amonster%3Acave-toad');
    expect(await screen.findByRole('heading', { level: 1, name: 'Cave Toad' })).toBeInTheDocument();

    expect(container.querySelector('[data-side="facts"]')).toBeInTheDocument();
    for (const fact of ['AC', 'Initiative', 'HP', 'Senses']) {
      expect(screen.getAllByRole('term').filter((term) => term.textContent === fact)).toHaveLength(1);
    }
    expect(screen.getByText(/The toad bites/)).toBeInTheDocument();
  });

  it('links the facts of a creature in the second column', async () => {
    const darkvision = {
      __typename: 'CompendiumLinkTarget',
      entryId: 'dnd-2024:rule:darkvision',
      replacedIds: [],
      type: 'rule',
      name: 'Dunkelsicht',
      texts: [
        { language: 'de', name: 'Dunkelsicht', wordForms: [], listForms: [] },
        { language: 'en', name: 'Darkvision', wordForms: [], listForms: [] },
      ],
    };
    renderCompendium(
      '/entries/dnd-2024%3Amonster%3Acave-toad',
      [caveToad],
      campaignFixture({ rulePlugin: rulePluginFixture, compendiumLinkTargets: [darkvision] }),
    );

    expect((await screen.findByRole('link', { name: 'Darkvision' })).closest('dd')).toHaveTextContent(
      'Darkvision 60 ft.',
    );
  });

  it.each([
    ['facts', { facets: [] }],
    ['text', { description: null }],
  ])('keeps one column for an entry without %s', async (_missing, overrides) => {
    const entry = entryFixture({
      id: 'dnd-2024:rule:resting',
      type: 'rule',
      name: 'Resting',
      data: null,
      ...overrides,
    });
    const { container } = renderCompendium('/entries/dnd-2024%3Arule%3Aresting', [entry]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Resting' })).toBeInTheDocument();
    expect(container.querySelector('[data-side]')).not.toBeInTheDocument();
  });

  it('shows only the name of a locked entry', async () => {
    renderCompendium('/entries/dnd-2024%3Amonster%3Adeep-toad');

    expect(await screen.findByRole('heading', { level: 1, name: 'Deep Toad' })).toBeInTheDocument();
    expect(screen.getByText('This entry is locked')).toBeInTheDocument();
  });

  it('tells an administrator that locked books are not searched', async () => {
    renderApp({
      path: `${path}?q=nothing`,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        isAdministrator: true,
        onQuery: compendiumQueries([caveToad]),
      }),
    });

    await screen.findByRole('link', { name: 'Administration' });
    await screen.findByRole('button', { name: 'Reset the search' });
    // Why: the empty state learns about the administrator in an effect after its first paint.
    await act(() => Promise.resolve());
    expect(
      screen.getByText(
        'Try another search or fewer filters. Books that are not unlocked in this campaign are not searched.',
      ),
    ).toBeInTheDocument();
  });

  it('shows not found for an unknown entry', async () => {
    renderCompendium('/entries/dnd-2024%3Aspell%3Anothing');

    expect(await screen.findByRole('link', { name: 'Back to the compendium' })).toBeInTheDocument();
  });
});

describe('CompendiumPage without a campaign', () => {
  function renderFull(search = '') {
    return renderApp({
      path: `/compendium${search}`,
      fetchGraphQL: createFixtureApi({
        isAdministrator: true,
        onQuery: compendiumQueries([caveToad, emberDart, frostVeil]),
      }),
    });
  }

  it('lists everything of the rule system and links to the entries', async () => {
    const { container, fetchGraphQL } = renderFull();

    expect(await screen.findByRole('link', { name: 'Cave Toad' })).toHaveAttribute(
      'href',
      '/compendium/entries/dnd-2024%3Amonster%3Acave-toad',
    );
    expect(screen.getByRole('combobox', { name: 'Rule system' })).toHaveTextContent('D&D 2024');
    expect(screen.getByRole('tab', { name: 'Books' })).toBeInTheDocument();
    expect(fetchGraphQL).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: expect.objectContaining({ campaignId: null, systemId: 'dnd-2024' }) as unknown,
      }),
    );
    await expectNoAxeViolations(container);
  });

  it('does not name locked books to an administrator', async () => {
    renderFull('?q=nothing');

    expect(await screen.findByText('Try another search or fewer filters.')).toBeInTheDocument();
  });

  it('shows the free rules to a person without a campaign', async () => {
    const user = userEvent.setup();
    const { container } = renderApp({
      path: '/compendium',
      fetchGraphQL: createFixtureApi({ campaigns: [], onQuery: compendiumQueries([caveToad, emberDart]) }),
    });

    expect(await screen.findByRole('link', { name: 'Cave Toad' })).toBeInTheDocument();
    expect(screen.getByText(/^The free rules of every rule system/)).toBeInTheDocument();
    expect(screen.queryByText(/^Everything on the server/)).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Books' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.type(screen.getByRole('searchbox', { name: 'Search the compendium' }), 'nothing');

    expect(await screen.findByText(/Without a campaign only the free rules are searched/)).toBeInTheDocument();
  });

  it.each([
    { kind: 'srd', links: 1 },
    { kind: 'book', links: 0 },
  ])('links a peek without a campaign to $links page(s) for a source of the kind $kind', async ({ kind, links }) => {
    const user = userEvent.setup();
    const sources = [{ __typename: 'CompendiumEntrySource', source: 'sample', kind, page: null }];
    renderApp({
      path: '/compendium',
      fetchGraphQL: createFixtureApi({
        campaigns: [],
        onQuery: compendiumQueries([entryFixture({ ...caveToad, sources })]),
      }),
    });

    await user.click(await screen.findByRole('button', { name: 'Peek at Cave Toad' }));

    const peek = within(await findDetails('Cave Toad'));
    expect(peek.queryAllByRole('link', { name: 'Open' })).toHaveLength(links);
  });

  it('keeps the rule system when the search is reset', async () => {
    const user = userEvent.setup();
    const { router } = renderFull('?system=dnd-2024&type=spell&q=nothing');

    await user.click(await screen.findByRole('button', { name: 'Reset the search' }));

    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?system=dnd-2024&type=spell');
  });

  it('chooses another rule system, clears the filters and goes back', async () => {
    const user = userEvent.setup();
    const systems = [
      ['dnd-2024', 'D&D 2024'],
      ['other', 'Other rules'],
    ].map(([id, name]) => ({ __typename: 'RuleSystem', id, name, status: 'ACTIVE', officialSettings: [] }));
    const queries = compendiumQueries([caveToad, emberDart, frostVeil]);
    const { router } = renderApp({
      path: '/compendium?system=nothing&type=spell',
      fetchGraphQL: createFixtureApi({
        isAdministrator: true,
        onQuery: (name, variables) => ({ ...queries(name, variables), ruleSystems: systems }),
      }),
    });
    const select = await screen.findByRole('combobox', { name: 'Rule system' });
    expect(select).toHaveTextContent('D&D 2024');

    await user.click(select);
    await user.click(await screen.findByRole('option', { name: 'Other rules' }));
    expect(router.state.location.search).toBe('?system=other');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Rule system' })).toHaveTextContent('Other rules'));

    await user.click(await screen.findByRole('tab', { name: 'Books' }));
    expect(await screen.findByText('No book with text imported')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/compendium/books', search: '?system=other' });
    await user.click(screen.getByRole('tab', { name: 'Spells 2' }));
    expect(await screen.findByRole('link', { name: 'Ember Dart' })).toBeInTheDocument();
    expect(router.state.location).toMatchObject({ pathname: '/compendium', search: '?system=other&type=spell' });

    await act(() => router.navigate(-3));
    expect(router.state.location.search).toBe('?system=nothing&type=spell');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Rule system' })).toHaveTextContent('D&D 2024'));
  });

  it('opens the page of an entry from the peek', async () => {
    const user = userEvent.setup();
    const { router } = renderFull();

    await user.click(await screen.findByRole('button', { name: 'Peek at Frost Veil' }));
    await user.click(within(await findDetails('Frost Veil')).getByRole('link', { name: 'Open' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Frost Veil' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/compendium/entries/dnd-2024%3Aspell%3Afrost-veil');
  });

  it('keeps the loaded pages in a refresh, also beyond one request, and never shows fewer rows', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 300 }, (_, index) =>
      entryFixture({ id: `dnd-2024:spell:s-${index}`, name: `Spell ${index}` }),
    );
    const { router, fetchGraphQL } = renderCompendium('?page=5', many);
    expect(await screen.findByText('250 of 300 entries')).toBeInTheDocument();
    many[0].name = 'Changed first';
    many[249].name = 'Changed last';
    vi.mocked(fetchGraphQL).mockClear();
    let fewest = Infinity;
    const observer = new MutationObserver(() => {
      fewest = Math.min(fewest, document.querySelectorAll('tbody tr').length);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    // A search by role takes a second for so many rows and holds up the refresh, so wait for the text
    await screen.findByText('Changed last');
    observer.disconnect();
    expect(screen.getByRole('link', { name: 'Changed last' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Changed first' })).toBeInTheDocument();
    expect(screen.getByText('250 of 300 entries')).toBeInTheDocument();
    expect(fewest).toBe(250);
    expect(router.state.location.search).toBe('?page=5');
    const pages = vi
      .mocked(fetchGraphQL)
      .mock.calls.filter(([{ query }]) => query.includes('query compendiumPagePaginationQuery'))
      .map(([{ variables }]) => variables.count);
    expect(pages).toEqual([200, 50]);
  }, 20_000);

  it('keeps the rows of a page that was loaded during a refresh', async () => {
    const user = userEvent.setup();
    const many = Array.from({ length: 150 }, (_, index) =>
      entryFixture({ id: `dnd-2024:spell:s-${index}`, name: `Spell ${index}` }),
    );
    const api = createFixtureApi({ campaigns: [campaignFixture()], onQuery: compendiumQueries(many) });
    const held = deferred<void>();
    const counts: unknown[] = [];
    let isHolding = false;
    const fetchGraphQL: typeof api = vi.fn(async (request) => {
      const answer = await api(request);
      if (isHolding && request.query.includes('query compendiumPagePaginationQuery') && !request.variables.cursor) {
        counts.push(request.variables.count);
        await held.promise;
      }
      return answer;
    });
    renderApp({ path, fetchGraphQL });
    expect(await screen.findByText('50 of 150 entries')).toBeInTheDocument();
    isHolding = true;
    many[0].name = 'Changed first';

    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(counts).toEqual([50]));
    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('100 of 150 entries')).toBeInTheDocument();
    let fewest = Infinity;
    const observer = new MutationObserver(() => {
      fewest = Math.min(fewest, document.querySelectorAll('tbody tr').length);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    held.resolve();

    // A search by role takes a second for so many rows and holds up the refresh, so wait for the text
    await screen.findByText('Changed first');
    observer.disconnect();
    expect(screen.getByRole('link', { name: 'Changed first' })).toBeInTheDocument();
    expect(fewest).toBe(100);
    expect(counts).toEqual([50, 100]);
    expect(screen.getByText('100 of 150 entries')).toBeInTheDocument();
  }, 20_000);
});
