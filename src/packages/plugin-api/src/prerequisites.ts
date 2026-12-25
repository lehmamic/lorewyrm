import type { CharacterDraft, CharacterEntry, Prerequisite } from './v1/schema-types.ts';

function hasEntry(entries: readonly CharacterEntry[], id: string): boolean {
  return entries.some((entry) => entry.id === id || hasEntry(entry.children ?? [], id));
}

export function meetsPrerequisite(prerequisite: Prerequisite, character: CharacterDraft): boolean {
  if ('all' in prerequisite) {
    return prerequisite.all.every((part) => meetsPrerequisite(part, character));
  }
  if ('any' in prerequisite) {
    return prerequisite.any.some((option) => meetsPrerequisite(option, character));
  }
  if ('not' in prerequisite) {
    return !meetsPrerequisite(prerequisite.not, character);
  }
  if ('has' in prerequisite) {
    return hasEntry([...character.entries, ...(character.additions ?? [])], prerequisite.has);
  }
  const value = character.values[prerequisite.value] ?? (prerequisite.value === 'level' ? character.level : undefined);
  return value !== undefined && value >= prerequisite.min;
}
