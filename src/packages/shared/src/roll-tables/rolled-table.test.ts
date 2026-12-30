import { describe, expect, it } from 'vitest';

import type { RollTable, RollTableResult } from '@lorewyrm/plugin-api';

import { chooseRootRow, chooseRow, findNode, maxRolls, rollAgain, type RolledTable, rollTable } from './rolled-table';
import type { TableEntries, TableEntry } from './table-entry';

const text = (en: string): RollTableResult => ({ text: { en } });

const entry = (id: string, table: RollTable | null = null, more: Partial<TableEntry> = {}): [string, TableEntry] => [
  id,
  { id, replacedIds: [], name: id, rarity: null, restricted: false, table, ...more },
];

const oneRow = (...results: RollTableResult[]): RollTable => ({ dice: '1d1', rows: [{ when: 1, results }] });

const coins: RollTable = {
  dice: '1d2',
  rows: [
    { when: 1, results: [text('copper')] },
    { when: 2, results: [text('silver')] },
  ],
};

// Each value in turn, then ones for good.
const dice =
  (...values: number[]) =>
  () =>
    values.shift() ?? 1;

const shown = ({ results }: RolledTable): unknown[] =>
  results.map((result) => {
    switch (result.kind) {
      case 'table':
        return { [result.tableId]: result.rowIndex === null ? null : shown(result) };
      case 'text':
        return result.text.en;
      case 'money':
        return result.amount;
      case 'entry':
        return `${result.count} ${result.entryId}`;
    }
  });

describe('rollTable', () => {
  it('rolls the number of nested tables once', () => {
    const entries: TableEntries = new Map([
      entry('hoard', oneRow({ table: 'coins', count: '1d6' })),
      entry('coins', coins),
    ]);

    const rolled = rollTable('hoard', entries, dice(1, 4, 1, 2, 2, 1));

    expect(rolled.results.map((result) => result.kind === 'table' && result.total)).toEqual([1, 2, 2, 1]);
  });

  it('rolls money, counts and nested tables, each of them', () => {
    const entries: TableEntries = new Map([
      entry(
        'hoard',
        oneRow(
          { money: '2d6', times: 10, currency: { en: 'gp' } },
          { entry: 'rope', count: '1d4' },
          { table: 'coins', count: 2 },
        ),
      ),
      entry('coins', coins),
      entry('rope'),
    ]);

    const rolled = rollTable('hoard', entries, dice(1, 3, 4, 2, 2, 1));

    expect(rolled).toMatchObject({ total: 1, rowIndex: 0 });
    expect(shown(rolled)).toEqual([70, '2 rope', { coins: ['silver'] }, { coins: ['copper'] }]);
  });

  it('treats a count of 0 or below as nothing', () => {
    const entries: TableEntries = new Map([
      entry('table', oneRow({ entry: 'rope', count: '1d4-3' }, { table: 'coins', count: '1d4-4' })),
      entry('coins', coins),
    ]);

    expect(rollTable('table', entries, dice()).results).toEqual([]);
  });

  it('keeps a locked and an unknown table as unrolled nodes, never fails', () => {
    const entries: TableEntries = new Map([
      entry('table', oneRow({ table: 'locked' }, { table: 'gone' }, { entry: 'star' })),
      entry('locked', null, { restricted: true }),
    ]);

    expect(shown(rollTable('table', entries, dice()))).toEqual([{ locked: null }, { gone: null }, '1 star']);
  });

  it('cuts a circle and rolls its node on request, also through a former id', () => {
    const entries: TableEntries = new Map([
      entry('a', oneRow({ table: 'b' })),
      entry('b', oneRow({ table: 'old-a' })),
      ['old-a', entry('a', oneRow({ table: 'b' }))[1]],
    ]);

    const rolled = rollTable('a', entries, dice());
    expect(shown(rolled)).toEqual([{ b: [{ a: null }] }]);

    const again = rollAgain(rolled, 'root.0-0.0-0', entries, dice());
    expect(shown(again)).toEqual([{ b: [{ a: [{ b: null }] }] }]);
  });

  it(`stops after ${maxRolls} rolls with one node for the rest`, () => {
    const entries: TableEntries = new Map([
      entry('many', oneRow({ table: 'coins', count: 1000 })),
      entry('coins', coins),
    ]);

    const { results } = rollTable('many', entries, dice());

    expect(results).toHaveLength(maxRolls);
    expect(results.at(-1)).toMatchObject({ kind: 'table', rowIndex: null });
  });
});

describe('changing a result', () => {
  const entries: TableEntries = new Map([entry('load', oneRow({ table: 'coins', count: 2 })), entry('coins', coins)]);

  it('rolls one node again and keeps its siblings', () => {
    const rolled = rollTable('load', entries, dice(1, 1, 1));

    const again = rollAgain(rolled, 'root.0-1', entries, dice(2));

    expect(shown(again)).toEqual([{ coins: ['copper'] }, { coins: ['silver'] }]);
    expect(again.results[0]).toBe(rolled.results[0]);
    expect(findNode(again, 'root.0-1')).toMatchObject({ total: 2 });
  });

  it('takes a chosen row, without a total', () => {
    const rolled = rollTable('load', entries, dice(1, 1, 1));

    const chosen = chooseRow(rolled, 'root.0-0', 1, entries);

    expect(shown(chosen)).toEqual([{ coins: ['silver'] }, { coins: ['copper'] }]);
    expect(findNode(chosen, 'root.0-0')).toMatchObject({ total: null, rowIndex: 1 });
  });

  it('chooses a row before anything was rolled', () => {
    expect(chooseRootRow('coins', 1, entries)).toMatchObject({ total: null, rowIndex: 1 });
  });
});
