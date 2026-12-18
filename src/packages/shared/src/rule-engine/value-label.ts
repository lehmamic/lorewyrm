import type { PluginPack } from '@dm-tool/system-api';

import type { Localize } from './use-localize';

export function valueLabel(pack: PluginPack, key: string, localize: Localize): string {
  const definition = pack.values?.[key];
  return definition ? localize(definition.label) : key;
}
