import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { type EntrySection, entrySections, listedEntrySections } from './entry-sections.ts';
import type { Entry, EntryViews } from './v1/schema-types.ts';

type Case = {
  name: string;
  types?: string[];
  views: EntryViews;
  entries: (Pick<Entry, 'id' | 'type' | 'tags' | 'data'> & { name: string })[];
  sections: { kind: string; type?: string; group?: string; ids: string[] }[];
};

const cases = JSON.parse(
  readFileSync(new URL('../fixtures/entry-order-cases.json', import.meta.url), 'utf8'),
) as Case[];

const sectionsOf = ({ types, views, entries }: Case) =>
  entrySections(entries, {
    entryOf: (entry) => entry,
    types,
    views,
    compareNames: (left, right) => left.name.localeCompare(right.name, 'en'),
  });

const described = (result: EntrySection<Case['entries'][number]>[]) =>
  result.map((section) => ({
    kind: section.kind,
    ...('type' in section ? { type: section.type } : {}),
    ...('group' in section ? { group: section.group.id } : {}),
    ids: section.items.map((entry) => entry.id),
  }));

describe('entrySections', () => {
  it.each(cases)('$name', (given) => {
    expect(described(sectionsOf(given))).toEqual(given.sections);
  });
});

describe('listedEntrySections', () => {
  // A list of a server holds only entries of the types it asked for.
  const listable = cases.filter(({ types, entries }) => entries.every(({ type }) => types?.includes(type)));

  it('has cases to check', () => {
    expect(listable.length).toBeGreaterThan(5);
  });

  it.each(listable)('finds the headings of an ordered list again: $name', (given) => {
    const listed = sectionsOf(given).flatMap((section) => section.items);

    expect(described(listedEntrySections(listed, { entryOf: (entry) => entry, views: given.views }))).toEqual(
      given.sections,
    );
  });
});
