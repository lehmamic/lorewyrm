import type { PluginPack } from '@lorewyrm/plugin-api';

import type { RulePluginSource } from './use-rule-plugin-bundle';

const packs = new WeakMap<RulePluginSource, PluginPack | null>();

function parsePack(pack: string): PluginPack | null {
  try {
    return JSON.parse(pack) as PluginPack;
  } catch {
    return null;
  }
}

export function packOf(source: RulePluginSource | null | undefined): PluginPack | null {
  if (!source) {
    return null;
  }
  const known = packs.get(source);
  if (known !== undefined) {
    return known;
  }
  const pack = parsePack(source.pack);
  packs.set(source, pack);
  return pack;
}
