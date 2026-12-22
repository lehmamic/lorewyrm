import type { PluginPack } from '@lorewyrm/plugin-api';

import type { Localize } from './use-localize';

export function valueLabel(pack: PluginPack, key: string, localize: Localize): string {
  const definition = pack.values?.[key];
  return definition ? localize(definition.label) : key;
}
