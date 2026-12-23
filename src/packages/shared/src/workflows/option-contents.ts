import type { ChoiceOption, FindEntry } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';

export function optionContents({ grants = [] }: ChoiceOption, find: FindEntry, localize: Localize): string {
  return grants
    .flatMap((grant) => {
      if (grant.type === 'currency') {
        return [`${grant.amount} ${grant.currency.toUpperCase()}`];
      }
      const entry = grant.type === 'entry' ? find(grant.entry) : null;
      if (!entry || grant.type !== 'entry') {
        return [];
      }
      const quantity = grant.quantity ?? 1;
      return [quantity > 1 ? `${localize(entry.name)} ×${quantity}` : localize(entry.name)];
    })
    .join(', ');
}

export function grantedIds(options: readonly ChoiceOption[]): string[] {
  return options.flatMap(({ grants = [] }) => grants.flatMap((grant) => (grant.type === 'entry' ? [grant.entry] : [])));
}
