import { describe, expect, it } from 'vitest';

import type { HeaderLayout } from '@lorewyrm/plugin-api';

import { arrange, gridOf } from './arrange';

const block = (part: 'name' | 'rests' | 'hitPoints') => [{ part }];

const overview: HeaderLayout = {
  rows: [
    {
      columns: [
        { id: 'me', width: 'wide', blocks: block('name') },
        { id: 'camp', width: 'narrow', blocks: block('rests') },
      ],
    },
    {
      columns: [
        { id: 'values', blocks: [{ section: 'abilities' }] },
        { id: 'defenses', width: 'narrow', blocks: [{ section: 'defenses' }] },
        { id: 'life', width: 'wide', blocks: block('hitPoints') },
      ],
    },
  ],
  compact: ['me', 'camp', 'defenses', 'life', 'values'],
};

const ids = (width: number | null, layout = overview) => arrange(layout, width).map((row) => row.map(({ id }) => id));

describe('arrange', () => {
  it('keeps the rows as written without a width', () => {
    expect(ids(null)).toEqual([
      ['me', 'camp'],
      ['values', 'defenses', 'life'],
    ]);
  });

  it('keeps every row that fits', () => {
    expect(ids(1100)).toEqual(ids(null));
  });

  it('wraps a row that does not fit, in the order for small screens', () => {
    expect(ids(800)).toEqual([['me', 'camp'], ['defenses', 'life'], ['values']]);
  });

  it('puts every column into its own row on a phone, in the order for small screens', () => {
    expect(ids(390)).toEqual([['me'], ['camp'], ['defenses'], ['life'], ['values']]);
  });

  it('keeps the order of the rows without an order for small screens', () => {
    expect(ids(390, { rows: overview.rows })).toEqual([['me'], ['camp'], ['values'], ['defenses'], ['life']]);
  });
});

describe('gridOf', () => {
  it('lets the columns of each row share the full width', () => {
    const { tracks, cells } = gridOf(arrange(overview, null));

    expect(tracks.reduce((sum, track) => sum + track, 0)).toBe(10_000);
    for (const row of [1, 2]) {
      const inRow = cells.filter((cell) => cell.row === row);
      expect(inRow[0]!.from).toBe(1);
      expect(inRow.at(-1)!.to).toBe(tracks.length + 1);
      inRow.slice(1).forEach((cell, index) => expect(cell.from).toBe(inRow[index]!.to));
    }
  });
});
