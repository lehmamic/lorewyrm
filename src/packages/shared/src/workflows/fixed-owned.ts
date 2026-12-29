import {
  addedSource,
  type CharacterDraft,
  choiceKey,
  matchesFilter,
  type OpenChoice,
  type OwnedOption,
  type TracedEntry,
} from '@lorewyrm/plugin-api';

import { traceEntries } from '../rule-engine/character-entries';
import type { PackFind } from '../rule-engine/pack-find';
import type { Localize } from '../rule-engine/use-localize';

export type ShownOwnedOption = OwnedOption & { originEntryId?: string };

type Fixed = { find: PackFind; localize: Localize; additionOriginOf: (entryId: string) => string | undefined };

// Given by an entry or added by the game master, a key with # is a choice.
const isFixed = ({ from }: TracedEntry['sources'][number]) =>
  from === addedSource || (from.includes(':') && !from.includes('#'));

function originOfFixed(
  { id, sources }: TracedEntry,
  isWanted: (role: string | undefined) => boolean,
  { find, localize, additionOriginOf }: Fixed,
): Pick<ShownOwnedOption, 'origin' | 'originEntryId'> | null {
  const granted = sources.find(({ from, role }) => from.includes(':') && !from.includes('#') && isWanted(role));
  const root = granted && find(granted.root);
  const isAdded = sources.some(({ from, role }) => from === addedSource && isWanted(role));
  const origin = root ? localize(root.name) : isAdded ? additionOriginOf(id) : undefined;
  return origin ? { origin, originEntryId: root ? granted.root : undefined } : null;
}

// A plugin may list the same entry under an id of its own, so the name counts too.
export function isShownBelow({ id, label }: OwnedOption, shownBelow: ReadonlySet<string> | undefined): boolean {
  return shownBelow !== undefined && (shownBelow.has(id) || shownBelow.has(label));
}

export function fixedOwned(
  { key, choice }: OpenChoice,
  character: CharacterDraft,
  find: PackFind,
  localize: Localize,
  additionOriginOf: (entryId: string) => string | undefined,
): ShownOwnedOption[] {
  const { entryLevels } = find;
  const isLevelChoice = entryLevels && key === choiceKey(entryLevels.workflow, entryLevels.choice);
  if (isLevelChoice || choice.type !== 'pick' || choice.options || !choice.from?.types) {
    return [];
  }
  const { types, tags, anyTags } = choice.from;
  return traceEntries(character, find).flatMap((traced) => {
    const { id, entry } = traced;
    if (!entry || !matchesFilter(entry, { types, tags, anyTags })) {
      return [];
    }
    const source = originOfFixed(traced, (role) => role === choice.grantAs, { find, localize, additionOriginOf });
    return source ? [{ id, label: localize(entry.name), ...source }] : [];
  });
}

export type FixedGrant = ShownOwnedOption & { type: string; sources: readonly string[]; hasRole: boolean };

export function fixedGrants(character: CharacterDraft, fixed: Fixed): FixedGrant[] {
  return traceEntries(character, fixed.find).flatMap((traced) => {
    const { id, entry } = traced;
    const source = entry && originOfFixed(traced, () => true, fixed);
    const sources = traced.sources.map(({ from }) => from);
    const hasRole = traced.sources.some((one) => isFixed(one) && one.role !== undefined);
    return source ? [{ id, label: fixed.localize(entry.name), type: entry.type, sources, hasRole, ...source }] : [];
  });
}
