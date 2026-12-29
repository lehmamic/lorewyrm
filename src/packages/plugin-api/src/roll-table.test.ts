import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { packReferenceErrors } from './pack-references.ts';
import { diceRange, rowOf, unknownRollTableEntries } from './roll-table.ts';
import type { PluginPack, RollTable } from './v1/schema-types.ts';

const nothing = [{ text: { en: 'Nothing' } }];
const table: RollTable = {
  dice: '1d6',
  rows: [
    { when: 1, results: nothing },
    { when: { min: 2, max: 5 }, results: nothing },
  ],
};

describe('packReferenceErrors of random tables', () => {
  const cases = JSON.parse(readFileSync(new URL('../fixtures/roll-table-cases.json', import.meta.url), 'utf8')) as {
    name: string;
    entries: PluginPack['entries'];
    errors: string[];
  }[];

  it.each(cases)('$name', ({ entries, errors }) => {
    expect(packReferenceErrors({ entries })).toEqual(errors);
  });
});

describe('diceRange', () => {
  it.each([
    ['1d20', 1, 20],
    ['3d6+2', 5, 20],
    ['4d6kh3', 3, 18],
    ['2d20kl1-1', 0, 19],
  ])('%s rolls %i to %i', (dice, min, max) => {
    expect(diceRange(dice)).toEqual({ min, max });
  });
});

describe('rowOf', () => {
  it('finds the row of a total', () => {
    expect([1, 2, 5].map((total) => table.rows.indexOf(rowOf(table, total)!))).toEqual([0, 1, 1]);
  });

  it('is null for a total without a row', () => {
    expect(rowOf(table, 6)).toBeNull();
  });
});

describe('unknownRollTableEntries', () => {
  const entries: PluginPack['entries'] = [
    {
      id: 'x:table:a',
      type: 'table',
      name: { en: 'A' },
      rollTable: {
        dice: '1d1',
        rows: [
          {
            when: 1,
            results: [
              { entry: 'x:gear:old-rope' },
              { entry: 'x:gear:lamp' },
              { entry: 'x:gear:lamp' },
              { table: 'x:table:far' },
              { entry: 'x:gear:known' },
            ],
          },
        ],
      },
    },
    { id: 'x:gear:rope', replaces: ['x:gear:old-rope'], type: 'gear', name: { en: 'Rope' } },
  ];

  it('names each entry that neither the entries nor the known ids have', () => {
    expect(unknownRollTableEntries(entries, new Set(['x:gear:known']))).toEqual([
      { table: 'x:table:a', entry: 'x:gear:lamp' },
      { table: 'x:table:a', entry: 'x:table:far' },
    ]);
  });
});
