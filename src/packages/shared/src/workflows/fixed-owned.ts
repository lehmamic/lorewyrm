import {
  type CharacterDraft,
  type Choice,
  type FindEntry,
  matchesFilter,
  type OwnedOption,
  traceEntries,
} from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';

export function fixedOwned(
  choice: Choice,
  character: CharacterDraft,
  find: FindEntry,
  localize: Localize,
): OwnedOption[] {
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
    const origin = granted && find(granted.root);
    return origin ? [{ id, label: localize(entry.name), origin: localize(origin.name) }] : [];
  });
}
