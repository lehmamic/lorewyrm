import { type CharacterDraft, type EntryFilter, type FindEntry, matchesFilter } from '@lorewyrm/plugin-api';

import { ownEntries } from './shop/purchases';

function typeOf(entryId: string): string | undefined {
  return entryId.split(':')[1];
}

export function ownedIdsOfStep(filter: EntryFilter | undefined, character: CharacterDraft, find: FindEntry): string[] {
  return ownEntries(character)
    .map((owned) => owned.id)
    .filter((id) => {
      const entry = find(id);
      return entry ? matchesFilter(entry, filter) : (filter?.types?.includes(typeOf(id) ?? '') ?? false);
    });
}
