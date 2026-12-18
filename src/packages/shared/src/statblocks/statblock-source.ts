export const StatblockSourceKind = {
  Entry: 'entry' as StatblockSourceKind,
  Statblock: 'statblock' as StatblockSourceKind,
  Npc: 'npc' as StatblockSourceKind,
};
export type StatblockSourceKind = 'entry' | 'statblock' | 'npc';

export type StatblockSource = { kind: StatblockSourceKind; id: string; name: string };
