import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { schemaErrors } from '../schema-errors.ts';
import { contentPackProblems } from './content-pack-problems.ts';

const samples = join(import.meta.dirname, '../../../plugin-api/fixtures/content-packs');
const copies: string[] = [];

type Section = { id: string; title: Record<string, string>; text: Record<string, string>; untranslated?: string[] };
type Pack = {
  manifest: {
    facets: Record<string, unknown>[];
    values?: Record<string, unknown>;
    sources: { id: string; published?: string; cover?: string }[];
  };
  entries: Record<string, unknown>[];
  books: { source: string; chapters: { id: string; sections: Section[] }[] }[];
};

function copyOf(name: string, change: (pack: Pack) => void): string {
  const directory = mkdtempSync(join(tmpdir(), 'content-pack-'));
  copies.push(directory);
  cpSync(join(samples, name), directory, { recursive: true });
  const pack = JSON.parse(readFileSync(join(directory, 'pack.json'), 'utf8')) as Pack;
  change(pack);
  writeFileSync(join(directory, 'pack.json'), JSON.stringify(pack));
  return directory;
}

afterEach(() => {
  copies.splice(0).forEach((directory) => rmSync(directory, { recursive: true, force: true }));
});

describe('content packs', () => {
  it.each(['dnd-2024-sample', 'mausritter-sample'])('accepts the sample %s', (name) => {
    expect(contentPackProblems(join(samples, name))).toEqual([]);
  });

  it('accepts the invented classes for characters', () => {
    expect(contentPackProblems(join(samples, '../character-packs/dnd-2024-classes'))).toEqual([]);
  });

  it('rejects an entry without German name unless it is marked as untranslated', () => {
    const missing = copyOf('dnd-2024-sample', (pack) => {
      delete (pack.entries[0]!['name'] as Record<string, string>)['de'];
    });
    const marked = copyOf('dnd-2024-sample', (pack) => {
      delete (pack.entries[0]!['name'] as Record<string, string>)['de'];
      delete (pack.entries[0]!['description'] as Record<string, string>)['de'];
      delete (pack.entries[0]!['summary'] as Record<string, string>)['de'];
      pack.entries[0]!['untranslated'] = ['de'];
    });

    expect(contentPackProblems(missing)).toEqual(['dnd-2024:spell:ember-dart: the name has no de text']);
    expect(contentPackProblems(marked)).toEqual([]);
  });

  it('rejects a summary in a missing language and one longer than 300 characters', () => {
    const summaryOf = (summary: Record<string, string>) =>
      copyOf('dnd-2024-sample', (pack) => {
        pack.entries[0]!['summary'] = summary;
      });

    expect(contentPackProblems(summaryOf({ en: 'A dart.' }))).toEqual([
      'dnd-2024:spell:ember-dart: the summary has no de text',
    ]);
    expect(contentPackProblems(summaryOf({ en: 'x'.repeat(300), de: 'x'.repeat(300) }))).toEqual([]);
    expect(contentPackProblems(summaryOf({ en: 'x'.repeat(301), de: 'x' }))).toEqual([
      expect.stringContaining('/entries/0/summary/en'),
    ]);
  });

  it('rejects undeclared sources, missing images and duplicate ids', () => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.entries[0]!['sources'] = [{ source: 'unknown-book' }];
      (pack.entries[2]!['image'] as Record<string, string>)['file'] = 'missing.webp';
      pack.entries.push({ ...pack.entries[1]! });
    });

    expect(contentPackProblems(directory)).toEqual([
      'dnd-2024:spell:ember-dart: the source unknown-book is not declared in the manifest',
      'dnd-2024:monster:cave-toad: the image missing.webp is missing',
      'dnd-2024:spell:frost-veil: duplicate id',
    ]);
  });

  it.each([
    ['missing.png', undefined, 'the source sample-book: the image missing.png is missing'],
    ['huge.png', 2 * 1024 * 1024 + 1, 'the source sample-book: the image huge.png is larger than 2 MB'],
  ])('rejects the cover %s', (cover, bytes, problem) => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.manifest.sources.find(({ id }) => id === 'sample-book')!.cover = cover;
    });
    if (bytes) {
      writeFileSync(join(directory, 'images', cover), new Uint8Array(bytes));
    }

    expect(contentPackProblems(directory)).toEqual([problem]);
  });

  it('reports what a replacement gets wrong', () => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.entries[0]!['replaces'] = ['dnd-2024:spell:frost-veil'];
    });

    expect(contentPackProblems(directory)).toEqual([
      'dnd-2024-sample: dnd-2024:spell:ember-dart replaces dnd-2024:spell:frost-veil, which is still an entry of this pack',
    ]);
  });

  it('accepts a pack that only brings a book', () => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.entries = [];
    });

    expect(contentPackProblems(directory)).toEqual([]);
  });

  it('rejects broken books', () => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      const [open, book] = pack.books;
      open!.source = 'unknown-book';
      const [casting, schools] = book!.chapters[0]!.sections;
      casting!.text['en'] = [
        '![Map](images/missing.png)',
        '![Remote](https://example.com/map.png)',
        '[Nowhere](section:magic/unknown)',
        '[Spell](entry:ember-dart)',
      ].join(' ');
      casting!.text['de'] = 'Zauber.';
      schools!.id = casting!.id;
      schools!.text = { en: 'Schools.' };
    });

    expect(contentPackProblems(directory)).toEqual([
      'unknown-book: the source unknown-book is not declared in the manifest',
      'sample-book:magic/casting: duplicate section',
      'sample-book:magic/casting: the image missing.png is missing',
      'sample-book:magic/casting: the image https://example.com/map.png must be a file in images/',
      'sample-book:magic/casting: section:magic/unknown links to no section of the book',
      'sample-book:magic/casting: entry:ember-dart is no link to a compendium entry',
      'sample-book:magic/casting: the text has no de text',
    ]);
  });

  it('rejects an entry that holds itself', () => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.entries[0]!['contents'] = [{ entry: 'dnd-2024:spell:ember-dart', quantity: 1 }];
    });

    expect(contentPackProblems(directory)).toEqual([
      "entry 'dnd-2024:spell:ember-dart' holds itself, take it out of its contents",
    ]);
  });

  it('checks the heading of a section link against the text of the language of the link', () => {
    const linking = (slugs: { en: string; de: string }, untranslated: boolean) =>
      contentPackProblems(
        copyOf('dnd-2024-sample', (pack) => {
          const [casting, schools] = pack.books.find(({ source }) => source === 'sample-book')!.chapters[0]!.sections;
          casting!.text = {
            en: `[Schools](section:magic/schools#${slugs.en})`,
            de: `[Schulen](section:magic/schools#${slugs.de})`,
          };
          schools!.text = { en: '## Open flame\n\n## ![](images/cave-toad.png)', de: '## Offene Flämme' };
          if (untranslated) {
            delete schools!.text['de'];
            schools!.untranslated = ['de'];
          }
        }),
      );
    const problem = (slug: string, language: string) =>
      `sample-book:magic/casting: section:magic/schools#${slug} links to no heading of the '${language}' text of the section`;

    expect(linking({ en: 'open-flame', de: 'offene-fl%C3%A4mme' }, false)).toEqual([]);
    expect(linking({ en: 'open-flame', de: 'open-flame' }, true)).toEqual([]);
    expect(linking({ en: 'open-flame', de: 'open-flame' }, false)).toEqual([problem('open-flame', 'de')]);
    expect(linking({ en: 'gone', de: 'offene-flämme' }, true)).toEqual([
      problem('gone', 'en'),
      problem('offene-flämme', 'en'),
    ]);
    expect(linking({ en: '', de: '%zz' }, false)).toEqual([problem('', 'en'), problem('%zz', 'de')]);
  });

  it('rejects a facet that is declared twice', () => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.manifest.facets.push({ ...pack.manifest.facets[0]! });
    });

    expect(contentPackProblems(directory)).toEqual(['the facet spell.level is declared twice']);
  });

  it('takes a name for a value of the pack in every language of the pack', () => {
    const named = (values: Record<string, unknown>) =>
      contentPackProblems(
        copyOf('dnd-2024-sample', (pack) => {
          pack.manifest.values = values;
        }),
      );

    expect(named({ 'lantern.charges': { label: { en: 'Lantern charges', de: 'Laternenladungen' } } })).toEqual([]);
    expect(named({ lanternCharges: { label: { en: 'Lantern charges' } } })).toEqual([
      'the value lanternCharges: the name has no de text',
    ]);
    expect(named({ lanternCharges: { label: { en: 'Lantern charges', de: ' ' } } })).toEqual([
      'the value lanternCharges: the name has no de text',
    ]);
    expect(named({ lanternCharges: { label: { en: 'Charges', de: 'Ladungen' }, max: 3 } })).toEqual([
      expect.stringContaining('/manifest/values/lanternCharges'),
    ]);
    expect(named({ 'Lantern Charges': { label: { en: 'Charges', de: 'Ladungen' } } })).not.toEqual([]);
  });

  it('rejects a facet with values and entryType', () => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.manifest.facets[0]!['entryType'] = 'spell';
    });

    expect(contentPackProblems(directory)).toEqual(["facet 'spell.level' has values and entryType, use only one"]);
  });

  it.each([
    ['2025-03', []],
    ['2024-02-29', []],
    ['2025-02-29', ["the source sample-book: published '2025-02-29' is no date"]],
    ['2025-13', [expect.stringContaining('/manifest/sources/1/published must match pattern')]],
  ])('checks that a book published on %s has a real date', (published, problems) => {
    const directory = copyOf('dnd-2024-sample', (pack) => {
      pack.manifest.sources.find(({ id }) => id === 'sample-book')!.published = published;
    });

    expect(contentPackProblems(directory)).toEqual(problems);
  });

  it('rejects a source kind outside srd and book', () => {
    const manifest = JSON.parse(readFileSync(join(samples, 'mausritter-sample', 'pack.json'), 'utf8')) as {
      manifest: { sources: { kind: string }[] };
    };
    manifest.manifest.sources[0]!.kind = 'magazine';

    expect(schemaErrors('ContentPack', manifest)).not.toEqual([]);
  });
});
