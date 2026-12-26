import type { EntryTableRow } from '../entry-table';
import { rollValue } from '../roll-circumstance';

export type EntryColumnId = 'name' | 'time' | 'range' | 'hit' | 'damage' | 'properties';

type SharedColumnsOptions = {
  columns: readonly EntryColumnId[];
  titles: Record<EntryColumnId, string>;
  rows: readonly EntryTableRow[];
  text: (value: string) => string;
};

type Size = { least: number; full: number };

const emPerCharacter = 0.55;
const cellGap = 2;
const buttonFrame = 6.5;
const joiner = 3.5;
const star = 3.5;
const kept = 14;
const originLength = 26;
const longestNotes = 40;

const longest = (sizes: readonly number[]) => Math.max(0, ...sizes);

function sizeOf(texts: readonly string[], extra = 0): Size {
  const full = longest(texts.map(({ length }) => length)) + extra;
  return { least: Math.min(kept, full), full };
}

function effectSize(rows: readonly EntryTableRow[], text: (value: string) => string): Size {
  const parts = rows.flatMap(({ name, checks, damage }) => {
    const lines =
      checks.length === 1 ? [[...checks[0]!.damage, ...damage]] : [...checks.map((check) => check.damage), damage];
    return lines.map((line) =>
      line.map((roll, index) => ({
        button: text(roll.text).length + buttonFrame,
        joined: index > 0 ? joiner : 0,
        note: roll.label && roll.label !== name ? text(roll.label) : '',
      })),
    );
  });
  return {
    least: longest(
      parts
        .flat()
        .flatMap(({ button, joined, note }) => [joined + button, ...note.split(/\s+/).map((word) => word.length)]),
    ),
    full: longest(
      parts.map((line) =>
        line.reduce((sum, { button, note }) => sum + button + (note ? note.length + 1 : 0) + joiner, 0),
      ),
    ),
  };
}

// Why: every group is a table of its own, so the columns only line up when all get the same tracks.
export function sharedColumns({ columns, titles, rows, text }: SharedColumnsOptions): {
  tracks: string;
  width: string;
} {
  const texts = (values: readonly (string | null)[]) =>
    values.flatMap((value) => (value === null ? [] : [text(value)]));
  const checks = rows.flatMap((row) => row.checks.map(({ roll }) => roll));
  const hits = checks.map((roll) => text(rollValue(roll.type === 'save' ? { ...roll, modifier: undefined } : roll)));
  const notes = rows.map(({ properties, marks }) =>
    [...texts([properties]), ...texts(marks.map(({ label }) => label))].join(', '),
  );
  const names = rows.map(({ name, marks }) => ({ name: text(name), stars: marks.length * star }));
  const content: Record<EntryColumnId, Size> = {
    name: {
      least: kept,
      full: longest([originLength, ...names.map(({ name, stars }) => name.length + stars)]),
    },
    time: sizeOf(texts(rows.map(({ time }) => time))),
    range: sizeOf(texts(rows.map(({ range }) => range))),
    hit: sizeOf(hits, checks.some(({ type }) => type !== 'save') ? buttonFrame / 4 : 0),
    damage: effectSize(rows, text),
    properties: sizeOf(notes.map((one) => one.slice(0, longestNotes))),
  };
  const sizes = columns.map((column): Size => {
    const title = sizeOf([titles[column]]);
    return {
      least: Math.max(title.least, content[column].least) + cellGap,
      full: Math.max(title.full, content[column].full) + cellGap,
    };
  });
  return {
    tracks: sizes.map(({ least, full }) => `minmax(${least * emPerCharacter}em, ${full}fr)`).join(' '),
    width: `${sizes.reduce((sum, { full }) => sum + full, 0) * emPerCharacter}em`,
  };
}
