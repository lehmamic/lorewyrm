import type {
  CharacterDraft,
  DerivedStats,
  FindEntry,
  LocalizedText,
  ProgressionPoint,
  SheetAction,
  SheetField,
  TracedEntry,
} from '@lorewyrm/plugin-api';
import { addedSource, ownedSource, purchasedRole } from '@lorewyrm/plugin-api';

import { traceEntries } from '../rule-engine/character-entries';
import type { PackFind } from '../rule-engine/pack-find';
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

export type Origin =
  | { kind: 'entry'; entryId: string; step: ProgressionPoint | null }
  | { kind: 'added' }
  | { kind: 'bought' }
  | { kind: 'own' };

export type RoleFilter = Pick<SheetField, 'roles' | 'exceptRoles'>;

export type FeatureOfChoice = (key: string) => string | undefined;

function fitsRoles(role: string | undefined, { roles, exceptRoles }: RoleFilter): boolean {
  return (!roles || roles.includes(role!)) && (role === undefined || !exceptRoles?.includes(role));
}

// Real entries come first, `own` only stands when nothing else does.
export function originsOf(
  { id, sources }: Pick<TracedEntry, 'id' | 'sources'>,
  filter: RoleFilter = {},
  featureOfChoice: FeatureOfChoice = () => undefined,
): Origin[] {
  const fitting = sources.filter(({ role }) => fitsRoles(role, filter));
  const entries = new Map<string, Origin>();
  let isAdded = false;
  let isBought = false;
  let isOwn = false;
  for (const { from, role, step } of fitting.length > 0 ? fitting : sources) {
    if (from === ownedSource && role === purchasedRole) {
      isBought = true;
      continue;
    }
    if (from === addedSource) {
      isAdded = true;
      continue;
    }
    const isChoice = from.includes('#');
    const entryId = isChoice ? (ownerOfKey(from) ?? featureOfChoice(from)) : from;
    if (from === ownedSource || (isChoice && !entryId)) {
      isOwn = true;
    } else if (entryId?.includes(':') && entryId !== id && !entries.has(entryId)) {
      entries.set(entryId, { kind: 'entry', entryId, step: step ?? null });
    }
  }
  const found: Origin[] = [
    ...entries.values(),
    ...(isAdded ? [{ kind: 'added' } as const] : []),
    ...(isBought ? [{ kind: 'bought' } as const] : []),
  ];
  return found.length === 0 && isOwn ? [{ kind: 'own' }] : found;
}

// Everything the character has, with the entries that its origins name.
export function idsWithOrigins(character: CharacterDraft, find: PackFind, featureOfChoice: FeatureOfChoice): string[] {
  return traceEntries(character, find).flatMap((traced) => [
    traced.id,
    ...originsOf(traced, {}, featureOfChoice).flatMap((origin) => (origin.kind === 'entry' ? origin.entryId : [])),
  ]);
}
