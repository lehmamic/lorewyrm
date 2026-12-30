import { describe, expect, it } from 'vitest';

import type { CharacterPlay, FacilityOrder, FacilitySize, Holding, Inventory } from '@lorewyrm/plugin-api';

import { mergePatch } from '../merge-patch';
import type { ItemsContent } from '../sheet-content';
import {
  addFacility,
  callTurn,
  changePartner,
  enlargeFacility,
  type HoldingChange,
  type OrderChoices,
  removeFacility,
  setEvent,
  takeTurn,
  turnCosts,
  undoCall,
} from './holding-patches';
import { dueTurns, HoldingLink, linkBetween, takenTurns } from './holding-state';

const text = (en: string) => ({ en });
const holding: Holding = {
  name: text('Station'),
  plural: text('Stations'),
  facilities: { types: ['room'] },
  currencies: [
    { key: 'crowns', label: text('cr'), value: 10 },
    { key: 'bits', label: text('bits'), value: 1 },
  ],
};
const mill = 'guild:room:mill';
const spice = 'guild:goods:spice';
const starting: Inventory = { 'goods-spice-1': { entry: spice, quantity: 2 } };
const crowns = (amount: number) => ({ amount, currency: 'crowns' });

const small: FacilitySize = { id: 'small', name: text('Small'), cost: crowns(5), days: 7 };
const large: FacilitySize = {
  id: 'large',
  name: text('Large'),
  cost: crowns(9),
  days: 21,
  enlarge: { cost: crowns(4), days: 14 },
};
const heldSmall = { id: 'small', name: text('Small') };
const heldLarge = { id: 'large', name: text('Large') };

const contentOf = (play: CharacterPlay): ItemsContent => ({
  character: { play },
  data: { stats: { values: { crowns: 12, bits: 5 }, inventory: starting } },
  find: () => null,
});
const applied = (play: CharacterPlay, { patch }: HoldingChange) => mergePatch(play, patch);
const withCall = (play: CharacterPlay) => mergePatch(play, callTurn(play));
const undone = (play: CharacterPlay, { undoPatch }: HoldingChange) => mergePatch(play, undoPatch(play));

const ready: CharacterPlay = {
  holding: { called: 1, facilities: { 'room-mill-1': { entry: mill, size: heldSmall } } },
};
const grind: FacilityOrder = {
  id: 'grind',
  name: text('Grind'),
  days: 7,
  cost: crowns(1),
  yields: [{ entry: spice, count: '1d4' }],
};
const market: FacilityOrder = {
  id: 'market',
  name: text('Market'),
  days: 14,
  yields: [{ money: '2d6', times: 2, currency: 'crowns' }, { text: text('News') }],
};
const take = (play: CharacterPlay, choices: OrderChoices, locked: string[] = []) =>
  takeTurn(holding, contentOf(play), {
    turnDays: 7,
    choices,
    nameOfLocked: (id) => (locked.includes(id) ? text('Locked spice') : null),
    die: () => 3,
  });
const start = (order: FacilityOrder): OrderChoices => ({ 'room-mill-1': { kind: 'start', order } });

describe('Facilities', () => {
  it('are paid and built, and the undo gives the money back', () => {
    const change = addFacility(holding, contentOf({}), { entry: mill, size: small })!;
    const play = applied({}, change);

    expect(play.values).toEqual({ crowns: 7 });
    expect(play.holding?.facilities).toEqual({
      'room-mill-1': { entry: mill, size: heldSmall, build: { size: heldSmall, days: 7, done: 0 } },
    });
    expect(undone(play, change)).toEqual({ values: { crowns: 12 }, holding: { facilities: {} } });
  });

  it('stand at once without days of building and are not started without the money', () => {
    const { patch } = addFacility(holding, contentOf({}), { entry: mill, size: { ...small, days: 0 } })!;

    expect(patch.holding).toEqual({ facilities: { 'room-mill-1': { entry: mill, size: heldSmall } } });
    expect(addFacility(holding, contentOf({ values: { crowns: 1 } }), { entry: mill, size: small })).toBeNull();
  });

  it('replace another one, which the undo brings back', () => {
    const change = addFacility(holding, contentOf(ready), { entry: spice, size: small, replaces: 'room-mill-1' })!;
    const play = applied(ready, change);

    expect(Object.keys(play.holding!.facilities!)).toEqual(['goods-spice-1']);
    expect(undone(play, change).holding).toEqual(ready.holding);
  });

  it('are enlarged for the price of the next size and work meanwhile', () => {
    const change = enlargeFacility(holding, contentOf(ready), 'room-mill-1', large)!;
    const play = applied(ready, change);

    expect(play.values).toEqual({ crowns: 8 });
    expect(play.holding?.facilities?.['room-mill-1']).toEqual({
      entry: mill,
      size: heldSmall,
      build: { size: heldLarge, days: 14, done: 0 },
    });
    expect(applied(play, take(play, start(market))!).holding?.facilities?.['room-mill-1']?.order?.done).toBe(7);
    expect(enlargeFacility(holding, contentOf(ready), 'room-mill-1', small)).toBeNull();
  });

  it('come back as they were when removing one is undone', () => {
    const change = removeFacility(ready, 'room-mill-1');

    expect(applied(ready, change).holding?.facilities).toEqual({});
    expect(undone(applied(ready, change), change)).toEqual(ready);
  });

  it('keep what happened after a change that is undone late', () => {
    const change = enlargeFacility(holding, contentOf(ready), 'room-mill-1', large)!;
    const play = applied(ready, change);
    const later = applied(play, take(play, {})!);

    expect(change.undoPatch(later)).toEqual({});
  });
});

describe('Turns', () => {
  it('are due until they are taken', () => {
    const called = withCall(withCall({}));

    expect(dueTurns(called)).toBe(2);
    expect(dueTurns(mergePatch(called, undoCall(called)))).toBe(1);
    expect(take({ holding: {} }, {})).toBeNull();
  });

  it('pay an order, put its yield into the inventory and note both', () => {
    const change = take(ready, start(grind))!;
    const play = applied(ready, change);

    expect(play.values).toEqual({ crowns: 11 });
    expect(play.inventory).toEqual({ 'goods-spice-1': { entry: spice, quantity: 5 } });
    expect(play.holding?.facilities).toEqual(ready.holding?.facilities);
    expect(play.holding?.turns).toEqual({
      1: {
        days: 7,
        orders: [
          {
            facility: 'room-mill-1',
            entry: mill,
            name: grind.name,
            left: 0,
            cost: crowns(1),
            results: [{ entry: spice, count: 3 }],
          },
        ],
      },
    });
    const back = undone(play, change);
    expect(back.values).toEqual({ crowns: 12 });
    expect(back.inventory).toEqual(starting);
    expect(back.holding).toEqual({ ...ready.holding, turns: {} });
  });

  it('carry a longer order on and pay its money into the purse with the last day', () => {
    const first = applied(ready, take(ready, start(market))!);
    expect(first.holding?.facilities?.['room-mill-1']?.order).toMatchObject({ id: 'market', days: 14, done: 7 });
    expect(first.values).toBeUndefined();

    const called = withCall(first);
    const second = applied(called, take(called, {})!);

    expect(second.values).toEqual({ crowns: 24 });
    expect(second.holding?.facilities?.['room-mill-1']).toEqual({ entry: mill, size: heldSmall });
    expect(second.holding?.turns?.[2]?.orders?.[0]).toEqual({
      facility: 'room-mill-1',
      entry: mill,
      name: market.name,
      left: 0,
      results: [{ money: crowns(12) }, { text: text('News') }],
    });
  });

  it('keep nothing of a running order that another one replaces', () => {
    const first = applied(ready, take(ready, start(market))!);
    const called = withCall(first);
    const long = { id: 'long', name: text('Long'), days: 30 };
    const change = take(called, start(long))!;
    const second = applied(called, change);

    expect(second.holding?.facilities?.['room-mill-1']?.order).toEqual({ ...long, done: 7 });
    expect(undone(second, change).holding).toEqual(called.holding);
    expect(applied(called, take(called, { 'room-mill-1': { kind: 'none' } })!).holding?.facilities).toEqual(
      ready.holding?.facilities,
    );
  });

  it('finish a building, which takes orders only afterwards', () => {
    const build = { size: heldSmall, days: 7, done: 0 };
    const play: CharacterPlay = {
      holding: { called: 1, facilities: { 'room-mill-1': { entry: mill, size: heldSmall, build } } },
    };
    const { turn, patch } = take(play, start(grind))!;

    expect(turn).toEqual({ days: 7, built: [{ entry: mill, size: heldSmall }] });
    expect(mergePatch(play, patch).holding?.facilities).toEqual(ready.holding?.facilities);
  });

  it('note a locked entry by its name and leave the inventory alone', () => {
    const { turn, patch } = take(ready, start(grind), [spice])!;

    expect(turn.orders?.[0]?.results).toEqual([{ text: { en: '3 × Locked spice' } }]);
    expect(patch.inventory).toBeUndefined();
  });

  it('say how much is missing for all orders together and are not taken', () => {
    const dear = { ...grind, cost: crowns(7) };

    expect(turnCosts(holding, contentOf(ready), [dear, dear])).toEqual({ coins: {}, missing: 15 });
    expect(turnCosts(holding, contentOf(ready), [dear, grind])).toEqual({ coins: { crowns: 4 }, missing: 0 });
    expect(take(ready, start({ ...grind, cost: crowns(20) }))).toBeNull();
  });

  it('are no longer undone once the next one was taken', () => {
    const change = take(ready, {})!;
    const first = applied(ready, change);
    const called = withCall(first);

    expect(change.undoPatch(applied(called, take(called, {})!))).toEqual({});
  });

  it('put items with a like id from two sources side by side into the inventory', () => {
    const [ours, theirs] = ['guild:goods:rope', 'harbour:goods:rope'];
    const order: FacilityOrder = {
      id: 'trade',
      name: text('Trade'),
      days: 7,
      yields: [
        { entry: ours, count: 2 },
        { entry: theirs, count: 3 },
      ],
    };

    const { inventory } = applied(ready, take(ready, start(order))!);

    expect(Object.values(inventory ?? {})).toEqual(
      expect.arrayContaining([
        { entry: ours, quantity: 2 },
        { entry: theirs, quantity: 3 },
      ]),
    );
  });

  it('cost nothing for a facility that is gone', () => {
    const gone: CharacterPlay = { holding: { called: 1 } };

    expect(applied(gone, take(gone, start(grind))!).values).toBeUndefined();
  });

  it('leave room for the rest of the play values, the oldest make way', () => {
    const news: FacilityOrder = { id: 'news', name: text('ü'.repeat(200)), days: 7 };
    let play = ready;
    for (let number = 1; number <= 200; number++) {
      play = applied(play, take(withCall(play), start(news))!);
      play = withCall(play);
    }

    const stored = JSON.stringify(play.holding).replace(/[^ -~]/g, '\\u00fc');
    expect(stored.length).toBeLessThan(100_000);
    expect(takenTurns(play)[0]?.number).toBe(200);
    expect(takenTurns(play).length).toBeGreaterThan(30);
    const change = take(play, {})!;
    expect(undone(applied(play, change), change)).toEqual(play);
  });

  it('get one event, which another roll replaces', () => {
    const play = applied(ready, take(ready, {})!);
    const event = { table: 'guild:table:news', results: [{ text: text('Rain') }] };
    const first = applied(play, setEvent(play, 1, event));
    const again = setEvent(first, 1, { ...event, results: [{ text: text('Sun') }] });

    expect(applied(first, again).holding?.turns?.[1]?.event?.results).toEqual([{ text: text('Sun') }]);
    expect(undone(applied(first, again), again)).toEqual(first);
    expect(undone(first, setEvent(play, 1, event))).toEqual(play);
  });
});

describe('Connections', () => {
  it('need both characters', () => {
    const wants = (id: string) => mergePatch({}, changePartner(id, true));
    const link = (one: CharacterPlay, other: CharacterPlay) =>
      linkBetween({ id: 'a', play: one }, { id: 'b', play: other });

    expect(link({}, {})).toBe(HoldingLink.None);
    expect(link(wants('b'), {})).toBe(HoldingLink.Asked);
    expect(link({}, wants('a'))).toBe(HoldingLink.Asks);
    expect(link(wants('b'), wants('a'))).toBe(HoldingLink.Connected);
    expect(link(mergePatch(wants('b'), changePartner('b', false)), wants('a'))).toBe(HoldingLink.Asks);
  });
});
