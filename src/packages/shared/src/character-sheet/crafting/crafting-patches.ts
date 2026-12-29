import {
  type CharacterPlay,
  type Crafting,
  type CraftingPrice,
  craftingPurse,
  type CraftingRecipe,
  type CraftingWork,
  type DerivedStats,
  pacePerDay,
  payment,
  refund,
} from '@lorewyrm/plugin-api';

import { addEntry, freeId, idPrefix } from '../inventory-rows';
import { addingPatches } from '../inventory-taking-off';
import type { PatchOf, PlayPatch } from '../merge-patch';
import { type ItemsContent, shownItems } from '../sheet-content';

export type CraftingContent = ItemsContent;

export type CraftingChange = { patch: PlayPatch; undoPatch: PatchOf };

export type WorkChange = CraftingChange & { isFinished: boolean };

type Works = Record<string, CraftingWork>;

type Coins = Record<string, number>;

const heldIn =
  (play: CharacterPlay | undefined, stats: DerivedStats) =>
  (key: string): number =>
    play?.values?.[key] ?? stats.values[key] ?? 0;

export function purseOf(crafting: Crafting, { character, data }: CraftingContent) {
  return craftingPurse(crafting, heldIn(character.play, data.stats));
}

export function worksOf(play: CharacterPlay | undefined): [string, CraftingWork][] {
  return Object.entries(play?.crafting ?? {});
}

// The largest coin up to the named one that pays the worth evenly
export function priceOfWorth(currencies: Crafting['currencies'], worth: number, currency: string): CraftingPrice {
  const limit = currencies.find(({ key }) => key === currency)?.value ?? Number.POSITIVE_INFINITY;
  const coin = [...currencies]
    .sort((first, second) => second.value - first.value)
    .find(({ value }) => value <= limit && worth % value === 0);
  return coin ? { amount: worth / coin.value, currency: coin.key } : { amount: worth, currency };
}

const valuesPatch = (coins: Coins): PlayPatch => (Object.keys(coins).length > 0 ? { values: coins } : {});

// Why: what was held in between counts, so the undo moves the difference and never writes an old amount back.
function movedBack(crafting: Crafting, content: CraftingContent, coins: Coins, price: CraftingPrice) {
  const before = heldIn(content.character.play, content.data.stats);
  const moved = Object.entries(coins).map(([key, amount]) => [key, amount - before(key)] as const);
  const worth = moved.reduce(
    (total, [key, difference]) =>
      total + difference * (crafting.currencies.find((coin) => coin.key === key)?.value ?? 0),
    0,
  );

  return (current: CharacterPlay): PlayPatch => {
    const held = heldIn(current, content.data.stats);
    const back = Object.fromEntries(moved.map(([key, difference]) => [key, held(key) - difference]));
    if (Object.values(back).every((amount) => amount >= 0)) {
      return valuesPatch(back);
    }
    const purse = craftingPurse(crafting, held);
    if (worth < 0) {
      return valuesPatch(refund(purse, price));
    }
    const taken = payment(purse, price);
    return valuesPatch(
      taken?.kind === 'paid' ? taken.coins : Object.fromEntries(crafting.currencies.map(({ key }) => [key, 0])),
    );
  };
}

function isSameWork(left: CraftingWork | undefined, right: CraftingWork): boolean {
  return (
    left?.entry === right.entry &&
    left.days === right.days &&
    left.done === right.done &&
    left.cost.amount === right.cost.amount &&
    left.cost.currency === right.cost.currency
  );
}

const hasCost = (work: CraftingWork | undefined, { entry, cost }: CraftingWork) =>
  work?.entry === entry && work.cost.amount === cost.amount && work.cost.currency === cost.currency;

function restored({ crafting = {} }: CharacterPlay, id: string, work: CraftingWork): PlayPatch {
  const taken = new Set(Object.keys(crafting as Works));
  const target = taken.has(id) ? freeId(idPrefix(work.entry), taken) : id;
  return { crafting: { [target]: work } };
}

type Start = { entry: string; recipe: CraftingRecipe; helpers: number; cost: CraftingPrice; days: number };

export function startWork(
  crafting: Crafting,
  content: CraftingContent,
  { entry, recipe, helpers, cost, days }: Start,
): CraftingChange | null {
  const paid = payment(purseOf(crafting, content), cost);
  if (paid?.kind !== 'paid') {
    return null;
  }
  const id = freeId(idPrefix(entry), new Set(worksOf(content.character.play).map(([taken]) => taken)));
  const quantity = recipe.quantity ?? 1;
  const work: CraftingWork = {
    entry,
    ...(quantity > 1 && { quantity }),
    cost,
    days,
    done: 0,
    ...(recipe.helpers && { helpers, pace: recipe.helpers.pace }),
  };
  const back = movedBack(crafting, content, paid.coins, cost);

  return {
    patch: { ...valuesPatch(paid.coins), crafting: { [id]: work } },
    undoPatch: (current) =>
      hasCost(current.crafting?.[id], work) ? { crafting: { [id]: null }, ...back(current) } : {},
  };
}

// The work leaves and its pieces are in the inventory. The undo brings back `former`, the work as it was before.
function finishWork(content: CraftingContent, id: string, work: CraftingWork, former: CraftingWork): WorkChange {
  const adding = addingPatches(content, addEntry(shownItems(content), work.entry, work.quantity ?? 1));

  return {
    isFinished: true,
    patch: { ...adding.patch, crafting: { [id]: null } },
    undoPatch: (current) =>
      isSameWork(current.crafting?.[id], former)
        ? {}
        : { ...adding.undoPatch(current), ...restored(current, id, former) },
  };
}

export function addDay(content: CraftingContent, id: string): WorkChange | null {
  const work = content.character.play?.crafting?.[id];
  if (!work) {
    return null;
  }
  const done = Math.min(work.days, work.done + pacePerDay(work));
  if (done >= work.days) {
    return finishWork(content, id, work, work);
  }
  const added = done - work.done;

  return {
    isFinished: false,
    patch: { crafting: { [id]: { done } } },
    undoPatch: (current) => {
      const found = current.crafting?.[id];
      return found?.entry === work.entry ? { crafting: { [id]: { done: Math.max(0, found.done - added) } } } : {};
    },
  };
}

export function changeHelpers(id: string, helpers: number): PlayPatch {
  return { crafting: { [id]: { helpers } } };
}

type Terms = { amount: number; days: number };

export type TermsChange = ({ kind: 'changed' } & WorkChange) | { kind: 'missing'; missing: number };

export function changeTerms(
  crafting: Crafting,
  content: CraftingContent,
  id: string,
  { amount, days }: Terms,
): TermsChange | null {
  const work = content.character.play?.crafting?.[id];
  if (!work) {
    return null;
  }
  const difference = amount - work.cost.amount;
  const price = { amount: Math.abs(difference), currency: work.cost.currency };
  const purse = purseOf(crafting, content);
  const paid = difference > 0 ? payment(purse, price) : null;
  if (paid?.kind === 'missing') {
    return { kind: 'missing', missing: paid.missing };
  }
  const coins = difference < 0 ? refund(purse, price) : (paid?.coins ?? {});
  const changed = { ...work, cost: { ...work.cost, amount }, days };
  const back = movedBack(crafting, content, coins, price);

  if (days <= work.done) {
    const finished = finishWork(content, id, changed, work);
    return {
      kind: 'changed',
      isFinished: true,
      patch: { ...finished.patch, ...valuesPatch(coins) },
      undoPatch: (current) => {
        const undone = finished.undoPatch(current);
        return Object.keys(undone).length > 0 ? { ...undone, ...back(current) } : {};
      },
    };
  }
  return {
    kind: 'changed',
    isFinished: false,
    patch: { ...valuesPatch(coins), crafting: { [id]: { cost: changed.cost, days } } },
    undoPatch: (current) =>
      hasCost(current.crafting?.[id], changed)
        ? { crafting: { [id]: { cost: work.cost, days: work.days } }, ...back(current) }
        : {},
  };
}

export type Cancelling = CraftingChange & { isRefunded: boolean };

export function cancelWork(crafting: Crafting, content: CraftingContent, id: string): Cancelling | null {
  const work = content.character.play?.crafting?.[id];
  if (!work) {
    return null;
  }
  // Why: before the first day the material is unused.
  const isRefunded = work.done === 0;
  const coins = isRefunded ? refund(purseOf(crafting, content), work.cost) : {};
  const back = movedBack(crafting, content, coins, work.cost);

  return {
    isRefunded,
    patch: { ...valuesPatch(coins), crafting: { [id]: null } },
    undoPatch: (current) =>
      isSameWork(current.crafting?.[id], work) ? {} : { ...restored(current, id, work), ...back(current) },
  };
}
