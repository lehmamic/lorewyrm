import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import { copyOfMausritter, editJson, entry, temporaryFolder, writePack } from '../test/fixtures.ts';
import { comparePackages } from './compare-packages.ts';
import { compareWithReference, readReference } from './compare-reference.ts';
import { entriesOf } from './inspected-package.ts';
import { readPackage } from './read-package.ts';
import { indexEntries, relationsOf } from './relations.ts';

function referenceFile(text: string): string {
  const file = join(temporaryFolder(), 'names.yaml');
  writeFileSync(file, text);
  return file;
}

async function compare(entries: Entry[], reference: string) {
  const inspected = await readPackage(writePack(entries));
  const index = indexEntries(entriesOf(inspected));
  return compareWithReference(inspected, readReference(referenceFile(reference)), {
    index,
    relations: relationsOf(index),
  });
}

describe('compareWithReference', () => {
  it('finds the type of a list and ignores case, apostrophes and the kind of a term', async () => {
    const { lists } = await compare(
      [
        entry('test:magic-item:cloak', { name: { en: 'Mage’s Cloak' } }),
        entry('test:magic-item:extra', { name: { en: 'Extra' } }),
        entry('test:ability:jump', { name: { en: 'Jump' } }),
      ],
      "magicItems: [mage's cloak, Lost Ring]\nabilities: ['Jump [Action]']\nplanets: [Mars]",
    );

    expect(lists).toMatchObject([
      { key: 'magicItems', type: 'magic-item', found: 1, missing: ['Lost Ring'], additional: [{ name: 'Extra' }] },
      { key: 'abilities', type: 'ability', found: 1, missing: [] },
      { key: 'planets', type: undefined, found: 0, missing: ['Mars'] },
    ]);
  });

  it('accepts a name that is split into several entries', async () => {
    const { lists } = await compare(
      ['Fire', 'Ice'].map((kind) => entry(`test:feat:gift-${kind.toLowerCase()}`, { name: { en: `Gift (${kind})` } })),
      'feats: [Gift]',
    );

    expect(lists[0]).toMatchObject({
      found: 1,
      split: [{ name: 'Gift', entries: ['Gift (Fire)', 'Gift (Ice)'] }],
      additional: [],
    });
  });

  it('finds features by owner and level', async () => {
    const feature = (slug: string, name: string, data = {}) =>
      entry(`test:feature:${slug}`, { name: { en: name }, data });
    const mage = entry('test:class:mage', {
      name: { en: 'Mage' },
      progression: {
        track: 'level',
        steps: [
          { at: 1, grants: [{ type: 'entry', entry: 'test:feature:spark' }] },
          { at: 3, choices: [{ id: 'path', type: 'pick', count: 1, from: { types: ['class'] } }] },
        ],
      },
    });

    const { lists } = await compare(
      [mage, feature('spark', 'Spark'), feature('trick', 'Trick', { class: 'mage' })],
      'features: [Mage/1/Spark, Mage/2/Spark, Mage/3/Mage Path, Mage/4/Flight, Mage/0/Trick]',
    );

    expect(lists[0]).toMatchObject({
      found: 2,
      otherLevel: [{ name: 'Mage/2/Spark', levels: [1] }],
      choices: ['Mage/3/Mage Path'],
      missing: ['Mage/4/Flight'],
      additional: [],
    });
  });

  it('counts only the entries of the source, with the name they have there', async () => {
    const both = [
      entry('test:spell:book', {
        name: { en: 'Book Name' },
        variants: [{ source: 'free', name: { en: 'Free Name' }, description: { en: 'x' } }],
      }),
      entry('test:spell:other', { sources: [{ source: 'paid' }] }),
    ];

    const { isLimitedToSource, lists } = await compare(both, 'source: free\nspells: [Free Name]');

    expect(isLimitedToSource).toBe(true);
    expect(lists[0]).toMatchObject({ found: 1, missing: [], additional: [] });
  });

  it('finds a feature by the name it has in the source', async () => {
    const free = { source: 'free', name: { en: 'Rage' }, description: { en: 'x' } };
    const feature = (slug: string, data = {}) =>
      entry(`test:feature:${slug}`, {
        name: { en: 'Book Rage' },
        sources: [{ source: 'paid' }],
        variants: [free],
        data,
      });
    const mage = entry('test:class:mage', {
      name: { en: 'Mage' },
      progression: { track: 'level', steps: [{ at: 1, grants: [{ type: 'entry', entry: 'test:feature:rage' }] }] },
    });

    const { lists } = await compare(
      [mage, feature('rage'), feature('other', { class: 'mage' })],
      'source: free\nfeatures: [Mage/1/Rage, Mage/0/Rage, Mage/1/Book Rage]',
    );

    expect(lists[0]).toMatchObject({ found: 2, missing: ['Mage/1/Book Rage'], additional: [] });
  });

  it('refuses a list with something else than text', () => {
    expect(() => readReference(referenceFile('spells: [Light, 42]'))).toThrow('the list "spells" holds 42');
    expect(() => readReference(referenceFile('spells: [Light]\nfeats: [null]'))).toThrow('the list "feats" holds null');
    expect(readReference(referenceFile('spells: [Light]\nedition: 5')).lists).toEqual({ spells: ['Light'] });
  });

  it('refuses a file without lists', () => {
    expect(() => readReference(referenceFile('source: free'))).toThrow('has no lists of names');
    expect(() => readReference(referenceFile('a: [b'))).toThrow('is no readable reference list');
  });
});

describe('comparePackages', () => {
  it('finds new, removed and changed entries and sections', async () => {
    const book = (text: string) => [
      {
        source: 'free',
        chapters: [
          {
            id: 'one',
            title: { en: 'One' },
            sections: [{ id: 'a', title: { en: 'A', de: 'A' }, text: { en: text, de: 'Text' } }],
          },
        ],
      },
    ];
    const before = await readPackage(
      writePack(
        [
          entry('test:spell:same', { data: { level: 1, school: 'x' } }),
          entry('test:spell:gone'),
          entry('test:spell:other', { data: { level: 1 }, tags: ['a'] }),
        ],
        { books: book('Old') },
      ),
    );
    const after = await readPackage(
      writePack(
        [
          entry('test:spell:same', { data: { school: 'x', level: 1 } }),
          entry('test:spell:fresh'),
          entry('test:spell:other', { data: { level: 2 }, description: { en: 'New.', de: 'Text.' } }),
        ],
        { books: book('New'), manifest: { version: '1.1.0' } },
      ),
    );

    expect(comparePackages(before, after, 'the old one')).toMatchObject({
      base: { version: '1.0.0' },
      isSamePackage: true,
      added: [{ id: 'test:spell:fresh' }],
      removed: [{ id: 'test:spell:gone' }],
      changed: [
        { id: 'test:spell:other', fields: ['description.en', 'data.level', 'tags'] },
        { id: 'free/one/a', fields: ['text.en'] },
      ],
      unchanged: 1,
    });
  });

  it('names the field of a changed value that is no object', async () => {
    const packWith = (text: unknown) =>
      readPackage(writePack([entry('test:spell:light', { data: { text } as never })]));
    const fieldsOf = async (before: unknown, after: unknown) =>
      comparePackages(await packWith(before), await packWith(after), 'before').changed.map(({ fields }) => fields);

    expect(await fieldsOf('Old', 'New')).toEqual([['data.text']]);
    expect(await fieldsOf(1, 2)).toEqual([['data.text']]);
    expect(await fieldsOf(['a', 'b'], ['a', 'c'])).toEqual([['data.text']]);
    expect(await fieldsOf({ en: 'Old' }, 'New')).toEqual([['data.text']]);
    expect(await fieldsOf({ en: 'Old' }, { en: 'New' })).toEqual([['data.text.en']]);
  });

  it('says what is not compared', async () => {
    const plugin = await readPackage(copyOfMausritter());
    const pack = await readPackage(writePack([]));

    expect(comparePackages(plugin, plugin, 'same').notes).toEqual([
      'The manifest, the code and the golden cases are not compared.',
    ]);
    expect(comparePackages(pack, pack, 'same', ['Other.']).notes).toEqual(['The manifest is not compared.', 'Other.']);
  });

  it('compares the other parts of a plugin and marks another package', async () => {
    const plugin = copyOfMausritter();
    const before = await readPackage(plugin);
    editJson<{ sheet: { sections: { label: { en: string } }[] } }>(join(plugin, 'pack.json'), ({ sheet }) => {
      sheet.sections[0]!.label.en = 'Renamed';
    });

    expect(comparePackages(before, await readPackage(plugin), 'before').changed).toEqual([
      { id: 'pack.json/sheet', name: 'sheet', type: 'plugin part', fields: ['sections'] },
    ]);
    expect(comparePackages(before, await readPackage(writePack([])), 'before').isSamePackage).toBe(false);
  });
});
