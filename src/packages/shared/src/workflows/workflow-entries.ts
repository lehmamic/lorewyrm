import { type CharacterDraft, type Entry, type EntryFilter, matchesFilter, type PluginPack } from '@dm-tool/system-api';

function typeOf(entryId: string): string | undefined {
  return entryId.split(':')[1];
}

export function offeredEntries(
  pack: PluginPack,
  filter: EntryFilter | undefined,
  offered?: readonly string[],
): Entry[] {
  return pack.entries.filter((entry) => matchesFilter(entry, filter) && (!offered || offered.includes(entry.id)));
}

export function ownedIdsOfStep(pack: PluginPack, filter: EntryFilter | undefined, character: CharacterDraft): string[] {
  const known = new Map(pack.entries.map((entry) => [entry.id, entry]));
  return character.entries
    .map((owned) => owned.id)
    .filter((id) => {
      const entry = known.get(id);
      return entry ? matchesFilter(entry, filter) : (filter?.types?.includes(typeOf(id) ?? '') ?? false);
    });
}
