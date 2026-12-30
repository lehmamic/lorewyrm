import type { PluginPack, SheetField } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';
import type { BoundValue } from './bind-value';
import { detailText } from './detail-text';
import { numberText } from './signed';

export function boundText(field: SheetField, bound: BoundValue | null, pack: PluginPack, localize: Localize) {
  switch (bound?.kind) {
    case 'value':
      return detailText(field.bind, numberText(field, bound.value), pack, localize);
    case 'text':
      return localize(bound.text);
    default:
      return null;
  }
}
