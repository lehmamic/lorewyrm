import { describe, expect, it, vi } from 'vitest';

import type { EntryFilter, PluginPack } from '@lorewyrm/plugin-api';

import { createRuleEntries, type RuleEntryLoader } from './create-rule-entries';
import type { RuleEntry } from './rule-entry';

const pack: PluginPack = {
  entries: [
    { id: 'demo:class:guard', type: 'class', name: { en: 'Guard' }, data: { hitDie: 6 } },
    { id: 'demo:class:scholar', type: 'class', name: { en: 'Scholar' } },
    { id: 'demo:class:hermit', type: 'class', name: { en: 'Hermit' } },
  ],
};

function compendiumEntry(id: string, { isOpen = true, tags = [] as string[] } = {}): RuleEntry {
  return {
    entry: { id, type: id.split(':')[1]!, name: { en: `Book ${id}` }, tags, data: { hitDie: 10 } },
    isOpen,
    isInCompendium: true,
  };
}

const guard = compendiumEntry('demo:class:guard');
const scholar = compendiumEntry('demo:class:scholar', { isOpen: false });
const ranger = compendiumEntry('demo:class:ranger', { tags: ['wild'] });

function setUp(compendium = [guard, scholar, ranger]) {
  const loader = {
    byFilter: vi.fn<RuleEntryLoader['byFilter']>(() => Promise.resolve(compendium.filter(({ isOpen }) => isOpen))),
    byIds: vi.fn<RuleEntryLoader['byIds']>((ids) =>
      Promise.resolve(compendium.filter(({ entry }) => ids.includes(entry.id))),
    ),
  };
  return { loader, entries: createRuleEntries(pack, loader) };
}

const classes: EntryFilter = { types: ['class'] };

describe('createRuleEntries', () => {
  it('offers open entries, prefers them over the pack and never replaces a locked one from the pack', async () => {
    const { entries } = setUp();

    const offered = await entries.search(classes);

    expect(offered.map(({ entry }) => entry.id).sort()).toEqual([
      'demo:class:guard',
      'demo:class:hermit',
      'demo:class:ranger',
    ]);
    expect(offered.find(({ entry }) => entry.id === 'demo:class:guard')).toBe(guard);
    expect(offered.find(({ entry }) => entry.id === 'demo:class:hermit')?.isInCompendium).toBe(false);
  });

  it('filters by tags and by ids', async () => {
    const { entries, loader } = setUp();

    expect(await entries.search({ ...classes, tags: ['wild'] })).toEqual([ranger]);
    expect(await entries.search({ ids: ['demo:class:scholar', 'demo:class:ranger'] })).toEqual([ranger]);
    expect(loader.byFilter).toHaveBeenCalledTimes(1);
  });

  it('resolves open entries, then the pack, then nothing, and asks for every id once', async () => {
    const { entries, loader } = setUp();

    const ids = ['demo:class:guard', 'demo:class:scholar', 'demo:class:gone'];
    const [resolved] = await Promise.all([entries.resolve(ids), entries.resolve(ids)]);
    await entries.resolve(ids);

    expect(resolved['demo:class:guard']?.data).toEqual({ hitDie: 10 });
    expect(resolved['demo:class:scholar']?.name).toEqual({ en: 'Scholar' });
    expect(resolved['demo:class:gone']).toBeNull();
    expect(loader.byIds.mock.calls).toEqual([[ids]]);
    expect(entries.find('demo:class:scholar')?.isOpen).toBe(false);
  });

  it.each(['owned', 'create', 'demo:class', ''])('knows no entry %j and still resolves the others', async (invalid) => {
    const { entries, loader } = setUp();
    loader.byIds.mockImplementation((ids) =>
      ids.includes(invalid) ? Promise.reject(new Error('not a compendium entry id')) : Promise.resolve([guard]),
    );

    const resolved = await entries.resolve([invalid, 'demo:class:guard']);

    expect(resolved).toEqual({ [invalid]: null, 'demo:class:guard': guard.entry });
    await expect(entries.resolve([invalid])).resolves.toEqual({ [invalid]: null });
    expect(loader.byIds.mock.calls).toEqual([[['demo:class:guard']]]);
  });

  it('tells its listeners about new entries only', async () => {
    const { entries } = setUp();
    const listener = vi.fn();
    entries.subscribe(listener);
    const before = entries.findEntry();

    await entries.load(['demo:class:ranger']);
    const after = entries.findEntry();
    await entries.load(['demo:class:ranger']);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(before).not.toBe(after);
    expect(entries.findEntry()).toBe(after);
    expect(after('demo:class:ranger')).toBe(ranger.entry);
  });

  it('tries again after a failed load', async () => {
    const { entries, loader } = setUp();
    loader.byFilter.mockRejectedValueOnce(new Error('offline'));
    loader.byIds.mockRejectedValueOnce(new Error('offline'));

    await expect(entries.search(classes)).rejects.toThrow('offline');
    await expect(entries.search(classes)).resolves.toHaveLength(3);
  });
});

describe('createRuleEntries with replaced entry ids', () => {
  const renamed = { ...compendiumEntry('demo:class:sentinel'), replacedIds: ['demo:class:warden'] };

  function setUpRenamed(packEntries: PluginPack['entries'], compendium: RuleEntry[] = [renamed]) {
    const loader = {
      byFilter: vi.fn<RuleEntryLoader['byFilter']>(() => Promise.resolve(compendium)),
      byIds: vi.fn<RuleEntryLoader['byIds']>((ids) =>
        Promise.resolve(
          compendium.filter(({ entry, replacedIds }) =>
            [entry.id, ...(replacedIds ?? [])].some((id) => ids.includes(id)),
          ),
        ),
      ),
    };
    return createRuleEntries({ entries: packEntries }, loader);
  }

  it('answers a former id of a compendium entry with the new entry', async () => {
    const entries = setUpRenamed([]);

    const resolved = await entries.resolve(['demo:class:warden']);

    expect(resolved['demo:class:warden']?.id).toBe('demo:class:sentinel');
    expect(entries.find('demo:class:warden')).toBe(renamed);
    expect(await entries.search({ ids: ['demo:class:warden', 'demo:class:sentinel'] })).toEqual([renamed]);
  });

  it('answers a former id of a pack entry before and after loading', async () => {
    const entries = setUpRenamed(
      [{ id: 'demo:class:keeper', type: 'class', name: { en: 'Keeper' }, replaces: ['demo:class:porter'] }],
      [],
    );

    expect(entries.find('demo:class:porter')?.entry.id).toBe('demo:class:keeper');
    expect((await entries.resolve(['demo:class:porter']))['demo:class:porter']?.id).toBe('demo:class:keeper');
    expect((await entries.search({ types: ['class'] })).map(({ entry }) => entry.id)).toEqual(['demo:class:keeper']);
  });

  it('keeps the pack entry that another compendium entry claims', async () => {
    const entries = setUpRenamed([{ id: 'demo:class:warden', type: 'class', name: { en: 'Warden' } }]);

    expect((await entries.resolve(['demo:class:warden']))['demo:class:warden']?.name).toEqual({ en: 'Warden' });
    await entries.search({ types: ['class'] });
    expect(entries.find('demo:class:warden')?.entry.id).toBe('demo:class:warden');
  });

  it('rewrites the rules of pack and compendium entries with the replacements of the plugin', async () => {
    const dart: RuleEntry = {
      entry: {
        id: 'demo:spell:dart',
        type: 'spell',
        name: { en: 'Dart' },
        grants: [
          { type: 'entry', entry: 'demo:class:warden' },
          { type: 'entry', entry: 'demo:class:warden-elite' },
        ],
        prerequisites: { has: 'demo:class:warden' },
        data: { picks: { 'demo:class:warden#skill': 1 } },
      },
      isOpen: true,
      isInCompendium: true,
    };
    const keeper: PluginPack['entries'][number] = {
      id: 'demo:class:sentinel',
      type: 'class',
      name: { en: 'Sentinel' },
      replaces: ['demo:class:guardian'],
      prerequisites: { not: { has: 'demo:class:warden' } },
    };
    const loader = { byFilter: () => Promise.resolve([dart]), byIds: () => Promise.resolve([dart]) };
    const replaced = new Map([
      ['demo:class:warden', 'demo:class:sentinel'],
      ['demo:class:guardian', 'demo:class:sentinel'],
    ]);
    const entries = createRuleEntries({ entries: [keeper] }, loader, replaced);

    const resolved = await entries.resolve(['demo:spell:dart', 'demo:class:warden']);

    expect(resolved['demo:spell:dart']).toMatchObject({
      grants: [{ entry: 'demo:class:sentinel' }, { entry: 'demo:class:warden-elite' }],
      prerequisites: { has: 'demo:class:sentinel' },
      data: { picks: { 'demo:class:sentinel#skill': 1 } },
    });
    expect(resolved['demo:class:warden']).toEqual({
      ...keeper,
      prerequisites: { not: { has: 'demo:class:sentinel' } },
    });
    expect(entries.find('demo:class:warden')?.entry).toBe(resolved['demo:class:warden']);
    expect((await entries.search({ types: ['spell'] })).map(({ entry }) => entry)).toEqual([
      resolved['demo:spell:dart'],
    ]);
    expect((await entries.search({ ids: ['demo:class:warden'] })).map(({ entry }) => entry.id)).toEqual([keeper.id]);
  });
});
