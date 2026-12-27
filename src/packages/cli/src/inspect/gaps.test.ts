import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import { entry, writePack } from '../test/fixtures.ts';
import { findGaps } from './gaps.ts';
import { entriesOf } from './inspected-package.ts';
import { readPackage } from './read-package.ts';
import { indexEntries, relationsOf } from './relations.ts';

async function gapsOf(entries: Entry[], context?: Entry[], books?: Parameters<typeof writePack>[1]) {
  const inspected = await readPackage(writePack(entries, books));
  const index = indexEntries([...(context ?? []), ...entriesOf(inspected)]);
  return findGaps(inspected, { index, relations: relationsOf(index), isPluginKnown: context !== undefined }).map(
    ({ kind, entryId, isHint }) => `${isHint ? 'hint ' : ''}${kind} ${entryId}`,
  );
}

const subclassChoice = (slug: string): Partial<Entry> => ({
  progression: {
    track: 'level',
    steps: [
      { at: 3, choices: [{ id: 'subclass', type: 'pick', count: 1, from: { types: ['subclass'], tags: [slug] } }] },
    ],
  },
});
const subclass = (slug: string, owner: string) =>
  entry(`test:subclass:${slug}`, { tags: [owner], data: { class: `test:class:${owner}` } });

describe('findGaps', () => {
  it('finds a class without a subclass', async () => {
    const classes = ['mage', 'thief'].map((slug) => entry(`test:class:${slug}`, subclassChoice(slug)));

    expect(await gapsOf([...classes, subclass('evoker', 'mage')], [])).toEqual([
      'empty-choice test:class:thief',
      'hint no-members test:class:thief',
    ]);
    expect(await gapsOf([...classes, subclass('evoker', 'mage'), subclass('spy', 'thief')], [])).toEqual([]);
  });

  it('accepts entries of the other packages', async () => {
    const thief = entry('test:class:thief', subclassChoice('thief'));

    expect(await gapsOf([thief], [subclass('spy', 'thief')])).toEqual([]);
  });

  it('finds unknown ids in rules, texts and books', async () => {
    const light = entry('test:spell:light', {
      grants: [{ type: 'entry', entry: 'test:feat:unknown' }],
      description: { en: 'See [it](entry:test:spell:gone).', de: 'Text.' },
      prerequisites: { has: 'test:spell:light' },
    });
    const books = [
      {
        source: 'free',
        chapters: [
          {
            id: 'one',
            title: { en: 'One', de: 'Eins' },
            sections: [
              { id: 'a', title: { en: 'A', de: 'A' }, text: { en: '[x](entry:test:spell:lost)', de: 'Text' } },
            ],
          },
        ],
      },
    ];

    expect(await gapsOf([light], [], { books })).toEqual([
      'unknown-reference test:spell:light',
      'unknown-reference test:spell:light',
      'unknown-reference undefined',
    ]);
    expect(await gapsOf([light], [entry('test:feat:unknown'), entry('test:spell:gone')])).toEqual([]);
  });

  it('is unsure about unknown ids of a content pack without its plugin', async () => {
    const light = entry('test:spell:light', { grants: [{ type: 'entry', entry: 'test:feat:unknown' }] });

    expect(await gapsOf([light])).toEqual(['hint unknown-reference test:spell:light']);
  });

  it('finds missing texts', async () => {
    expect(
      await gapsOf([
        entry('test:spell:a', { name: { en: 'A' } }),
        entry('test:spell:b', { description: { en: 'B' }, untranslated: ['de'] }),
        entry('test:spell:c', { description: undefined }),
        entry('test:spell:d', { summary: undefined }),
        entry('test:spell:e', { summary: { en: 'Short.' } }),
      ]),
    ).toEqual([
      'missing-translation test:spell:a',
      'hint untranslated test:spell:b',
      'hint missing-description test:spell:c',
      'hint missing-summary test:spell:d',
      'missing-translation test:spell:e',
    ]);
  });

  it('finds an entry that nothing leads to when most of its type are granted', async () => {
    const features = ['a', 'b', 'c'].map((slug) => entry(`test:feature:${slug}`));
    const grants = (slugs: string[]) =>
      entry('test:class:mage', { grants: slugs.map((slug) => ({ type: 'entry', entry: `test:feature:${slug}` })) });

    expect(await gapsOf([grants(['a', 'b']), ...features])).toEqual(['hint unreachable test:feature:c']);
    expect(await gapsOf([grants(['a']), ...features])).toEqual([]);
  });
});
