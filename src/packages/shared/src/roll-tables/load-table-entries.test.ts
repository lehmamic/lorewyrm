import { describe, expect, it, vi } from 'vitest';

import type { RollTableResult } from '@lorewyrm/plugin-api';

import { entryChunk, loadTableEntries } from './load-table-entries';
import type { TableEntry } from './table-entry';

const entry = (id: string, ...results: RollTableResult[]): TableEntry => ({
  id,
  replacedIds: [],
  name: id,
  rarity: null,
  restricted: false,
  table: results.length > 0 ? { dice: '1d1', rows: [{ when: 1, results }] } : null,
});

describe('loadTableEntries', () => {
  it('follows nested tables and loads each id once, also in a circle', async () => {
    const all = new Map(
      [entry('a', { table: 'b' }, { entry: 'rope' }), entry('b', { table: 'a' }, { entry: 'rope' }), entry('rope')].map(
        (one) => [one.id, one],
      ),
    );
    const load = vi.fn(async (ids: string[]) => ids.flatMap((id) => all.get(id) ?? []));

    const entries = await loadTableEntries(['a'], load);

    expect(load.mock.calls).toEqual([[['a']], [['b', 'rope']]]);
    expect([...entries.keys()].sort()).toEqual(['a', 'b', 'rope']);
  });

  it(`asks for at most ${entryChunk} ids at once`, async () => {
    const named = Array.from({ length: entryChunk + 1 }, (_, index): RollTableResult => ({ entry: `item-${index}` }));
    const load = vi.fn(async (ids: string[]) => (ids[0] === 'a' ? [entry('a', ...named)] : []));

    await loadTableEntries(['a'], load);

    expect(load.mock.calls.map(([ids]) => ids.length)).toEqual([1, entryChunk, 1]);
  });
});
