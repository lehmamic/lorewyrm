import { type FindEntry, matchesFilter } from './character-entries.ts';
import type { CharacterDraft, CharacterEntry, Entry, LocalizedText, Shop } from './v1/schema-types.ts';

export const purchasedRole = 'purchased';

export type ShopPrice = { amount: number; currency: string };

export type ShopOffer = { bundle?: number; label?: LocalizedText; price: ShopPrice; worth: number };

export type ShopPurchase = { entry: CharacterEntry; worth: number | null };

export type ShopAccount = { budget: number; spent: number; left: number; purchases: ShopPurchase[] };

export type ShopCoins = { currency: string; amount: number };

// Decimal prices are no exact binary numbers, 0.29 of a coin worth 100 is 28.999999999999996
const tolerance = 1e-6;

function fieldOf(value: unknown, key: string): unknown {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

function valueAt(data: unknown, path: string): unknown {
  return path.split('.').reduce(fieldOf, data);
}

function priced(shop: Shop, price: unknown): Pick<ShopOffer, 'price' | 'worth'> | null {
  const amount = fieldOf(price, 'amount');
  const currency = fieldOf(price, 'currency');
  const coin = shop.currencies.find(({ key }) => key === currency);
  if (typeof amount !== 'number' || amount < 0 || !coin) {
    return null;
  }
  const exact = amount * coin.value;
  const worth = Math.round(exact);
  return Math.abs(exact - worth) <= tolerance && Number.isSafeInteger(worth)
    ? { price: { amount, currency: coin.key }, worth }
    : null;
}

function bundleOffers(shop: Shop, data: unknown): ShopOffer[] {
  const { bundles } = shop;
  const list = bundles && valueAt(data, bundles.path);
  if (!bundles || !Array.isArray(list)) {
    return [];
  }
  return list.flatMap((item: unknown) => {
    const bundle = fieldOf(item, bundles.count);
    const found = priced(shop, fieldOf(item, bundles.price));
    const label = bundles.label === undefined ? undefined : fieldOf(item, bundles.label);
    return typeof bundle === 'number' && Number.isSafeInteger(bundle) && bundle >= 1 && found
      ? [{ bundle, ...(typeof fieldOf(label, 'en') === 'string' && { label: label as LocalizedText }), ...found }]
      : [];
  });
}

export function shopOffers(shop: Shop, entry: Entry): ShopOffer[] {
  if (!matchesFilter(entry, shop.entries)) {
    return [];
  }
  const own = priced(shop, valueAt(entry.data, shop.price));
  const offers: ShopOffer[] = [...(own ? [own] : []), ...bundleOffers(shop, entry.data)];
  return offers.filter((offer, index) => offers.findIndex(({ bundle }) => bundle === offer.bundle) === index);
}

function worthOfPurchase(shop: Shop, purchase: CharacterEntry, find: FindEntry): number | null {
  const entry = find(purchase.id);
  const offer = entry && shopOffers(shop, entry).find(({ bundle }) => bundle === purchase.bundle);
  const quantity = purchase.quantity ?? 1;
  const size = purchase.bundle ?? 1;
  return offer && Number.isSafeInteger(quantity) && quantity >= 1 && quantity % size === 0
    ? offer.worth * (quantity / size)
    : null;
}

function valueOf(shop: Shop, currency: string): number {
  return shop.currencies.find(({ key }) => key === currency)?.value ?? 0;
}

// Numbers are in the smallest unit, a purchase that is not sold has no worth and costs nothing
export function shopAccount(shop: Shop, character: Pick<CharacterDraft, 'entries'>, find: FindEntry): ShopAccount {
  const purchases = character.entries
    .filter((entry) => entry.as === purchasedRole)
    .map((entry) => ({ entry, worth: worthOfPurchase(shop, entry, find) }));
  const budget = shop.budget.reduce((total, { currency, amount }) => total + amount * valueOf(shop, currency), 0);
  const spent = purchases.reduce((total, { worth }) => total + (worth ?? 0), 0);
  return { budget, spent, left: budget - spent, purchases };
}

// The coins of the budget stay as far as they fit, from the largest down, the rest is change
export function coinsFor(shop: Shop, worth: number): ShopCoins[] {
  let rest = Math.max(0, worth);
  const largestFirst = [...shop.currencies].sort((first, second) => second.value - first.value);
  const kept = largestFirst.map(({ key, value }) => {
    const held = shop.budget.reduce((total, one) => total + (one.currency === key ? one.amount : 0), 0);
    const amount = Math.min(held, Math.floor(rest / value));
    rest -= amount * value;
    return { currency: key, value, amount };
  });
  return kept.flatMap(({ currency, value, amount }) => {
    const change = Math.floor(rest / value);
    rest -= change * value;
    return amount + change > 0 ? [{ currency, amount: amount + change }] : [];
  });
}

export function shopErrors(shop: Shop): string[] {
  const keys = shop.currencies.map(({ key }) => key);
  const values = shop.currencies.map(({ value }) => value).sort((first, second) => first - second);
  const errors = keys
    .filter((key, index) => keys.indexOf(key) !== index)
    .map((key) => `shop.currencies: the key '${key}' is used twice, give each coin its own key.`);
  if (values[0] !== 1) {
    errors.push('shop.currencies: no coin has the value 1, give the values in the smallest unit.');
  }
  values.slice(1).forEach((value, index) => {
    if (value % values[index]! !== 0) {
      errors.push(`shop.currencies: the value ${values[index]} does not divide ${value}, change cannot be given.`);
    }
  });
  errors.push(
    ...shop.budget
      .filter(({ currency }) => !keys.includes(currency))
      .map(({ currency }) => `shop.budget: '${currency}' is no key of shop.currencies, add it there.`),
  );
  return errors;
}
