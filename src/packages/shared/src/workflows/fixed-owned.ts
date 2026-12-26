import {
  addedSource,
  type CharacterDraft,
  type Choice,
  type FindEntry,
  matchesFilter,
  type OwnedOption,
  traceEntries,
} from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';

export type ShownOwnedOption = OwnedOption & { originEntryId?: string };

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
  return traceEntries(character, find).flatMap(({ id, entry, sources }) => {
    if (!entry || !matchesFilter(entry, { types, tags, anyTags })) {
      return [];
    }
    const granted = sources.find(
      ({ from, role }) => from.includes(':') && !from.includes('#') && role === choice.grantAs,
    );
    const root = granted && find(granted.root);
    const isAdded = sources.some(({ from, role }) => from === addedSource && role === choice.grantAs);
    const origin = root ? localize(root.name) : isAdded ? additionOriginOf(id) : undefined;
    return origin ? [{ id, label: localize(entry.name), origin, originEntryId: root ? granted.root : undefined }] : [];
  });
}
