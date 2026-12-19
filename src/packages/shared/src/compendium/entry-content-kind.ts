export const EntryContentKind = {
  Spell: 'spell' as const,
  Monster: 'monster' as const,
  Other: 'other' as const,
};
export type EntryContentKind = 'spell' | 'monster' | 'other';
