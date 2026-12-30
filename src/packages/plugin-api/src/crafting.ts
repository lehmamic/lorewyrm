import { currencyErrors } from './currency-errors.ts';
import { coinsFor, type Purse } from './shop.ts';
import type { Crafting, CraftingPrice, CraftingWork } from './v1/schema-types.ts';

export type CraftingPayment = { kind: 'paid'; coins: Record<string, number> } | { kind: 'missing'; missing: number };

export function craftingPurse(crafting: Pick<Crafting, 'currencies'>, valueOf: (key: string) => number): Purse {
  return {
    currencies: crafting.currencies,
    budget: crafting.currencies.map(({ key }) => ({ currency: key, amount: Math.max(0, valueOf(key)) })),
  };
}

export function priceWorth(currencies: Purse['currencies'], price: CraftingPrice): number | null {
  const coin = currencies.find(({ key }) => key === price.currency);
  return coin ? price.amount * coin.value : null;
}

function heldOf(purse: Purse, currency: string): number {
  return purse.budget.reduce((total, one) => total + (one.currency === currency ? one.amount : 0), 0);
}

// coins are the new amounts of the currencies that change, missing is in the smallest unit
export function payment(purse: Purse, price: CraftingPrice): CraftingPayment | null {
  const worth = priceWorth(purse.currencies, price);
  if (worth === null) {
    return null;
  }
  const held = heldOf(purse, price.currency);
  if (held >= price.amount) {
    return { kind: 'paid', coins: price.amount > 0 ? { [price.currency]: held - price.amount } : {} };
  }
  const total = purse.currencies.reduce((sum, { key, value }) => sum + heldOf(purse, key) * value, 0);
  if (total < worth) {
    return { kind: 'missing', missing: worth - total };
  }
  const left = new Map(coinsFor(purse, total - worth).map(({ currency, amount }) => [currency, amount]));
  return {
    kind: 'paid',
    coins: Object.fromEntries(
      purse.currencies
        .filter(({ key }) => (left.get(key) ?? 0) !== heldOf(purse, key))
        .map(({ key }) => [key, left.get(key) ?? 0]),
    ),
  };
}

export function refund(purse: Purse, price: CraftingPrice): Record<string, number> {
  return priceWorth(purse.currencies, price) === null || price.amount === 0
    ? {}
    : { [price.currency]: heldOf(purse, price.currency) + price.amount };
}

export function pacePerDay({ helpers = 0, pace = [] }: Pick<CraftingWork, 'helpers' | 'pace'>): number {
  return pace[Math.min(helpers, pace.length) - 1] ?? 1;
}

export function daysLeft(work: Pick<CraftingWork, 'days' | 'done' | 'helpers' | 'pace'>): number {
  return Math.max(0, Math.ceil((work.days - work.done) / pacePerDay(work)));
}

export function craftingErrors(crafting: Crafting): string[] {
  return currencyErrors('crafting.currencies', crafting.currencies);
}
