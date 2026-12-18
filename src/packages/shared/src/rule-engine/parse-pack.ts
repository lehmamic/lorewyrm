import type { PluginPack } from '@dm-tool/system-api';

export function parsePack(pack: string | undefined): PluginPack | null {
  try {
    return pack === undefined ? null : (JSON.parse(pack) as PluginPack);
  } catch {
    return null;
  }
}
