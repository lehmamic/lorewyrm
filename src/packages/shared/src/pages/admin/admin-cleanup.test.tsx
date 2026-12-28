import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { createFixtureApi, type FixtureApiOptions } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

const counts = (overrides: Record<string, number> = {}) => ({
  characters: 0,
  statblocks: 0,
  loot: 0,
  encounters: 0,
  markdownLinks: 0,
  ...overrides,
});

const removed = (overrides: Record<string, unknown> = {}) => ({
  entryId: 'dnd-2024:item:tin-whistle' as string | null,
  packId: null as string | null,
  packIds: ['dnd-2024-curios'],
  name: 'Tin Whistle',
  removedAt: '2026-12-22T09:00:00Z',
  references: counts(),
  ...overrides,
});

const reference = (overrides: Record<string, unknown> = {}) => ({
  place: 'CHARACTER',
  kind: 'CHARACTER',
  targetId: 'character-1',
  name: 'Mira' as string | null,
  campaignId: 'campaign-1' as string | null,
  campaignName: 'The Sunken Crown' as string | null,
  worldId: 'world-1' as string | null,
  worldName: 'Aerthos' as string | null,
  category: null as string | null,
  sessionId: null as string | null,
  isDeleted: false,
  canOpen: true,
  entries: [{ entryId: 'dnd-2024:item:tin-whistle', name: 'Tin Whistle' }],
  ...overrides,
});

const detail = (references: ReturnType<typeof reference>[], overrides: Record<string, unknown> = {}) => ({
  name: 'Tin Whistle',
  entryId: 'dnd-2024:item:tin-whistle' as string | null,
  packId: null as string | null,
  removedAt: '2026-12-22T09:00:00Z',
  references,
  ...overrides,
});

function renderCleanup(
  path: string,
  {
    entries = [],
    layers = [],
    packs = [],
    references = null,
    ...options
  }: FixtureApiOptions & {
    entries?: ReturnType<typeof removed>[];
    layers?: ReturnType<typeof removed>[];
    packs?: ReturnType<typeof removed>[];
    references?: ReturnType<typeof detail> | null;
  } = {},
) {
  const fetchGraphQL = createFixtureApi({
    isAdministrator: true,
    onQuery: () => ({ removedCompendium: { entries, layers, packs }, compendiumReferences: references }),
    ...options,
  });
  const app = renderApp({ path, fetchGraphQL });

  return { ...app, fetchGraphQL, user: userEvent.setup() };
}

describe('AdminCleanup', () => {
  it('lists what is removed with the number of references per place and links to them', async () => {
    const { container } = renderCleanup('/admin/cleanup', {
      entries: [removed({ references: counts({ characters: 2, markdownLinks: 1 }) })],
      layers: [removed({ entryId: 'dnd-2024:spell:ember-dart', packId: 'dnd-2024-extra', name: 'Ember Dart' })],
      packs: [removed({ entryId: null, packId: 'dnd-2024-curios', name: 'Curios' })],
    });

    const entries = within(await screen.findByRole('table', { name: 'Removed entries' }));
    expect(entries.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Name',
      'Characters',
      'NPC stat blocks',
      'Loot',
      'Encounters',
      'Links',
    ]);
    const row = entries.getByRole('row', { name: /Tin Whistle/ });
    expect(row).toHaveTextContent('dnd-2024:item:tin-whistle · dnd-2024-curios · Removed');
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent),
    ).toEqual(['2', '0', '0', '0', '1']);
    expect(entries.getByRole('link', { name: 'Tin Whistle' })).toHaveAttribute(
      'href',
      '/admin/cleanup/entries/dnd-2024%3Aitem%3Atin-whistle',
    );
    expect(screen.getByRole('link', { name: 'Ember Dart' })).toHaveAttribute(
      'href',
      '/admin/cleanup/entries/dnd-2024%3Aspell%3Aember-dart/layers/dnd-2024-extra',
    );
    expect(screen.getByRole('link', { name: 'Curios' })).toHaveAttribute(
      'href',
      '/admin/cleanup/packs/dnd-2024-curios',
    );
    expect(screen.getByRole('link', { name: 'Clean up' })).toHaveAttribute('href', '/admin/cleanup');
    await expectNoAxeViolations(container);
  });

  it('guides through empty lists', async () => {
    renderCleanup('/admin/cleanup');

    expect(await screen.findByText('No retired pack')).toBeInTheDocument();
    expect(screen.getByText('No removed layer')).toBeInTheDocument();
    expect(screen.getByText('No removed entry')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows 50 rows of a long list and keeps in the URL how many are shown', async () => {
    const entries = Array.from({ length: 120 }, (_, index) =>
      removed({ entryId: `dnd-2024:item:${index}`, name: `Item ${index}` }),
    );
    const { user, router } = renderCleanup('/admin/cleanup', { entries });

    const table = await screen.findByRole('table', { name: 'Removed entries' });
    expect(within(table).getAllByRole('link')).toHaveLength(50);
    await user.click(screen.getByRole('button', { name: 'Show more' }));

    expect(within(table).getAllByRole('link')).toHaveLength(100);
    expect(router.state.location.search).toBe('?entries=100');
    expect(screen.getByText('100 of 120 shown')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('is only open to administrators', async () => {
    renderCleanup('/admin/cleanup', { isAdministrator: false });

    expect(await screen.findByText('Only administrators can open this area')).toBeInTheDocument();
  });
});

describe('AdminCleanupReferences', () => {
  it('shows the referencing objects by place and links those that can be opened', async () => {
    const { container, fetchGraphQL } = renderCleanup('/admin/cleanup/entries/dnd-2024%3Aitem%3Atin-whistle', {
      references: detail([
        reference(),
        reference({ targetId: 'character-2', name: null, canOpen: false, isDeleted: true }),
        reference({
          place: 'MARKDOWN_LINK',
          kind: 'ARTICLE',
          targetId: 'article-1',
          name: 'Rename Shore',
          campaignId: null,
          campaignName: null,
          category: 'GEOGRAPHY',
        }),
      ]),
    });

    const characters = within(await screen.findByRole('table', { name: 'Characters (2)' }));
    expect(characters.getByRole('link', { name: 'Mira' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/characters/character-1',
    );
    const deleted = characters.getByRole('row', { name: /Unnamed character/ });
    expect(deleted).toHaveTextContent('Deleted');
    expect(within(deleted).queryByRole('link')).not.toBeInTheDocument();
    const links = within(screen.getByRole('table', { name: 'Links in texts (1)' }));
    expect(links.getByRole('link', { name: 'Rename Shore' })).toHaveAttribute('href', '/worlds/world-1/wiki/article-1');
    expect(links.getByRole('row', { name: /Rename Shore/ })).toHaveTextContent('GeographyAerthos');
    expect(screen.queryByRole('table', { name: /Loot/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Entries used' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All removed content' })).toHaveAttribute('href', '/admin/cleanup');
    expect(fetchGraphQL.mock.calls.map(([request]) => request.variables)).toContainEqual({
      entryId: 'dnd-2024:item:tin-whistle',
      packId: null,
      locale: 'en',
    });
    await expectNoAxeViolations(container);
  });

  it('names the entries used of a retired pack', async () => {
    renderCleanup('/admin/cleanup/packs/dnd-2024-curios', {
      references: detail([reference()], { name: 'Curios', entryId: null, packId: 'dnd-2024-curios' }),
    });

    const table = within(await screen.findByRole('table', { name: 'Characters (1)' }));
    expect(table.getByRole('columnheader', { name: 'Entries used' })).toBeInTheDocument();
    expect(table.getByRole('row', { name: /Mira/ })).toHaveTextContent('Tin Whistle');
  });

  it('shows 50 objects of a place and five entries of an object at first', async () => {
    const entries = Array.from({ length: 7 }, (_, index) => ({
      entryId: `dnd-2024:item:${index}`,
      name: `Item ${index}`,
    }));
    const { user, router } = renderCleanup('/admin/cleanup/packs/dnd-2024-curios', {
      references: detail(
        Array.from({ length: 60 }, (_, index) => reference({ targetId: `character-${index}`, entries })),
        { entryId: null, packId: 'dnd-2024-curios' },
      ),
    });

    const table = await screen.findByRole('table', { name: 'Characters (60)' });
    expect(within(table).getAllByRole('link')).toHaveLength(50);
    expect(within(table).getAllByText('Item 0, Item 1, Item 2, Item 3, Item 4 and 2 more')).toHaveLength(50);
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    expect(within(table).getAllByRole('link')).toHaveLength(60);
    expect(router.state.location.search).toBe('?characters=100');
  });

  it('says when nothing uses it any more', async () => {
    renderCleanup('/admin/cleanup/entries/dnd-2024%3Aitem%3Atin-whistle', { references: detail([]) });

    expect(await screen.findByText('Nothing uses it any more')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('says when it is not removed', async () => {
    renderCleanup('/admin/cleanup/entries/dnd-2024%3Aitem%3Aunknown');

    expect(await screen.findByText('This is not removed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the clean up' })).toHaveAttribute('href', '/admin/cleanup');
  });
});
