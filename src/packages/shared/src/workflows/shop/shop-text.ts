import { coinsFor, type Shop, type ShopOffer } from '@lorewyrm/plugin-api';

import type { Localize } from '../../rule-engine/use-localize';

export function moneyText(shop: Shop, worth: number, localize: Localize): string {
  const labelOf = (key: string | undefined) => {
    const coin = shop.currencies.find((one) => one.key === key);
    return coin ? localize(coin.label) : '';
  };
  const coins = coinsFor(shop, worth).map(({ currency, amount }) => `${amount} ${labelOf(currency)}`);
  return coins.join(' ') || `0 ${labelOf(shop.budget[0]?.currency ?? shop.currencies[0]?.key)}`;
}

// Every bundle of an entry is a thing of its own, such as "Sling pellets, 20 Clay".
export function offerName(name: string, offer: Pick<ShopOffer, 'bundle' | 'label'>, localize: Localize): string {
  if (offer.bundle === undefined) {
    return name;
  }
  return `${name}, ${offer.bundle}${offer.label ? ` ${localize(offer.label)}` : ''}`;
}

export const largestQuantity = 999_999;

// What the money still allows, in pieces and never less than what is there already.
export function maxQuantity(worth: number, bundle: number, quantity: number, left: number): number {
  const more = worth === 0 ? Number.POSITIVE_INFINITY : Math.floor(Math.max(0, left) / worth);
  const cap = Math.floor(largestQuantity / bundle) * bundle;
  return Math.max(quantity, Math.min(cap, quantity + more * bundle));
}
