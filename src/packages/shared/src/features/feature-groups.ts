import type {
  DerivedStats,
  FindEntry,
  LocalizedText,
  ProgressionPoint,
  SheetAction,
  TracedEntry,
} from '@lorewyrm/plugin-api';
import { addedSource, ownedSource } from '@lorewyrm/plugin-api';

import { ownerOfKey } from './chosen-lists';

export const otherGroupId = '_other';

export type EntryGroup = { id: string; label: LocalizedText | null; entryIds: string[] };

export function groupedEntries(
  entryIds: readonly string[],
  { groups = [], entries = [] }: Pick<DerivedStats, 'groups' | 'entries'>,
): EntryGroup[] | null {
  const groupOf = new Map(entries.map(({ id, group }) => [id, group]));
  const known = groups.map(({ id, label }) => ({
    id: id as string,
    label: label as LocalizedText | null,
    entryIds: entryIds.filter((entryId) => groupOf.get(entryId) === id),
  }));
  const placed = new Set(known.flatMap((group) => group.entryIds));
  if (placed.size === 0) {
    return null;
  }
  const other = { id: otherGroupId, label: null, entryIds: entryIds.filter((id) => !placed.has(id)) };
  return [...known, other].filter((group) => group.entryIds.length > 0);
}

export function resourceKeysOf(
  entryId: string,
  actions: readonly SheetAction[] = [],
  find: FindEntry = () => null,
): string[] {
  const isOfEntry = (entry: string) => (find(entry)?.id ?? entry) === entryId;
  return [
    ...new Set(actions.flatMap(({ entry, resource }) => (entry && resource && isOfEntry(entry) ? [resource] : []))),
  ];
}

export type FeatureOrigin =
  { kind: 'entry'; entryId: string; step: ProgressionPoint | null } | { kind: 'added' } | null;

// Every entry that gives this one, directly or through one of its choices.
export function originIdsOf({ id, sources }: Pick<TracedEntry, 'id' | 'sources'>): string[] {
  const ids = sources.flatMap(({ from }) => {
    const entryId = from.includes('#') ? ownerOfKey(from) : from;
    return entryId?.includes(':') && entryId !== id ? [entryId] : [];
  });
  return [...new Set(ids)];
}

export function originOf({ id, sources }: Pick<TracedEntry, 'id' | 'sources'>): FeatureOrigin {
  for (const { from, step } of sources) {
    if (from === ownedSource || from === addedSource) {
      continue;
    }
    const entryId = from.includes('#') ? ownerOfKey(from) : from;
    if (entryId?.includes(':') && entryId !== id) {
      return { kind: 'entry', entryId, step: step ?? null };
    }
  }
  return sources.some(({ from }) => from === addedSource) ? { kind: 'added' } : null;
}
