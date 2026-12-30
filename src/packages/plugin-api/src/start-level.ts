import type { PluginManifest, PluginPack } from './v1/schema-types.ts';

export function startLevelErrors(
  { maxStartLevel = 1 }: Pick<PluginManifest, 'maxStartLevel'>,
  pack: PluginPack,
): string[] {
  return maxStartLevel > 1 && !pack.workflows?.some(({ kind }) => kind === 'advance')
    ? ['maxStartLevel needs a workflow of the kind advance, the creation goes through its level-ups']
    : [];
}
