import { describe, expect, it } from 'vitest';

import { splitCardText } from './split-card-text';

const limits = { first: 200, following: 260 };
const words = (text: string) => text.split(/\s+/).filter(Boolean);
const sentence = (index: number) => `Sentence ${index} tells what the spell does to its target.`;

describe('splitCardText', () => {
  it('keeps a short text on one card', () => {
    expect(splitCardText('You hurl a mote of fire.', limits)).toEqual(['You hurl a mote of fire.']);
    expect(splitCardText('', limits)).toEqual(['']);
  });

  it('splits between paragraphs first', () => {
    const paragraphs = ['A'.repeat(120), 'B'.repeat(120), 'C'.repeat(60)];

    expect(splitCardText(paragraphs.join('\n\n'), limits)).toEqual([
      paragraphs[0],
      `${paragraphs[1]}\n\n${paragraphs[2]}`,
    ]);
  });

  it('splits a long paragraph between sentences and loses nothing', () => {
    const text = Array.from({ length: 20 }, (_, index) => sentence(index)).join(' ');

    const cards = splitCardText(text, limits);

    expect(cards.length).toBeGreaterThan(3);
    expect(cards.every((card) => card.endsWith('.') && card.length <= limits.following)).toBe(true);
    expect(words(cards.join(' '))).toEqual(words(text));
  });

  it('splits a sentence that is longer than a card between words', () => {
    const text = Array.from({ length: 150 }, (_, index) => `word${index}`).join(' ');

    expect(words(splitCardText(text, limits).join(' '))).toEqual(words(text));
  });

  it('repeats the head of a table and keeps every row once', () => {
    const head = '| d6 | Effect |\n|---|---|';
    const rows = Array.from({ length: 12 }, (_, index) => `| ${index} | Effect number ${index} |`);

    const cards = splitCardText(`Roll once.\n\n${head}\n${rows.join('\n')}`, limits);

    expect(cards.length).toBeGreaterThan(1);
    expect(cards.slice(1).every((card) => card.startsWith(head))).toBe(true);
    expect(cards.flatMap((card) => card.split('\n').filter((line) => /^\| \d/.test(line)))).toEqual(rows);
  });

  it('splits a list between its items', () => {
    const items = Array.from({ length: 10 }, (_, index) => `- ${sentence(index)}`);

    const cards = splitCardText(items.join('\n'), limits);

    expect(cards.flatMap((card) => card.split('\n'))).toEqual(items);
  });
});
