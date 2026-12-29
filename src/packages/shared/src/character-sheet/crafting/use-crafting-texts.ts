import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';

import type { Crafting, CraftingPrice } from '@lorewyrm/plugin-api';

import { useMeasures } from '../../measures/use-measures';
import { useLocalize } from '../../rule-engine/use-localize';

export function useCraftingTexts(currencies: Crafting['currencies']) {
  const { t } = useLingui();
  const localize = useLocalize();
  const measures = useMeasures();

  const coinName = (currency: string) => {
    const coin = currencies.find(({ key }) => key === currency);
    return coin ? measures.text(localize(coin.label)) : currency;
  };
  const price = ({ amount, currency }: CraftingPrice) => `${amount} ${coinName(currency)}`;
  const missing = (short: CraftingPrice) => {
    const money = price(short);
    return short.amount === 1 ? t`${money} is missing` : t`${money} are missing`;
  };
  const days = (count: number) => t`${plural(count, { one: '# day', other: '# days' })}`;
  const progress = (done: number, count: number) =>
    t`${plural(count, { one: `${done} of # day`, other: `${done} of # days` })}`;
  const daysLeft = (count: number) => t`${plural(count, { one: '# day left', other: '# days left' })}`;
  const withHelpers = (text: string, count: number) => {
    const helpers = t`${plural(count, { one: '# helper', other: '# helpers' })}`;
    return count > 0 ? t`${text} with ${helpers}` : text;
  };

  return { coinName, price, missing, days, progress, daysLeft, withHelpers };
}
