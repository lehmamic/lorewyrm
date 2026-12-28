import type { ChoiceOption, FindEntry, Grant } from '@lorewyrm/plugin-api';

import { entryPart, joinParts, type TextPart, textPart } from '../links/text-part';
import type { Localize } from '../rule-engine/use-localize';

export function moneyText(currency: string, amount: number): string {
  return `${amount} ${currency.toUpperCase()}`;
}

// What one grant puts into a package, nothing for what is not a thing to carry.
export function grantParts(grant: Grant, find: FindEntry, localize: Localize): TextPart[] {
  if (grant.type === 'currency') {
    return [textPart(moneyText(grant.currency, grant.amount))];
  }
  if (grant.type !== 'entry' || !find(grant.entry)) {
    return [];
  }
  const name = entryPart(grant.entry, find, localize);
  const quantity = grant.quantity ?? 1;
  return quantity > 1 ? [name, textPart(` ×${quantity}`)] : [name];
}

export function optionContents({ grants = [] }: ChoiceOption, find: FindEntry, localize: Localize): TextPart[] {
  return joinParts(grants.map((grant) => grantParts(grant, find, localize)).filter((parts) => parts.length > 0));
}

export function grantedIds(options: readonly ChoiceOption[]): string[] {
  return options.flatMap(({ grants = [] }) => grants.flatMap((grant) => (grant.type === 'entry' ? [grant.entry] : [])));
}
