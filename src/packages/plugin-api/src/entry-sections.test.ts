import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { entrySections } from './entry-sections.ts';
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

describe('entrySections', () => {
  it.each(cases)('$name', ({ types, views, entries, sections }) => {
    const result = entrySections(entries, {
      entryOf: (entry) => entry,
      types,
      views,
      compareNames: (left, right) => left.name.localeCompare(right.name, 'en'),
    });

    expect(
      result.map((section) => ({
        kind: section.kind,
        ...('type' in section ? { type: section.type } : {}),
        ...('group' in section ? { group: section.group.id } : {}),
        ids: section.items.map((entry) => entry.id),
      })),
    ).toEqual(sections);
  });
});
