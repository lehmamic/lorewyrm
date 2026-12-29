import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { completeEntries } from './entry-completion.ts';
import { toRuleEntry } from './testing/rule-entry.ts';
import type { ContentSource, Entry } from './v1/schema-types.ts';

type CompletionCase = { name: string; book: Entry; srd: Entry; expected: object };

const cases = JSON.parse(
  readFileSync(new URL('../fixtures/entry-completion-cases.json', import.meta.url), 'utf8'),
) as CompletionCase[];

const source = (id: string, kind: ContentSource['kind']): ContentSource => ({
  id,
  kind,
  name: { en: id },
  license: 'invented',
});
const sources = [source('field-guide', 'book'), source('open-rules', 'srd')];

const srd: Entry = {
  id: 'demo:item:lamp',
  type: 'item',
  name: { en: 'Lamp', de: 'Lampe' },
  wordForms: { en: ['Lamps'] },
  listForms: { en: ['Lamp'] },
  image: { file: 'lamp.png', alt: { en: 'A lamp' } },
};
const book: Entry = {
  id: srd.id,
  type: 'item',
  name: { en: 'Lamp' },
  sources: [{ source: 'field-guide' }],
  untranslated: ['de', 'fr'],
};

const complete = (entry: Entry, ...open: Entry[]) => completeEntries({ entries: [entry], sources }, open)[0]!;

describe('completeEntries', () => {
  it.each(cases.map((item) => [item.name, item] as const))('reads the shared case: %s', (_, item) => {
    expect(toRuleEntry(complete(item.book, item.srd))).toEqual(item.expected);
  });

  it('takes the forms and says which languages are still missing, but leaves out the image', () => {
    expect(complete(book, srd)).toEqual({
      ...book,
      name: srd.name,
      wordForms: srd.wordForms,
      listForms: srd.listForms,
      untranslated: ['fr'],
    });
    expect(complete({ ...book, omits: ['wordForms', 'listForms', 'name.de'] }, srd)).toEqual({
      ...book,
      omits: ['wordForms', 'listForms', 'name.de'],
    });
  });

  it('leaves an entry of the SRD and one that the SRD does not have alone', () => {
    const open = { ...book, sources: [{ source: 'open-rules' }] };

    expect(complete(open, srd)).toBe(open);
    expect(complete(book)).toBe(book);
  });

  it('completes only the variant of the book in an entry of the SRD', () => {
    const open = {
      ...book,
      sources: [{ source: 'open-rules' }],
      variants: [{ source: 'field-guide', description: { en: 'Book text.' } }],
    };

    const completed = complete(open, { ...srd, data: { weight: 1 } });

    expect(completed).toMatchObject({ name: book.name, data: { weight: 1 } });
    expect(completed.variants).toEqual([
      { ...open.variants[0], name: srd.name, wordForms: srd.wordForms, listForms: srd.listForms },
    ]);
  });

  it('takes the first SRD that has the entry', () => {
    expect(complete(book, srd, { ...srd, name: { en: 'Lamp', de: 'Laterne' } }).name).toEqual(srd.name);
  });
});
