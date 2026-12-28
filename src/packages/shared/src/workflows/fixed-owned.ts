import {
  addedSource,
  type CharacterDraft,
  type Choice,
  type FindEntry,
  matchesFilter,
  type OwnedOption,
  type TracedEntry,
  traceEntries,
} from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';

export type ShownOwnedOption = OwnedOption & { originEntryId?: string };

// What an entry gives and not a choice, or what the game master added.
type Fixed = { find: FindEntry; localize: Localize; additionOriginOf: (entryId: string) => string | undefined };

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

// A plugin may give what it only informs about an id of its own, then the name says that it is the same.
export function isShownBelow({ id, label }: OwnedOption, shownBelow: ReadonlySet<string> | undefined): boolean {
  return shownBelow !== undefined && (shownBelow.has(id) || shownBelow.has(label));
}

export function fixedOwned(
  choice: Choice,
  character: CharacterDraft,
  find: FindEntry,
  localize: Localize,
  additionOriginOf: (entryId: string) => string | undefined,
): ShownOwnedOption[] {
  if (choice.type !== 'pick' || choice.options || !choice.from?.types) {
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

// from names the entries that give it, hasRole says that it comes in a role such as a cantrip.
export type FixedGrant = ShownOwnedOption & { type: string; from: readonly string[]; hasRole: boolean };

export function fixedGrants(character: CharacterDraft, fixed: Fixed): FixedGrant[] {
  return traceEntries(character, fixed.find).flatMap((traced) => {
    const { id, entry, sources } = traced;
    const source = entry && originOfFixed(traced, () => true, fixed);
    const from = sources.map((one) => one.from);
    const hasRole = sources.some((one) => isFixed(one) && one.role !== undefined);
    return source ? [{ id, label: fixed.localize(entry.name), type: entry.type, from, hasRole, ...source }] : [];
  });
}
