import { describe, expect, it } from 'vitest';

import { handedItemsOf, type HandOverTexts } from './handed-items';
import type { RolledResult } from './rolled-table';
import type { TableEntries, TableEntry } from './table-entry';

const entry = (id: string, name: string, more: Partial<TableEntry> = {}): [string, TableEntry] => [
  id,
  { id, replacedIds: [], name, rarity: null, restricted: false, table: null, ...more },
];

const entries: TableEntries = new Map([
  entry('rope', 'Rope'),
  entry('star', 'Star chart', { restricted: true }),
  entry('chest', 'Captain’s chest', { restricted: true }),
  entry('coins', 'Coins', { table: { dice: '1d1', rows: [] } }),
]);

const texts: HandOverTexts = {
  localize: (text) => String(text.en),
  money: (amount, currency) => `${amount} ${currency}`,
};

const money = (amount: number, key = 'm'): RolledResult => ({ kind: 'money', key, amount, currency: { en: 'gp' } });
const table = (tableId: string, ...results: RolledResult[]): RolledResult => ({
  kind: 'table',
  key: tableId,
  tableId,
  total: 1,
  rowIndex: 0,
  results,
});

describe('handedItemsOf', () => {
  it('links entries, adds up equal ones and money, also of nested tables', () => {
    const items = handedItemsOf(
      [
        { kind: 'entry', key: 'a', entryId: 'rope', count: 2 },
        money(40),
        table('coins', money(2), { kind: 'entry', key: 'b', entryId: 'rope', count: 1 }),
        { kind: 'text', key: 'c', text: { en: 'A carved mule' } },
        { kind: 'text', key: 'd', text: { en: 'A carved mule' } },
      ],
      entries,
      texts,
    );

    expect(items).toEqual([
      { entryId: 'rope', text: null, name: 'Rope', rarity: null, count: 3 },
      { entryId: null, text: '42 gp', name: '42 gp', count: 1 },
      { entryId: null, text: '2 × A carved mule', name: '2 × A carved mule', count: 1 },
    ]);
  });

  it('hands over what cannot be linked as a text of at most 200 characters', () => {
    const long = 'x'.repeat(300);
    const items = handedItemsOf(
      [
        { kind: 'entry', key: 'a', entryId: 'star', count: 2 },
        { kind: 'entry', key: 'b', entryId: 'elsewhere', count: 1 },
        table('chest'),
        { kind: 'text', key: 'c', text: { en: long } },
      ],
      entries,
      texts,
    );

    expect(items.map(({ entryId, text }) => entryId ?? text)).toEqual([
      '2 × Star chart',
      'elsewhere',
      'Captain’s chest',
      'x'.repeat(200),
    ]);
  });
});
