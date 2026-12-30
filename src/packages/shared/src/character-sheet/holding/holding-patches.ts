import {
  type CharacterPlay,
  type CraftingPrice,
  craftingPurse,
  type FacilityOrder,
  type FacilitySize,
  type HeldFacility,
  type Holding,
  type HoldingTurn,
  type HoldingYield,
  type LocalizedText,
  payment,
  priceWorth,
  type RollTableCount,
  type TurnOrder,
  type TurnResult,
} from '@lorewyrm/plugin-api';

import { rollDice, type RollDie, rollDie } from '../../workflows/roll-dice';
import { addEntry, freeId, idPrefix, type InventoryChanges } from '../inventory-rows';
import { addingPatches } from '../inventory-taking-off';
import { type PatchOf, patchTo, type PlayPatch } from '../merge-patch';
import { type Coins, movedBack, purseOf, valuesPatch } from '../purse-patches';
import { type ItemsContent, shownItems } from '../sheet-content';
import { mapText } from './holding-events';
import { dueTurns, facilitiesOf, isUnderConstruction, nextCall, nextTurn, takenTurns } from './holding-state';

export type HoldingChange = { patch: PlayPatch; undoPatch: PatchOf };

type FacilityChanges = Record<string, HeldFacility | null>;

const isEmpty = (patch: object) => Object.keys(patch).length === 0;

const isSame = (one: object | null | undefined, other: object | null | undefined) =>
  one && other ? isEmpty(patchTo(one, other)) : !one && !other;

function facilitiesPatch(play: CharacterPlay | undefined, changes: FacilityChanges): Record<string, object | null> {
  const before = facilitiesOf(play);
  return Object.fromEntries(
    Object.entries(changes).flatMap(([id, next]): [string, object | null][] => {
      const patch = next && patchTo(before[id] ?? {}, next);
      return patch && isEmpty(patch) ? [] : [[id, patch]];
    }),
  );
}

// The undo applies only while every facility is as the change left it.
function facilitiesChange(play: CharacterPlay | undefined, changes: FacilityChanges, coins?: PatchOf): HoldingChange {
  const before = facilitiesOf(play);
  const former = Object.fromEntries(Object.keys(changes).map((id) => [id, before[id] ?? null]));
  return {
    patch: { holding: { facilities: facilitiesPatch(play, changes) } },
    undoPatch: (current) => {
      const now = facilitiesOf(current);
      return Object.entries(changes).every(([id, next]) => isSame(now[id], next))
        ? { holding: { facilities: facilitiesPatch(current, former) }, ...coins?.(current) }
        : {};
    },
  };
}

function paid(holding: Holding, content: ItemsContent, cost: CraftingPrice) {
  const payed = payment(purseOf(holding, content), cost);
  return payed?.kind === 'paid' ? { coins: payed.coins, back: movedBack(holding, content, payed.coins) } : null;
}

const heldSize = ({ id, name }: Pick<FacilitySize, 'id' | 'name'>) => ({ id, name });

type NewFacility = { entry: string; size: FacilitySize; replaces?: string | null };

export function addFacility(
  holding: Holding,
  content: ItemsContent,
  { entry, size, replaces }: NewFacility,
): HoldingChange | null {
  const money = paid(holding, content, size.cost);
  if (!money) {
    return null;
  }
  const { play } = content.character;
  const id = freeId(idPrefix(entry), new Set(Object.keys(facilitiesOf(play))));
  const facility: HeldFacility = {
    entry,
    size: heldSize(size),
    ...(size.days > 0 && { build: { size: heldSize(size), days: size.days, done: 0 } }),
  };
  const change = facilitiesChange(play, { ...(replaces && { [replaces]: null }), [id]: facility }, money.back);
  return { ...change, patch: { ...change.patch, ...valuesPatch(money.coins) } };
}

export function enlargeFacility(
  holding: Holding,
  content: ItemsContent,
  id: string,
  size: FacilitySize,
): HoldingChange | null {
  const { play } = content.character;
  const facility = facilitiesOf(play)[id];
  const money = size.enlarge && paid(holding, content, size.enlarge.cost);
  if (!facility || !size.enlarge || !money) {
    return null;
  }
  const { days } = size.enlarge;
  const next: HeldFacility =
    days > 0 ? { ...facility, build: { size: heldSize(size), days, done: 0 } } : { ...facility, size: heldSize(size) };
  const change = facilitiesChange(play, { [id]: next }, money.back);
  return { ...change, patch: { ...change.patch, ...valuesPatch(money.coins) } };
}

export function removeFacility(play: CharacterPlay | undefined, id: string): HoldingChange {
  return facilitiesChange(play, { [id]: null });
}

export const callTurn = (play: CharacterPlay | undefined): PlayPatch => ({ holding: { called: nextCall(play) } });

// Calls are alike, so the undo takes one of those back that nobody has used yet.
export const undoCall = (play: CharacterPlay): PlayPatch =>
  dueTurns(play) > 0 ? { holding: { called: (play.holding?.called ?? 1) - 1 } } : {};

export function changePartner(id: string, isWanted: boolean): PlayPatch {
  return { holding: { partners: { [id]: isWanted || null } } };
}

export type OrderChoice = { kind: 'keep' } | { kind: 'none' } | { kind: 'start'; order: FacilityOrder };

export type OrderChoices = Readonly<Record<string, OrderChoice>>;

export type TurnCosts = { coins: Coins; missing: number };

export const startedOrders = (choices: OrderChoices): FacilityOrder[] =>
  Object.values(choices).flatMap((choice) => (choice.kind === 'start' ? [choice.order] : []));

export function turnCosts(holding: Holding, content: ItemsContent, orders: readonly FacilityOrder[]): TurnCosts | null {
  const purse = purseOf(holding, content);
  const costs = orders.flatMap(({ cost }) => cost ?? []);
  const worths = costs.map((cost) => priceWorth(holding.currencies, cost));
  if (worths.includes(null)) {
    return null;
  }
  const total = worths.reduce<number>((sum, worth) => sum + (worth ?? 0), 0);
  const owned = purse.budget.reduce((sum, coins) => sum + (priceWorth(holding.currencies, coins) ?? 0), 0);
  if (owned < total) {
    return { coins: {}, missing: total - owned };
  }
  const coins = costs.reduce<Coins>((changed, cost) => {
    const left = craftingPurse(
      holding,
      (key) => changed[key] ?? purse.budget.find(({ currency }) => currency === key)?.amount ?? 0,
    );
    const one = payment(left, cost);
    return one?.kind === 'paid' ? { ...changed, ...one.coins } : changed;
  }, {});
  return { coins, missing: 0 };
}

type Taking = {
  turnDays: number;
  choices: OrderChoices;
  // A locked entry cannot go into the inventory, so its name is kept as a text.
  nameOfLocked: (entryId: string) => LocalizedText | null;
  die?: RollDie;
};

const rolled = (count: RollTableCount, die: RollDie) =>
  Math.max(0, typeof count === 'string' ? rollDice(count, die) : count);

function resultOf(one: HoldingYield, { nameOfLocked, die = rollDie }: Taking): TurnResult {
  if ('text' in one) {
    return one;
  }
  if ('money' in one) {
    return { money: { amount: rolled(one.money, die) * (one.times ?? 1), currency: one.currency } };
  }
  const count = rolled(one.count ?? 1, die);
  const name = nameOfLocked(one.entry);
  return name ? { text: mapText(name, (text) => `${count} × ${text}`) } : { entry: one.entry, count };
}

type FacilityTurn = { next: HeldFacility; order?: TurnOrder; built?: { entry: string; size: HeldFacility['size'] } };

function facilityTurn(id: string, facility: HeldFacility, taking: Taking): FacilityTurn {
  const { build, order: running, ...rest } = facility;
  const { turnDays, choices } = taking;
  const { entry } = facility;
  const choice = choices[id] ?? { kind: 'keep' };
  const builtDays = build ? build.done + turnDays : 0;
  const isBuilt = build !== undefined && builtDays >= build.days;
  const next: HeldFacility = {
    ...rest,
    ...(isBuilt && { size: build.size }),
    ...(build && !isBuilt && { build: { ...build, done: builtDays } }),
  };
  const built = isBuilt ? { entry, size: build.size } : undefined;

  const started =
    choice.kind === 'start'
      ? {
          id: choice.order.id,
          name: choice.order.name,
          days: choice.order.days,
          done: 0,
          ...(choice.order.yields && { yields: choice.order.yields }),
        }
      : undefined;
  const order = isUnderConstruction(facility) || choice.kind === 'none' ? undefined : (started ?? running);
  if (!order) {
    return { next, built };
  }
  const done = order.done + turnDays;
  const isDone = done >= order.days;
  return {
    next: isDone ? next : { ...next, order: { ...order, done } },
    built,
    order: {
      facility: id,
      entry,
      name: order.name,
      left: Math.max(0, order.days - done),
      ...(choice.kind === 'start' && choice.order.cost && { cost: choice.order.cost }),
      ...(isDone && { results: (order.yields ?? []).map((one) => resultOf(one, taking)) }),
    },
  };
}

function gained(content: ItemsContent, results: readonly TurnResult[]) {
  const counts = new Map<string, number>();
  const coins = new Map<string, number>();
  for (const result of results) {
    if ('entry' in result) {
      counts.set(result.entry, (counts.get(result.entry) ?? 0) + result.count);
    } else if ('money' in result) {
      coins.set(result.money.currency, (coins.get(result.money.currency) ?? 0) + result.money.amount);
    }
  }
  const items = [...counts]
    .filter(([, count]) => count > 0)
    .reduce<InventoryChanges>(
      (changes, [entry, count]) => ({
        ...changes,
        ...addEntry(shownItems(content), entry, count, Object.keys(changes)),
      }),
      {},
    );
  return { items, coins };
}

// The server stores what is outside plain ASCII as six characters.
const storedLength = (value: object) => JSON.stringify(value).replace(/[^ -~]/g, '\\u0000').length;

// Leaves the rest of the play values of a character room, so the oldest turns go first.
const maxHistoryLength = 80_000;
const maxHistoryTurns = 1_000;

function outdatedTurns(play: CharacterPlay | undefined, latest: HoldingTurn): Record<string, HoldingTurn> {
  let length = storedLength(latest);
  return Object.fromEntries(
    takenTurns(play).flatMap(({ number, turn }, index) => {
      length += storedLength(turn);
      return length > maxHistoryLength || index + 1 >= maxHistoryTurns ? [[number, turn]] : [];
    }),
  );
}

export type TakenTurnChange = HoldingChange & { number: number; turn: HoldingTurn };

export function takeTurn(holding: Holding, content: ItemsContent, taking: Taking): TakenTurnChange | null {
  const { play } = content.character;
  const held = facilitiesOf(play);
  const choices = Object.fromEntries(Object.entries(taking.choices).filter(([id]) => held[id]));
  const costs = turnCosts(holding, content, startedOrders(choices));
  if (dueTurns(play) === 0 || !costs || costs.missing > 0) {
    return null;
  }
  const number = nextTurn(play);
  const turns = Object.entries(held).map(([id, facility]) => [id, facilityTurn(id, facility, taking)] as const);
  const orders = turns.flatMap(([, { order }]) => order ?? []);
  const built = turns.flatMap(([, one]) => one.built ?? []);
  const turn: HoldingTurn = {
    days: taking.turnDays,
    ...(orders.length > 0 && { orders }),
    ...(built.length > 0 && { built }),
  };

  const gain = gained(
    content,
    orders.flatMap(({ results = [] }) => results),
  );
  const purse = purseOf(holding, content);
  const coins = { ...costs.coins };
  gain.coins.forEach((amount, key) => {
    const owned = coins[key] ?? purse.budget.find(({ currency }) => currency === key)?.amount ?? 0;
    if (amount > 0) {
      coins[key] = owned + amount;
    }
  });
  const items = isEmpty(gain.items) ? null : addingPatches(content, gain.items);
  const moneyBack = movedBack(holding, content, coins);
  const outdated = outdatedTurns(play, turn);
  const facilities = facilitiesChange(play, Object.fromEntries(turns.map(([id, { next }]) => [id, next])));

  return {
    number,
    turn,
    patch: {
      ...valuesPatch(coins),
      ...items?.patch,
      holding: {
        ...facilities.patch.holding,
        turns: { ...Object.fromEntries(Object.keys(outdated).map((old) => [old, null])), [number]: turn },
      },
    },
    undoPatch: (current) => {
      const undone = facilities.undoPatch(current).holding;
      const [latest] = takenTurns(current);
      const isLatest = latest?.number === number && isSame({ ...latest.turn, event: undefined }, turn);
      return isLatest && undone
        ? {
            ...moneyBack(current),
            ...items?.undoPatch(current),
            holding: { ...undone, turns: { ...outdated, [number]: null } },
          }
        : {};
    },
  };
}

type TurnEvent = NonNullable<HoldingTurn['event']>;

export function setEvent(play: CharacterPlay | undefined, number: number, event: TurnEvent): HoldingChange {
  const eventIn = (current: CharacterPlay | undefined) => current?.holding?.turns?.[number]?.event;
  const former = eventIn(play);
  const patch = (from: TurnEvent | undefined, to: TurnEvent | undefined): PlayPatch => ({
    holding: { turns: { [number]: { event: to ? patchTo(from ?? {}, to) : null } } },
  });
  return {
    patch: patch(former, event),
    undoPatch: (current) => (isSame(eventIn(current), event) ? patch(event, former) : {}),
  };
}
