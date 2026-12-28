import type { ChoiceOption, FindEntry, Grant, PluginPack } from '@lorewyrm/plugin-api';

import { entryPart, joinParts, type TextPart, textPart } from '../links/text-part';
import type { Localize } from '../rule-engine/use-localize';

type GrantContext = { pack: PluginPack; find: FindEntry; localize: Localize };

// A pack names its currencies only for the prices of its entries.
export function moneyText(
  { currency, amount }: { currency: string; amount: number },
  { pack, localize }: Pick<GrantContext, 'pack' | 'localize'>,
): string {
  const named = Object.values(pack.entryViews ?? {})
    .flatMap(({ facts = [] }) => facts.flatMap(({ currencies = [] }) => currencies))
    .find(({ key }) => key === currency);
  return `${amount} ${named ? localize(named.label) : currency.toUpperCase()}`;
}

// What one grant puts into a package, nothing for what is not a thing to carry.
export function grantParts(grant: Grant, context: GrantContext): TextPart[] {
  if (grant.type === 'currency') {
    return [textPart(moneyText(grant, context))];
  }
  const { find, localize } = context;
  if (grant.type !== 'entry' || !find(grant.entry)) {
    return [];
  }
  const name = entryPart(grant.entry, find, localize);
  const quantity = grant.quantity ?? 1;
  return quantity > 1 ? [name, textPart(` ×${quantity}`)] : [name];
}

export function optionContents({ grants = [] }: ChoiceOption, context: GrantContext): TextPart[] {
  return joinParts(grants.map((grant) => grantParts(grant, context)).filter((parts) => parts.length > 0));
}

export function grantedIds(options: readonly ChoiceOption[]): string[] {
  return options.flatMap(({ grants = [] }) => grants.flatMap((grant) => (grant.type === 'entry' ? [grant.entry] : [])));
}
