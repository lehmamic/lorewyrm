import { matchesTags } from './character-entries.ts';
import type { Entry, EntryView, EntryViewGroup } from './v1/schema-types.ts';

export function groupOf(view: Pick<EntryView, 'groups'>, entry: Pick<Entry, 'tags'>): EntryViewGroup | null {
  return view.groups?.find((group) => matchesTags(entry, group)) ?? null;
}
