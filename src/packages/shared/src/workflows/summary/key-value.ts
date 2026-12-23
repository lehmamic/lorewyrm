import type { CharacterDraft, DerivedStats } from '@lorewyrm/plugin-api';

import { boundNumber } from '../../character-sheet/bind-value';
import { signed } from '../../character-sheet/signed';
import type { Localize } from '../../rule-engine/use-localize';

export type KeyValue = { text: string | null; modifier?: string; isMaximum?: boolean };

export function keyValue(key: string, character: CharacterDraft, stats: DerivedStats, localize: Localize): KeyValue {
  const text = stats.texts?.[key];
  if (text) {
    return { text: localize(text) };
  }
  const resource = stats.resources?.[key];
  if (resource) {
    return { text: String(resource.max), isMaximum: true };
  }
  const source = { character, stats };
  const value = boundNumber(`values.${key}`, source);
  const modifier = boundNumber(`values.${key}Modifier`, source);
  return {
    text: value === null ? null : String(value),
    ...(value === null || modifier === null ? {} : { modifier: signed(modifier) }),
  };
}
