import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { dismissToast, toast } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { createFixtureApi, type FixtureApiOptions } from '../../test/api-fixtures';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';

vi.mock('@lorewyrm/design-system', async (importOriginal) => {
  const original = await importOriginal<typeof import('@lorewyrm/design-system')>();
  return { ...original, toast: vi.fn(original.toast) };
});

afterEach(() => {
  vi.mocked(toast).mock.results.forEach(({ value }) => dismissToast(value as string));
  vi.mocked(toast).mockClear();
});

const counts = (overrides: Record<string, number> = {}) => ({
  characters: 0,
  statblocks: 0,
  loot: 0,
  encounters: 0,
  markdownLinks: 0,
  compendium: 0,
  ...overrides,
});

const removed = (overrides: Record<string, unknown> = {}) => ({
  entryId: 'dnd-2024:item:tin-whistle' as string | null,
  packId: null as string | null,
  packIds: ['dnd-2024-curios'],
  name: 'Tin Whistle',
  removedAt: '2026-12-22T09:00:00Z',
  references: counts(),
  isUsed: false,
  replacement: null as { name: string } | null,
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
  isUsed: references.length > 0,
  replacement: null as { entryId: string; name: string } | null,
  content: [] as { kind: string; targetId: string; name: string }[],
  references,
  ...overrides,
});

const pluginVersion = (overrides: Record<string, unknown> = {}) => ({
  pluginId: 'dnd-2024@1.4.0',
  ruleSystemName: 'D&D 2024',
  version: '1.4.0',
  installedAt: '2026-12-01T09:00:00Z',
  campaigns: 0,
  use: 'NONE',
  superseded: null,
  keptForStudio: null,
  ...overrides,
});

const cleanupResult = (deleted: number, kept = 0) => ({
  cleanupResult: { cleanupId: deleted > 0 ? 'cleanup-1' : null, deleted, kept },
});

function renderCleanup(
  path: string,
  {
    entries = [],
    layers = [],
    packs = [],
    references = null,
    versions = [],
    images = { count: 0, bytes: 0 },
    ...options
  }: FixtureApiOptions & {
    entries?: ReturnType<typeof removed>[];
    layers?: ReturnType<typeof removed>[];
    packs?: ReturnType<typeof removed>[];
    references?: ReturnType<typeof detail> | null;
    versions?: ReturnType<typeof pluginVersion>[];
    images?: { count: number; bytes: number };
  } = {},
) {
  const fetchGraphQL = createFixtureApi({
    isAdministrator: true,
    onQuery: () => ({
      removedCompendium: { entries, layers, packs },
      compendiumReferences: references,
      rulePluginVersions: versions,
      orphanedImages: images,
    }),
    ...options,
  });
  const app = renderApp({ path, fetchGraphQL });

  return { ...app, fetchGraphQL, user: userEvent.setup() };
}

describe('AdminCleanup', () => {
  it('lists what is removed with the number of references per place and links to them', async () => {
    const { container } = renderCleanup('/admin/cleanup', {
      entries: [removed({ references: counts({ characters: 2, markdownLinks: 1 }), isUsed: true })],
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
      'Compendium',
      'Actions',
    ]);
    const row = entries.getByRole('row', { name: /Tin Whistle/ });
    expect(row).toHaveTextContent('dnd-2024:item:tin-whistle · dnd-2024-curios · Removed');
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent),
    ).toEqual(['2', '0', '0', '0', '1', '0', 'In use']);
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
    expect(await screen.findByText('No version installed')).toBeInTheDocument();
    expect(await screen.findByText('No unused image')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows versions and images although the removed content cannot be loaded', async () => {
    renderCleanup('/admin/cleanup', {
      onQuery: (name) => {
        if (name === 'adminCleanupQuery') {
          throw new Error('The request took too long.');
        }
        return { rulePluginVersions: [pluginVersion()], orphanedImages: { count: 4, bytes: 2_450_000 } };
      },
    });

    expect(await screen.findByRole('table', { name: 'Versions of rule systems' })).toBeInTheDocument();
    expect(await screen.findByText('4 images')).toBeInTheDocument();
    expect(await screen.findByText('This could not be loaded')).toBeInTheDocument();
    expect(screen.queryByText('No retired pack')).not.toBeInTheDocument();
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

  it('deletes an unused entry at once and brings it back with undo', async () => {
    const entries = [removed(), removed({ entryId: 'dnd-2024:item:drum', name: 'Drum', isUsed: true })];
    const onMutation = vi.fn((name: string): Record<string, unknown> => {
      if (name === 'useUndoCleanupMutation') {
        entries.unshift(removed());
        return { undoCleanup: { cleanupId: 'cleanup-1', errors: null } };
      }
      entries.shift();
      return { deleteRemovedContent: { ...cleanupResult(1), errors: null } };
    });
    const { user } = renderCleanup('/admin/cleanup', { entries, onMutation });

    await user.click(await screen.findByRole('button', { name: 'Delete Tin Whistle' }));

    expect(onMutation).toHaveBeenCalledWith('useDeleteRemovedContentMutation', {
      items: [{ entryId: 'dnd-2024:item:tin-whistle', packId: null }],
    });
    expect(await screen.findByText('Deleted Tin Whistle')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Tin Whistle' })).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Delete Drum' })).not.toBeInTheDocument();

    await user.click(await findUndoButton());

    expect(await screen.findByRole('link', { name: 'Tin Whistle' })).toBeInTheDocument();
    expect(onMutation).toHaveBeenLastCalledWith('useUndoCleanupMutation', { id: 'cleanup-1' });
  });

  it('deletes all unused entries, also those that are not shown, and says what was kept', async () => {
    const entries = Array.from({ length: 60 }, (_, index) =>
      removed({ entryId: `dnd-2024:item:${index}`, name: `Item ${index}`, isUsed: index === 0 }),
    );
    const onMutation = vi.fn(() => ({ deleteRemovedContent: { ...cleanupResult(58, 1), errors: null } }));
    const { user } = renderCleanup('/admin/cleanup', { entries, onMutation });

    await user.click(await screen.findByRole('button', { name: 'Delete all unused entries' }));

    expect(await screen.findByText('Deleted 58 items')).toBeInTheDocument();
    expect(screen.getByText('1 was kept, because it is used.')).toBeInTheDocument();
    expect(onMutation).toHaveBeenCalledWith('useDeleteRemovedContentMutation', {
      items: entries.slice(1).map(({ entryId }) => ({ entryId, packId: null })),
    });
  });

  it('says that nothing was deleted and offers no undo then', async () => {
    const onMutation = () => ({ deleteRemovedContent: { ...cleanupResult(0, 1), errors: null } });
    const { user } = renderCleanup('/admin/cleanup', { entries: [removed()], onMutation });

    await user.click(await screen.findByRole('button', { name: 'Delete Tin Whistle' }));

    expect(await screen.findByText('Nothing was deleted')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });

  it('deletes only the versions of rule systems that nothing uses', async () => {
    const versions = [
      pluginVersion(),
      pluginVersion({ pluginId: 'dnd-2024@2.0.0', version: '2.0.0', campaigns: 3, use: 'CAMPAIGNS' }),
      pluginVersion({ pluginId: 'other@1.0.0', ruleSystemName: 'Other', version: '1.0.0', use: 'CHARACTERS' }),
      pluginVersion({
        pluginId: 'dnd-2024@1.3.0',
        version: '1.3.0',
        superseded: 'KEPT_FOR_STUDIO',
        keptForStudio: '0.10.0',
      }),
    ];
    const onMutation = vi.fn(() => ({ deleteRulePluginVersions: cleanupResult(1) }));
    const { user } = renderCleanup('/admin/cleanup', { versions, onMutation });

    const table = within(await screen.findByRole('table', { name: 'Versions of rule systems' }));
    expect(table.getAllByRole('button')).toHaveLength(2);
    expect(table.getByRole('row', { name: /D&D 2024 1.3.0/ })).toHaveTextContent('Kept for Studio 0.10.0');
    expect(table.getByRole('row', { name: /D&D 2024 2.0.0/ })).toHaveTextContent('3In use');
    expect(table.getByRole('row', { name: /Other/ })).toHaveTextContent('no newer version can take over');
    await user.click(table.getByRole('button', { name: 'Delete D&D 2024 1.4.0' }));

    expect(await screen.findByText('Deleted D&D 2024 1.4.0')).toBeInTheDocument();
    expect(onMutation).toHaveBeenCalledWith('useDeleteRulePluginVersionsMutation', { ids: ['dnd-2024@1.4.0'] });

    onMutation.mockClear();
    await user.click(screen.getByRole('button', { name: 'Delete all unused versions' }));
    expect(onMutation).toHaveBeenCalledWith('useDeleteRulePluginVersionsMutation', { ids: ['dnd-2024@1.4.0'] });
  });

  it('shows how much unused images take and deletes them', async () => {
    const onMutation = vi.fn(() => ({ deleteOrphanedImages: cleanupResult(4) }));
    const { user } = renderCleanup('/admin/cleanup', { images: { count: 4, bytes: 2_450_000 }, onMutation });

    expect(await screen.findByText('4 images')).toBeInTheDocument();
    expect(screen.getByText('2.5 MB of storage')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete all unused images' }));

    expect(await screen.findByText('Deleted 4 images')).toBeInTheDocument();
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
    expect(table.getByRole('link', { name: 'Tin Whistle' })).toHaveAttribute(
      'href',
      '/admin/cleanup/entries/dnd-2024%3Aitem%3Atin-whistle/layers/dnd-2024-curios',
    );
    expect(screen.getByText(/Choose a replacement for each of them/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete|Choose/ })).not.toBeInTheDocument();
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
    expect(within(table).getAllByRole('link', { name: 'Mira' })).toHaveLength(50);
    expect(within(table).getAllByRole('link', { name: 'Item 4' })).toHaveLength(50);
    expect(within(table).queryByRole('link', { name: 'Item 5' })).not.toBeInTheDocument();
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Item 0, Item 1, Item 2, Item 3, Item 4 and 2 more');
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    expect(within(table).getAllByRole('link', { name: 'Mira' })).toHaveLength(60);
    expect(router.state.location.search).toBe('?characters=100');
  });

  it('says when nothing uses it any more', async () => {
    renderCleanup('/admin/cleanup/entries/dnd-2024%3Aitem%3Atin-whistle', { references: detail([]) });

    expect(await screen.findByText('Nothing uses it any more')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('deletes what nothing uses and returns to the list', async () => {
    const onMutation = vi.fn(() => ({ deleteRemovedContent: { ...cleanupResult(1), errors: null } }));
    const { user, router } = renderCleanup('/admin/cleanup/entries/dnd-2024%3Aitem%3Atin-whistle', {
      references: detail([]),
      onMutation,
    });

    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/cleanup'));
    expect(screen.getByText('Deleted Tin Whistle')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
  });

  it('lists the content of the compendium that links to it', async () => {
    renderCleanup('/admin/cleanup/entries/dnd-2024%3Aitem%3Atin-whistle', {
      references: detail([], {
        isUsed: true,
        replacement: { entryId: 'dnd-2024:item:flute', name: 'Flute' },
        content: [{ kind: 'BOOK_SECTION', targetId: 'curios/music', name: 'Music' }],
      }),
    });

    const table = within(await screen.findByRole('table', { name: 'Compendium (1)' }));
    expect(table.getByRole('row', { name: /Music/ })).toHaveTextContent('Book section');
    expect(screen.getByText('Flute (dnd-2024:item:flute)')).toBeInTheDocument();
    expect(screen.queryByText('Nothing uses it any more')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('replaces a used entry by another one of its type and opens the run', async () => {
    const found = (id: string, name: string) => ({
      id,
      type: 'item',
      typeDefinition: null,
      tags: [],
      view: null,
      name,
      rarity: null,
      restricted: false,
      removed: false,
      sources: [{ source: 'Curios' }],
    });
    const onMutation = vi.fn(() => ({
      replaceRemovedEntry: { migrationRun: { id: 'run-1' }, errors: null },
    }));
    const { user, router, fetchGraphQL } = renderCleanup('/admin/cleanup/entries/dnd-2024%3Aitem%3Atin-whistle', {
      references: detail([reference()]),
      onMutation,
      onQuery: (name) =>
        name === 'useEntrySearchQuery'
          ? {
              compendiumEntries: {
                nodes: [found('dnd-2024:item:tin-whistle', 'Tin Whistle'), found('dnd-2024:item:flute', 'Flute')],
              },
            }
          : { compendiumReferences: detail([reference()]), migrationRun: null },
    });

    await user.click(await screen.findByRole('button', { name: 'Choose a replacement' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Replace Tin Whistle' }));
    await user.click(dialog.getByRole('button', { name: 'Replace everywhere' }));
    expect(dialog.getByRole('status')).toHaveTextContent('Select an entry first.');
    expect(onMutation).not.toHaveBeenCalled();

    await user.click(await dialog.findByRole('option', { name: /Flute/ }));
    expect(dialog.getByRole('status')).toHaveTextContent('1 match');
    expect(dialog.queryByRole('option', { name: /Tin Whistle/ })).not.toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Replace everywhere' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/migrations/run-1'));
    expect(onMutation).toHaveBeenCalledWith('useReplaceRemovedEntryMutation', {
      entryId: 'dnd-2024:item:tin-whistle',
      replacementId: 'dnd-2024:item:flute',
      locale: 'en',
    });
    expect(fetchGraphQL.mock.calls.map(([request]) => request.variables)).toContainEqual({
      systemId: 'dnd-2024',
      types: ['item'],
      search: null,
      locale: 'en',
      campaignId: null,
      onlyRollTables: false,
      onlyUnlocked: false,
      cursor: null,
    });
  });

  it('says when it is not removed', async () => {
    renderCleanup('/admin/cleanup/entries/dnd-2024%3Aitem%3Aunknown');

    expect(await screen.findByText('This is not removed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the clean up' })).toHaveAttribute('href', '/admin/cleanup');
  });
});
