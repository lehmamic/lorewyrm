import type { ChoiceOption, FindEntry } from '@lorewyrm/plugin-api';

import { entryPart, joinParts, type TextPart, textPart } from '../links/text-part';
import type { Localize } from '../rule-engine/use-localize';

export function optionContents({ grants = [] }: ChoiceOption, find: FindEntry, localize: Localize): TextPart[] {
  return joinParts(
    grants.flatMap((grant) => {
      if (grant.type === 'currency') {
        return [[textPart(`${grant.amount} ${grant.currency.toUpperCase()}`)]];
      }
      if (grant.type !== 'entry' || !find(grant.entry)) {
        return [];
      }
      const name = entryPart(grant.entry, find, localize);
      const quantity = grant.quantity ?? 1;
      return [quantity > 1 ? [name, textPart(` ×${quantity}`)] : [name]];
    }),
  );
}

export function grantedIds(options: readonly ChoiceOption[]): string[] {
  return options.flatMap(({ grants = [] }) => grants.flatMap((grant) => (grant.type === 'entry' ? [grant.entry] : [])));
}
