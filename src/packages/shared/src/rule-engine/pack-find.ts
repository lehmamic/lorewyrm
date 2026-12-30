import { type EntryLevels, entryLevelsOf, type FindEntry, type PluginPack } from '@lorewyrm/plugin-api';

export type PackFind = FindEntry & { readonly entryLevels: EntryLevels | undefined };

export function packFind(find: FindEntry, pack: Pick<PluginPack, 'workflows'>): PackFind {
  return Object.assign((id: string) => find(id), { entryLevels: entryLevelsOf(pack) });
}
