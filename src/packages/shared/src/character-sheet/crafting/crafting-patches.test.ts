import { describe, expect, it } from 'vitest';

import type { CharacterPlay, Crafting, CraftingRecipe, CraftingWork, Inventory } from '@lorewyrm/plugin-api';

import { mergePatch, type PlayPatch } from '../merge-patch';
import { priceOfWorth } from '../purse-patches';
import { addDay, cancelWork, changeHelpers, changeTerms, type CraftingContent, startWork } from './crafting-patches';

const crafting: Crafting = {
  entries: { types: ['supply'] },
  currencies: [
    { key: 'crowns', label: { en: 'cr' }, value: 10 },
    { key: 'bits', label: { en: 'bits' }, value: 1 },
  ],
};

const rope = 'guild:supply:tar-rope';
const wedge = 'guild:gear:iron-wedge';

const recipe: CraftingRecipe = {
  cost: { amount: 3, currency: 'crowns' },
  days: 5,
  helpers: { pace: [2, 3] },
};

const starting: Inventory = { 'gear-iron-wedge-1': { entry: wedge, quantity: 2 } };

function contentOf(play: CharacterPlay): CraftingContent {
  return {
    character: { play },
    data: { stats: { values: { crowns: 12, bits: 40 }, inventory: starting } },
    find: () => null,
  };
}

const applied = (play: CharacterPlay, patch: PlayPatch) => mergePatch(play, patch);

function started(play: CharacterPlay = {}, changes: Partial<CraftingRecipe> = {}, helpers = 0) {
  const shown = { ...recipe, ...changes };
  const change = startWork(crafting, contentOf(play), {
    entry: rope,
    recipe: shown,
    helpers,
    cost: shown.cost,
    days: shown.days,
  })!;
  return { ...change, play: applied(play, change.patch) };
}

const work = (play: CharacterPlay, id = 'supply-tar-rope-1') => play.crafting?.[id] as CraftingWork;

const quantities = (play: CharacterPlay) =>
  Object.values(play.inventory ?? {}).map((item) => [('entry' in item && item.entry) || '', item.quantity]);

describe('Starting crafting work', () => {
  it('pays from the values of the rules and keeps a snapshot of the recipe', () => {
    const { play } = started({}, { quantity: 1 });

    expect(play.values).toEqual({ crowns: 9 });
    expect(work(play)).toEqual({ entry: rope, cost: recipe.cost, days: 5, done: 0, helpers: 0, pace: [2, 3] });
  });

  it('keeps the quantity only above one and helpers only where the recipe has some', () => {
    const { play } = started({}, { quantity: 4, helpers: undefined });

    expect(work(play)).toEqual({ entry: rope, quantity: 4, cost: recipe.cost, days: 5, done: 0 });
  });

  it('pays with other coins when the currency of the price does not hold enough', () => {
    const { play } = started({ values: { crowns: 1 } });

    expect(play.values).toEqual({ crowns: 1, bits: 10 });
  });

  it('starts nothing that cannot be paid', () => {
    const change = startWork(crafting, contentOf({ values: { crowns: 0, bits: 29 } }), {
      entry: rope,
      recipe,
      helpers: 0,
      cost: recipe.cost,
      days: 5,
    });

    expect(change).toBeNull();
  });

  it('gives every work its own id', () => {
    const first = started();
    const second = started(first.play);

    expect(Object.keys(second.play.crafting!)).toEqual(['supply-tar-rope-1', 'supply-tar-rope-2']);
    expect(second.play.values).toEqual({ crowns: 6 });
  });

  it('gives the money back on undo, on top of what is held by then', () => {
    const { play, undoPatch } = started();
    const earned = applied(play, { values: { crowns: 20 } });

    const undone = applied(earned, undoPatch(earned));

    expect(undone.values).toEqual({ crowns: 23 });
    expect(undone.crafting).toEqual({});
  });

  it('gives the price back when the change was spent in the meantime', () => {
    const cost = { amount: 5, currency: 'bits' };
    const { play, undoPatch } = started({ values: { crowns: 5, bits: 0 } }, { cost });
    expect(play.values).toEqual({ crowns: 4, bits: 5 });
    const spent = applied(play, { values: { bits: 0 } });

    expect(applied(spent, undoPatch(spent)).values).toEqual({ crowns: 4, bits: 5 });
  });

  it('has nothing to undo once the work is gone', () => {
    const { play, undoPatch } = started();
    const gone = applied(play, { crafting: { 'supply-tar-rope-1': null } });

    expect(undoPatch(gone)).toEqual({});
  });
});

describe('Adding a day', () => {
  it('counts one day, and the pace of the helpers with them', () => {
    const alone = started().play;
    const helped = started({}, {}, 2).play;

    expect(work(applied(alone, addDay(contentOf(alone), 'supply-tar-rope-1')!.patch)).done).toBe(1);
    expect(work(applied(helped, addDay(contentOf(helped), 'supply-tar-rope-1')!.patch)).done).toBe(3);
  });

  it('takes its day back on undo and leaves later days', () => {
    const { play } = started({}, {}, 1);
    const day = addDay(contentOf(play), 'supply-tar-rope-1')!;
    const later = applied(applied(play, day.patch), { crafting: { 'supply-tar-rope-1': { done: 4 } } });

    expect(work(applied(later, day.undoPatch(later))).done).toBe(2);
  });

  it('puts the pieces into the inventory when the work is finished', () => {
    const { play } = started({}, { days: 1, quantity: 3 });

    const last = addDay(contentOf(play), 'supply-tar-rope-1')!;
    const finished = applied(play, last.patch);

    expect(last.isFinished).toBe(true);
    expect(finished.crafting).toEqual({});
    expect(quantities(finished)).toEqual([
      [wedge, 2],
      [rope, 3],
    ]);
  });

  it('brings the work back and takes only its pieces out on undo of the last day', () => {
    const { play } = started({}, { days: 1, quantity: 3 });
    const last = addDay(contentOf(play), 'supply-tar-rope-1')!;
    const finished = applied(play, last.patch);
    const later = applied(finished, { inventory: { 'gear-iron-wedge-1': { quantity: 7 } } });

    const undone = applied(later, last.undoPatch(later));

    expect(work(undone)).toEqual(work(play));
    expect(quantities(undone)).toEqual([[wedge, 7]]);
    expect(last.undoPatch(undone)).toEqual({});
  });

  it('restores the work under a free id when its own is taken by then', () => {
    const { play } = started({}, { days: 1 });
    const last = addDay(contentOf(play), 'supply-tar-rope-1')!;
    const next = started(applied(play, last.patch), { days: 9 }).play;

    const undone = applied(next, last.undoPatch(next));

    expect(work(undone, 'supply-tar-rope-1').days).toBe(9);
    expect(work(undone, 'supply-tar-rope-2').days).toBe(1);
  });
});

describe('Changing the helpers', () => {
  it('keeps their number with the work', () => {
    const { play } = started();

    expect(work(applied(play, changeHelpers('supply-tar-rope-1', 2))).helpers).toBe(2);
  });
});

describe('Changing cost and time', () => {
  const id = 'supply-tar-rope-1';

  it('pays the difference of the cost and returns it on undo', () => {
    const { play } = started();
    const change = changeTerms(crafting, contentOf(play), id, { amount: 5, days: 8 });
    expect(change).toMatchObject({ kind: 'changed', isFinished: false });
    if (change?.kind !== 'changed') {
      return;
    }
    const changed = applied(play, change.patch);

    expect(changed.values).toEqual({ crowns: 7 });
    expect(work(changed)).toMatchObject({ cost: { amount: 5, currency: 'crowns' }, days: 8, done: 0 });

    const undone = applied(changed, change.undoPatch(changed));
    expect(undone.values).toEqual({ crowns: 9 });
    expect(work(undone)).toEqual(work(play));
  });

  it('returns what the work costs less', () => {
    const { play } = started();
    const change = changeTerms(crafting, contentOf(play), id, { amount: 1, days: 5 });

    expect(change?.kind === 'changed' && applied(play, change.patch).values).toEqual({ crowns: 11 });
  });

  it('keeps the terms on undo when more days are done than there were', () => {
    const { play } = started();
    const change = changeTerms(crafting, contentOf(play), 'supply-tar-rope-1', { amount: 3, days: 10 });
    const changed = applied(play, change?.kind === 'changed' ? change.patch : {});
    const later = applied(changed, { crafting: { 'supply-tar-rope-1': { done: 7 } } });

    expect(change?.kind === 'changed' && change.undoPatch(later)).toEqual({});
  });

  it('changes no cost in a coin that the rules no longer have', () => {
    const { play } = started();
    const bitsOnly = { ...crafting, currencies: crafting.currencies.slice(1) };

    expect(changeTerms(bitsOnly, contentOf(play), 'supply-tar-rope-1', { amount: 1, days: 5 })).toBeNull();
    expect(changeTerms(bitsOnly, contentOf(play), 'supply-tar-rope-1', { amount: 3, days: 4 })?.kind).toBe('changed');
    expect(cancelWork(bitsOnly, contentOf(play), 'supply-tar-rope-1')).toMatchObject({
      isRefunded: false,
      patch: { crafting: { 'supply-tar-rope-1': null } },
    });
  });

  it('says what is missing for a higher cost', () => {
    const { play } = started();

    expect(changeTerms(crafting, contentOf(play), id, { amount: 20, days: 5 })).toEqual({
      kind: 'missing',
      missing: 40,
    });
  });

  it('finishes the work when the days are done already, and undo brings it back', () => {
    const { play: fresh } = started();
    const play = applied(fresh, { crafting: { [id]: { done: 2 } } });
    const change = changeTerms(crafting, contentOf(play), id, { amount: 1, days: 2 });
    expect(change).toMatchObject({ kind: 'changed', isFinished: true });
    if (change?.kind !== 'changed') {
      return;
    }
    const finished = applied(play, change.patch);
    expect(finished.crafting).toEqual({});
    expect(finished.values).toEqual({ crowns: 11 });
    expect(quantities(finished)).toContainEqual([rope, 1]);

    const undone = applied(finished, change.undoPatch(finished));
    expect(undone.values).toEqual({ crowns: 9 });
    expect(work(undone)).toEqual(work(play));
    expect(quantities(undone)).toEqual([[wedge, 2]]);
  });
});

describe('Cancelling crafting work', () => {
  const id = 'supply-tar-rope-1';

  it('returns the cost before the first day and takes it again on undo', () => {
    const { play } = started();
    const cancelled = cancelWork(crafting, contentOf(play), id)!;
    const without = applied(play, cancelled.patch);

    expect(cancelled.isRefunded).toBe(true);
    expect(without).toEqual({ values: { crowns: 12 }, crafting: {} });

    const undone = applied(without, cancelled.undoPatch(without));
    expect(undone.values).toEqual({ crowns: 9 });
    expect(work(undone)).toEqual(work(play));
  });

  it('takes what is left when the returned money was spent', () => {
    const { play } = started();
    const cancelled = cancelWork(crafting, contentOf(play), id)!;
    const spent = applied(applied(play, cancelled.patch), { values: { crowns: 0, bits: 7 } });

    expect(applied(spent, cancelled.undoPatch(spent)).values).toEqual({ crowns: 0, bits: 0 });
  });

  it('keeps the money once a day is done', () => {
    const { play: fresh } = started();
    const play = applied(fresh, { crafting: { [id]: { done: 1 } } });
    const cancelled = cancelWork(crafting, contentOf(play), id)!;

    expect(cancelled.isRefunded).toBe(false);
    expect(applied(play, cancelled.patch)).toEqual({ values: { crowns: 9 }, crafting: {} });
  });
});

describe('The coins that show a worth', () => {
  it.each([
    [50, 'crowns', { amount: 5, currency: 'crowns' }],
    [5, 'crowns', { amount: 5, currency: 'bits' }],
    [25, 'crowns', { amount: 25, currency: 'bits' }],
    [30, 'bits', { amount: 30, currency: 'bits' }],
  ])('names %i in the largest coin that fits', (worth, currency, expected) => {
    expect(priceOfWorth(crafting.currencies, worth, currency)).toEqual(expected);
  });
});
