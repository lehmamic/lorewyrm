import type { PluginPack } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';

const detailsPath = 'data.details.';

export function isPlayerText(bind: string | undefined): boolean {
  return bind?.startsWith(detailsPath) === true;
}

export function detailText(bind: string, text: string, pack: PluginPack, localize: Localize): string {
  const detail = (pack.workflows ?? [])
    .flatMap(({ steps }) => steps.flatMap((step) => step.fields ?? []))
    .find(({ id }) => bind === `${detailsPath}${id}`);
  const option = detail?.options?.find(({ id }) => id === text);
  return option ? localize(option.label) : text;
}
