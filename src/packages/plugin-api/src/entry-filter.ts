import type { Entry, EntryFilter } from './v1/schema-types.ts';

export type FindEntry = (id: string) => Entry | null;

export function matchesTags(
  entry: Pick<Entry, 'tags'>,
  { tags, anyTags }: Pick<EntryFilter, 'tags' | 'anyTags'>,
): boolean {
  return (
    (!tags || tags.every((tag) => entry.tags?.includes(tag))) &&
    (!anyTags || anyTags.some((tag) => entry.tags?.includes(tag)))
  );
}

export function matchesFilter(entry: Entry, filter: EntryFilter | undefined): boolean {
  const { types, tags, anyTags, ids, exceptIds } = filter ?? {};
  return (
    (!types || types.includes(entry.type)) &&
    matchesTags(entry, { tags, anyTags }) &&
    (!ids || ids.includes(entry.id)) &&
    !exceptIds?.includes(entry.id)
  );
}
