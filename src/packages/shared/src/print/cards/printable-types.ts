import { EntryType } from '../../compendium/entry-type';

const printableTypes: readonly string[] = [EntryType.Spell, EntryType.Monster];

export function isPrintableType(type: string | null): type is string {
  return type !== null && printableTypes.includes(type);
}
