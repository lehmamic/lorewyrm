import type { PluginPack } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';

export function detailText(bind: string, text: string, pack: PluginPack, localize: Localize): string {
  const detail = (pack.workflows ?? [])
    .flatMap(({ steps }) => steps.flatMap((step) => step.fields ?? []))
    .find(({ id }) => bind === `data.details.${id}`);
  const option = detail?.options?.find(({ id }) => id === text);
  return option ? localize(option.label) : text;
}
