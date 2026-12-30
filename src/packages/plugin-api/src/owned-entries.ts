import type { CharacterEntry } from './v1/schema-types.ts';

export function ownedEntries(entries: readonly CharacterEntry[] = []): CharacterEntry[] {
  return entries.flatMap((entry) => [entry, ...ownedEntries(entry.children)]);
}
