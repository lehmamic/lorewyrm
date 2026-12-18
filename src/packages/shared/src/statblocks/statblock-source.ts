export const StatblockSourceKind = {
  Entry: 'entry' as StatblockSourceKind,
  Statblock: 'statblock' as StatblockSourceKind,
  Character: 'character' as StatblockSourceKind,
  Npc: 'npc' as StatblockSourceKind,
};
export type StatblockSourceKind = 'entry' | 'statblock' | 'character' | 'npc';

export type StatblockSource = { kind: StatblockSourceKind; id: string; name: string };
