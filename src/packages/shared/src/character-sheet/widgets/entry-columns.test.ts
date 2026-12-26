import { describe, expect, it } from 'vitest';

import type { RollDescription } from '@lorewyrm/plugin-api';

import type { EntryTableRow } from '../entry-table';
import { type EntryColumnId, sharedColumns } from './entry-columns';

const titles: Record<EntryColumnId, string> = {
  name: 'Name',
  time: 'Time',
  range: 'Range',
  hit: 'Hit or DC',
  damage: 'Effect',
  properties: 'Notes',
};

const row = (change: Partial<EntryTableRow> = {}): EntryTableRow => ({
  id: 'x:verse:dart',
  name: 'Dart',
  group: null,
  range: null,
  properties: null,
  description: null,
  marks: [],
  markIds: [],
  checks: [],
  damage: [],
  resource: null,
  entry: 'x:verse:dart',
  isGeneral: false,
  time: null,
  uses: [],
  isLocked: false,
  ...change,
});

const damage = (count: number): RollDescription[] =>
  Array.from({ length: count }, (_, index) => ({ id: `hit-${index}`, type: 'damage', text: '1d4' }));

function shareOf(column: EntryColumnId, rows: EntryTableRow[]): number {
  const { tracks } = sharedColumns({ columns: [column], titles, rows, text: (value) => value });
  return Number(/([\d.]+)fr/.exec(tracks)?.[1]);
}

const tableFontSize = 13;
const narrowestTable = 741;

function leastWidth(rows: EntryTableRow[]): number {
  const columns: EntryColumnId[] = ['name', 'time', 'range', 'hit', 'damage', 'properties'];
  const { tracks } = sharedColumns({ columns, titles, rows, text: (value) => value });
  return [...tracks.matchAll(/minmax\(([\d.]+)em/g)].reduce((sum, [, least]) => sum + Number(least), 0) * tableFontSize;
}

describe('sharedColumns', () => {
  it('has one track for each shown column', () => {
    const { tracks } = sharedColumns({ columns: ['name', 'damage'], titles, rows: [row()], text: (value) => value });
    expect(tracks.match(/minmax/g)).toHaveLength(2);
  });

  it('follows the longest value of the field, and never gets narrower than the title', () => {
    expect(shareOf('time', [row({ time: 'Action' }), row({ time: 'Bonus action' })])).toBeGreaterThan(
      shareOf('time', [row({ time: 'Action' })]),
    );
    expect(shareOf('hit', [row()])).toBeGreaterThanOrEqual(titles.hit.length);
  });

  it('has room for all rolls that stand side by side', () => {
    expect(shareOf('damage', [row({ damage: damage(5) })])).toBeGreaterThan(
      4 * shareOf('damage', [row({ damage: damage(1) })]),
    );
  });

  it('does not let long notes take the room of the names', () => {
    expect(shareOf('properties', [row({ properties: 'a'.repeat(200) })])).toBe(
      shareOf('properties', [row({ properties: 'a'.repeat(40) })]),
    );
  });

  it('fits into the narrowest table with columns, also with long values and a long label of a roll', () => {
    const save: RollDescription = { id: 'save', type: 'save', text: 'DC 15 Constitution' };
    const effect: RollDescription = {
      id: 'effect',
      type: 'damage',
      text: '10d10+10',
      label: 'in the light of the lamps',
    };
    const long = row({
      name: 'Five bells over the drowned harbour',
      time: '1 reaction, when somebody falls',
      range: 'Yourself, a cone of 60 ft.',
      properties: 'Held, up to one hour, one voice and a silver bell',
      checks: [{ roll: save, damage: [effect, { ...effect, id: 'added' }] }],
    });
    expect(leastWidth([long])).toBeLessThanOrEqual(narrowestTable);
  });
});
