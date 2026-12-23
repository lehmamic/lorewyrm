export const EntryContentKind = {
  Card: 'card' as const,
  Statblock: 'statblock' as const,
  Other: 'other' as const,
};
export type EntryContentKind = 'card' | 'statblock' | 'other';
