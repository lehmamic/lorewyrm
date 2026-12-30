import {
  type CharacterDraft,
  characterEntryIds as entryIdsAt,
  type OpenChoice,
  openChoices as openChoicesAt,
  type TracedEntry,
  traceEntries as traceEntriesAt,
} from '@lorewyrm/plugin-api';

import type { PackFind } from './pack-find';

export function traceEntries(character: CharacterDraft, find: PackFind): TracedEntry[] {
  return traceEntriesAt(character, find, find.entryLevels);
}

export function openChoices(character: CharacterDraft, find: PackFind): OpenChoice[] {
  return openChoicesAt(character, find, find.entryLevels);
}

export function characterEntryIds(character: CharacterDraft, find: PackFind): string[] {
  return entryIdsAt(character, find, find.entryLevels);
}
