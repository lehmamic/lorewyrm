import type { EntryTableRow } from '../entry-table';
import { rollValue } from '../roll-circumstance';

export type EntryColumnId = 'name' | 'time' | 'range' | 'hit' | 'damage' | 'properties';

type SharedColumnsOptions = {
  columns: readonly EntryColumnId[];
  titles: Record<EntryColumnId, string>;
  rows: readonly EntryTableRow[];
  text: (value: string) => string;
  titlesOf?: (row: EntryTableRow) => readonly string[];
  originOf?: (row: EntryTableRow) => string;
};

type Size = { word: number; full: number };

// Why: widths in em of the font of the app in semibold, rounded up, so that no word is wider than its estimate.
const characterWidths: readonly [characters: string, em: number][] = [
  [' ', 0.2],
  ["ijlIrft,.·():;|'", 0.4],
  ['aäcehknoösuüvxyzßEFJLPRSTXYZ123456789-+–/', 0.65],
  ['mwCGMOÖQ', 0.92],
  ['W%&—', 1.02],
];
const otherCharacter = 0.75;
const widthOfCharacter = new Map(
  characterWidths.flatMap(([characters, em]) => [...characters].map((character) => [character, em] as const)),
);

const tableFontSize = 13;
const smallFont = 12 / tableFontSize;
const inEm = (pixels: number) => pixels / tableFontSize;
const cellPadding = inEm(16);
const buttonFrame = inEm(44);
const markFrame = inEm(20);
const longestMark = inEm(86);
const joiner = inEm(25);
const star = inEm(20);
const originWidth = 12;
const longestNotes = 40;
const shortText = 7.7;
const narrowestTable = inEm(740);
const step = 0.25;

const longest = (sizes: readonly number[]) => Math.max(0, ...sizes);
const sum = (sizes: readonly number[]) => sizes.reduce((total, size) => total + size, 0);

const textWidth = (text: string) =>
  sum([...text].map((character) => widthOfCharacter.get(character) ?? otherCharacter));
const breakingSpaces = /[^\S\u00a0\u202f]+/;
const wordWidth = (text: string) => longest(text.split(breakingSpaces).map(textWidth));

const sizeOf = (texts: readonly string[]): Size => ({
  word: longest(texts.map(wordWidth)),
  full: longest(texts.map(textWidth)),
});

function hitSize({ roll }: EntryTableRow['checks'][number], text: (value: string) => string): Size {
  const isSave = roll.type === 'save';
  const value = text(rollValue(isSave ? { ...roll, modifier: undefined } : roll));
  const mark = roll.circumstance
    ? Math.min(longestMark, markFrame + textWidth(roll.circumstance.short) * smallFont)
    : 0;
  if (isSave) {
    return { word: wordWidth(value) + mark, full: textWidth(value) + mark };
  }
  const button = textWidth(value) * smallFont + buttonFrame + mark;
  return { word: button, full: button };
}

function effectSize(rows: readonly EntryTableRow[], text: (value: string) => string): Size {
  const parts = rows.flatMap(({ name, checks, damage }) => {
    const lines =
      checks.length === 1 ? [[...checks[0]!.damage, ...damage]] : [...checks.map((check) => check.damage), damage];
    return lines.map((line) =>
      line.map((roll, index) => ({
        button: textWidth(text(roll.text)) * smallFont + buttonFrame,
        joined: index > 0 ? joiner : 0,
        note: roll.label && roll.label !== name ? ` ${text(roll.label)}` : '',
      })),
    );
  });
  return {
    word: longest(parts.flat().flatMap(({ button, joined, note }) => [joined + button, wordWidth(note) * smallFont])),
    full: longest(
      parts.map((line) => sum(line.map(({ button, note }) => button + textWidth(note) * smallFont + joiner))),
    ),
  };
}

function leastWidths(columns: readonly (Size & { title: number })[]): number[] {
  const widths = (text: number, word: number) =>
    columns.map((size) => Math.max(size.title, Math.min(text, size.full), Math.min(word, size.word)) + cellPadding);
  const isTooWide = (sizes: readonly number[]) => sum(sizes) > narrowestTable;

  let text = shortText;
  let word = longest(columns.map((size) => size.word));
  while (text > 0 && isTooWide(widths(text, word))) {
    text -= step;
  }
  while (word > 0 && isTooWide(widths(text, word))) {
    word -= step;
  }
  return widths(text, word);
}

// Why: every group is a table of its own, so the columns only line up when all get the same tracks.
export function sharedColumns({
  columns,
  titles,
  rows,
  text,
  titlesOf = () => [],
  originOf = () => '',
}: SharedColumnsOptions): {
  tracks: string;
  width: string;
} {
  const texts = (values: readonly (string | null)[]) =>
    values.flatMap((value) => (value === null ? [] : [text(value)]));
  const hits = rows.flatMap((row) => row.checks.map((check) => hitSize(check, text)));
  const notes = rows.map(({ properties, marks }) =>
    [...(properties === null ? [] : [properties]), ...texts(marks.map(({ label }) => label))].join(', '),
  );
  const rowTitles = sizeOf(rows.flatMap(titlesOf));
  const content: Record<EntryColumnId, Size> = {
    name: {
      word: longest([
        rowTitles.word,
        ...rows.flatMap((row) => [wordWidth(text(row.name)), wordWidth(originOf(row)) * smallFont]),
      ]),
      full: longest([
        originWidth,
        rowTitles.full,
        ...rows.map(({ name, marks }) => textWidth(text(name)) + marks.length * star),
      ]),
    },
    time: sizeOf(texts(rows.map(({ time }) => time))),
    range: sizeOf(texts(rows.map(({ range }) => range))),
    hit: { word: longest(hits.map(({ word }) => word)), full: longest(hits.map(({ full }) => full)) },
    damage: effectSize(rows, text),
    properties: { word: sizeOf(notes).word, full: sizeOf(notes.map((one) => one.slice(0, longestNotes))).full },
  };
  const sizes = columns.map((column) => ({ ...content[column], title: textWidth(titles[column]) * smallFont }));
  const least = leastWidths(sizes);
  const full = sizes.map((size) => Math.max(size.title, size.full) + cellPadding);
  return {
    tracks: full.map((width, index) => `minmax(${least[index]!.toFixed(3)}em, ${width.toFixed(3)}fr)`).join(' '),
    width: `${sum(full).toFixed(3)}em`,
  };
}
