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
const cellPadding = 16;
const narrowestTable = 741;
const allColumns: EntryColumnId[] = ['name', 'time', 'range', 'hit', 'damage', 'properties'];

function leastWidths(rows: EntryTableRow[], shownTitles = titles): Record<EntryColumnId, number> {
  const { tracks } = sharedColumns({ columns: allColumns, titles: shownTitles, rows, text: (value) => value });
  const widths = [...tracks.matchAll(/minmax\(([\d.]+)em/g)].map(([, least]) => Number(least) * tableFontSize);
  return Object.fromEntries(allColumns.map((column, index) => [column, widths[index]])) as Record<
    EntryColumnId,
    number
  >;
}

const leastWidth = (rows: EntryTableRow[]) => Object.values(leastWidths(rows)).reduce((sum, width) => sum + width, 0);

const roll = (type: RollDescription['type'], text: string, modifier?: number): RollDescription => ({
  id: type,
  type,
  text,
  ...(modifier !== undefined && { modifier }),
});

// Why: pixels of the font of the app, measured in a browser at the size of the table.
const measured = {
  Touch: 37.6,
  Mommy: 51,
  Action: 41.2,
  '18 m': 27.5,
  Berührung: 65.4,
  Constitution: 78.6,
  'Hit or DC': 51.1,
  '+5 on its button': 56.9,
  '1d8 on its button': 64.5,
  '18\u00a0Meter': 51.2,
  '18\u202fMeter': 50.1,
  Rettungswurf: 85.5,
  Unterwasserzauberangriff: 163.5,
  'Zauberkundiger in small': 90.7,
  '"Adv" as a mark': 42.7,
  'the longest mark': 86,
};

const favorable = (short: string) => ({ tone: 'favorable' as const, label: short, short, reason: short });

const packed = row({
  name: 'Licht',
  time: '1 reaction, when somebody falls',
  range: 'Yourself, a cone of 60 ft.',
  properties: 'Held, up to one hour, one voice and a silver bell',
  checks: [
    { roll: { ...roll('save', 'DC 15 Constitution'), circumstance: favorable('Advantage') }, damage: [] },
    { roll: roll('attack', '1d20+5', 5), damage: [] },
  ],
  damage: [{ ...roll('damage', '10d10+10'), label: 'Unterwasserzauberangriff' }],
});

const namesOf = (rows: EntryTableRow[], below: Partial<Parameters<typeof sharedColumns>[0]>) => {
  const { tracks } = sharedColumns({ columns: allColumns, titles, rows, text: (value) => value, ...below });
  const [, least, full] = /minmax\(([\d.]+)em, ([\d.]+)fr/.exec(tracks) ?? [];
  return { least: Number(least) * tableFontSize, full: Number(full) * tableFontSize };
};

describe('sharedColumns', () => {
  it('has one track for each shown column', () => {
    const { tracks } = sharedColumns({ columns: ['name', 'damage'], titles, rows: [row()], text: (value) => value });
    expect(tracks.match(/minmax/g)).toHaveLength(2);
  });

  it('follows the longest value of the field, and never gets narrower than the title', () => {
    expect(shareOf('time', [row({ time: 'Action' }), row({ time: 'Bonus action' })])).toBeGreaterThan(
      shareOf('time', [row({ time: 'Action' })]),
    );
    expect(leastWidths([row()]).hit).toBeGreaterThanOrEqual(measured['Hit or DC'] + cellPadding);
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

  it.each(['Touch', 'Mommy', 'Action', '18 m', 'Berührung'] as const)(
    'has room for "%s" and the space beside it, also when no longer value stands in its column',
    (word) => {
      const least = leastWidths([row({ time: word, range: word })], { ...titles, time: '', range: '' });
      expect(least.time).toBeGreaterThanOrEqual(measured[word] + cellPadding);
      expect(least.range).toBeGreaterThanOrEqual(measured[word] + cellPadding);
    },
  );

  it('has room for a roll on its button', () => {
    const attack = { roll: roll('attack', '1d20+5', 5), damage: [roll('damage', '1d8')] };
    const least = leastWidths([row({ checks: [attack] })], { ...titles, hit: '', damage: '' });
    expect(least.hit).toBeGreaterThanOrEqual(measured['+5 on its button'] + cellPadding);
    expect(least.damage).toBeGreaterThanOrEqual(measured['1d8 on its button'] + cellPadding);
  });

  it('breaks no word in the narrowest table, where long texts give way', () => {
    const crowded = row({
      name: 'Five bells over the drowned harbour',
      time: '1 reaction, when somebody falls',
      range: 'Berührung',
      properties: 'Held, up to one hour, one voice and a silver bell',
      checks: [{ roll: roll('save', 'DC 15 Constitution'), damage: [roll('damage', '10d10+10')] }],
      damage: [{ ...roll('damage', '10d10+10'), label: 'Unterwasserzauberangriff' }],
    });
    const least = leastWidths([crowded]);
    expect(least.range).toBeGreaterThanOrEqual(measured.Berührung + cellPadding);
    expect(least.hit).toBeGreaterThanOrEqual(measured.Constitution + cellPadding);
    expect(leastWidth([crowded])).toBeLessThanOrEqual(narrowestTable);
  });

  it('breaks an endless word before the narrowest table scrolls', () => {
    const endless = 'a'.repeat(200);
    const least = leastWidths([row({ range: 'Touch', properties: endless })]);
    expect(least.range).toBeGreaterThanOrEqual(measured.Touch + cellPadding);
    expect(leastWidth([row({ range: 'Touch', properties: endless })])).toBeLessThanOrEqual(narrowestTable);
  });

  it('has room for the words of the rows below an entry in a packed table', () => {
    const { least } = namesOf([packed], { titlesOf: () => ['Rettungswurf', 'Angriff'] });
    expect(least).toBeGreaterThanOrEqual(measured.Rettungswurf + cellPadding);
  });

  it('has room for a long title of a row below an entry, on one line where the table is wide', () => {
    const titlesOf = () => ['Unterwasserzauberangriff', 'Unterwasserzauberangriff Rettungswurf'];
    const { least, full } = namesOf([row({ name: 'Licht' })], { titlesOf });
    expect(least).toBeGreaterThanOrEqual(measured.Unterwasserzauberangriff + cellPadding);
    expect(full).toBeGreaterThanOrEqual(measured.Unterwasserzauberangriff + measured.Rettungswurf + cellPadding);
  });

  it('has room for the words of the origin in a packed table', () => {
    const { least } = namesOf([packed], { originOf: () => 'Zauberkundiger · Stufe 1' });
    expect(least).toBeGreaterThanOrEqual(measured['Zauberkundiger in small'] + cellPadding);
  });

  it.each(['18\u00a0Meter', '18\u202fMeter'] as const)('keeps "%s" on one line, as the browser does', (range) => {
    const least = leastWidths([{ ...packed, time: 'Bewegungsaktion', properties: 'Konzentration', range }]);
    expect(least.range).toBeGreaterThanOrEqual(measured[range] + cellPadding);
  });

  it('has room for the mark beside a roll, and not more than its longest size', () => {
    const hit = (short?: string) => {
      const attack = { ...roll('attack', '1d20+5', 5), ...(short && { circumstance: favorable(short) }) };
      return leastWidths([row({ checks: [{ roll: attack, damage: [] }] })], { ...titles, hit: '' }).hit;
    };
    expect(hit('Adv') - hit()).toBeGreaterThanOrEqual(measured['"Adv" as a mark']);
    expect(hit('Adv') - hit()).toBeLessThan(measured['"Adv" as a mark'] + 6);
    expect(hit('Unterwasserzauberangriff') - hit()).toBeCloseTo(measured['the longest mark'], 1);
  });
});
