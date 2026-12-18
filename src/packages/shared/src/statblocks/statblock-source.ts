export const StatblockSourceKind = {
  Entry: 'entry' as StatblockSourceKind,
  Statblock: 'statblock' as StatblockSourceKind,
};
export type StatblockSourceKind = 'entry' | 'statblock';

export type StatblockSource = { kind: StatblockSourceKind; id: string; name: string };
