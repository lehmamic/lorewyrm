import {
  type CharacterPlay,
  type Crafting,
  type CraftingPrice,
  craftingPurse,
  type DerivedStats,
  payment,
  refund,
} from '@lorewyrm/plugin-api';

import type { PlayPatch } from './merge-patch';
import type { ItemsContent } from './sheet-content';

type Currencies = Pick<Crafting, 'currencies'>;
type PurseContent = Pick<ItemsContent, 'character' | 'data'>;

export type Coins = Record<string, number>;

export const heldIn =
  (play: CharacterPlay | undefined, stats: DerivedStats) =>
  (key: string): number =>
    play?.values?.[key] ?? stats.values[key] ?? 0;

export function purseOf(coins: Currencies, { character, data }: PurseContent) {
  return craftingPurse(coins, heldIn(character.play, data.stats));
}

// The largest coin up to the named one that pays the worth evenly
export function priceOfWorth(currencies: Crafting['currencies'], worth: number, currency: string): CraftingPrice {
  const limit = currencies.find(({ key }) => key === currency)?.value ?? Number.POSITIVE_INFINITY;
  const coin = [...currencies]
    .sort((first, second) => second.value - first.value)
    .find(({ value }) => value <= limit && worth % value === 0);
  return coin ? { amount: worth / coin.value, currency: coin.key } : { amount: worth, currency };
}

export const valuesPatch = (coins: Coins): PlayPatch => (Object.keys(coins).length > 0 ? { values: coins } : {});

// Why: what was held in between counts, so the undo moves the difference and never writes an old amount back.
export function movedBack({ currencies }: Currencies, content: PurseContent, coins: Coins, paid?: CraftingPrice) {
  const before = heldIn(content.character.play, content.data.stats);
  const moved = Object.entries(coins).map(([key, amount]) => [key, amount - before(key)] as const);
  const worth = moved.reduce(
    (total, [key, difference]) => total + difference * (currencies.find((coin) => coin.key === key)?.value ?? 0),
    0,
  );
  const price = paid ?? priceOfWorth(currencies, Math.abs(worth), '');

  return (current: CharacterPlay): PlayPatch => {
    const held = heldIn(current, content.data.stats);
    const back = Object.fromEntries(moved.map(([key, difference]) => [key, held(key) - difference]));
    if (Object.values(back).every((amount) => amount >= 0)) {
      return valuesPatch(back);
    }
    const purse = craftingPurse({ currencies }, held);
    if (worth < 0) {
      return valuesPatch(refund(purse, price));
    }
    const taken = payment(purse, price);
    return valuesPatch(
      taken?.kind === 'paid' ? taken.coins : Object.fromEntries(currencies.map(({ key }) => [key, 0])),
    );
  };
}
