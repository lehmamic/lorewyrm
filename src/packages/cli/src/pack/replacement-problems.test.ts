import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import { replacementProblems } from './replacement-problems.ts';

const entry = (id: string, ...replaces: string[]) =>
  ({ id, type: id.split(':')[1], name: { en: id }, ...(replaces.length > 0 ? { replaces } : {}) }) as Entry;

const [a, b, c] = ['dnd-2024:feat:a', 'dnd-2024:feat:b', 'dnd-2024:feat:c'];

describe('replaced ids of a package', () => {
  it('accepts a chain and an id that another pack of the package still has', () => {
    expect(replacementProblems([{ name: 'one', entries: [entry(c!, a!, b!)] }])).toEqual([]);
    expect(
      replacementProblems([
        { name: 'one', entries: [entry(c!, b!)] },
        { name: 'two', entries: [entry(b!, a!)] },
      ]),
    ).toEqual([]);
  });

  it('rejects a replaced id that is an entry of the same pack', () => {
    expect(replacementProblems([{ name: 'one', entries: [entry(b!, a!), entry(a!)] }])).toEqual([
      `one: ${b} replaces ${a}, which is still an entry of this pack`,
    ]);
  });

  it('rejects another type or rule system', () => {
    const problems = replacementProblems([{ name: 'one', entries: [entry(b!, 'dnd-2024:spell:a', 'chess:feat:a')] }]);

    expect(problems).toEqual([
      `one: ${b} replaces dnd-2024:spell:a, which has another type or rule system`,
      `one: ${b} replaces chess:feat:a, which has another type or rule system`,
    ]);
  });

  it('rejects two entries that replace the same id across packs', () => {
    const packs = [
      { name: 'one', entries: [entry(b!, a!)] },
      { name: 'two', entries: [entry(c!, a!)] },
    ];

    expect(replacementProblems(packs)).toEqual([`${a} is replaced by more than one entry: ${b} (one), ${c} (two)`]);
  });

  it('reports a circle across packs once', () => {
    const packs = [
      { name: 'one', entries: [entry(b!, a!)] },
      { name: 'two', entries: [entry(c!, b!)] },
      { name: 'three', entries: [entry(a!, c!)] },
    ];

    expect(replacementProblems(packs)).toEqual([`the replacements form a circle: ${a} -> ${b} -> ${c} -> ${a}`]);
  });
});
