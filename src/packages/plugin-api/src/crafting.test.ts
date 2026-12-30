import { describe, expect, it } from 'vitest';

import { craftingErrors, craftingPurse, daysLeft, pacePerDay, payment, priceWorth, refund } from './crafting.ts';
import { verifyPluginContract } from './testing/index.ts';
import { scriptBundle } from './testing/repository.ts';
import type { Crafting, GoldenCase } from './v1/schema-types.ts';

const coin = (key: string, value: number) => ({ key, label: { en: key }, value });
const crafting: Crafting = { entries: { types: ['gear'] }, currencies: [coin('crowns', 10), coin('bits', 1)] };

const purseOf = (held: Record<string, number>) => craftingPurse(crafting, (key) => held[key] ?? 0);
const bits = (amount: number) => ({ amount, currency: 'bits' });
const crowns = (amount: number) => ({ amount, currency: 'crowns' });

describe('craftingPurse', () => {
  it('holds what the character has, and nothing of a value below zero', () => {
    expect(purseOf({ crowns: 3, bits: -2 }).budget).toEqual([
      { currency: 'crowns', amount: 3 },
      { currency: 'bits', amount: 0 },
    ]);
  });
});

describe('priceWorth', () => {
  it('counts in the smallest unit and knows no other currency', () => {
    expect(priceWorth(crafting.currencies, crowns(3))).toBe(30);
    expect(priceWorth(crafting.currencies, { amount: 3, currency: 'shells' })).toBeNull();
  });
});

describe('payment', () => {
  it.each<[string, Record<string, number>, { amount: number; currency: string }, Record<string, number>]>([
    ['from the currency of the price alone', { crowns: 12, bits: 40 }, bits(12), { bits: 28 }],
    ['the whole of the currency of the price', { crowns: 3, bits: 40 }, crowns(3), { crowns: 0 }],
    ['nothing for a price of nothing', { crowns: 1 }, bits(0), {}],
    ['with a larger coin and change', { crowns: 2, bits: 5 }, bits(12), { crowns: 1, bits: 3 }],
    ['with smaller coins', { crowns: 1, bits: 15 }, crowns(2), { crowns: 0, bits: 5 }],
    ['everything there is', { crowns: 1, bits: 2 }, bits(12), { crowns: 0, bits: 0 }],
  ])('pays %s and names only what changes', (_, held, price, coins) => {
    expect(payment(purseOf(held), price)).toEqual({ kind: 'paid', coins });
  });

  it('says how much is missing in the smallest unit', () => {
    expect(payment(purseOf({ crowns: 12, bits: 40 }), crowns(20))).toEqual({ kind: 'missing', missing: 40 });
  });

  it('cannot pay a currency the crafting does not declare', () => {
    expect(payment(purseOf({ crowns: 12 }), { amount: 1, currency: 'shells' })).toBeNull();
  });
});

describe('refund', () => {
  it('adds the price to its own currency', () => {
    expect(refund(purseOf({ crowns: 2, bits: 5 }), bits(12))).toEqual({ bits: 17 });
  });

  it('changes nothing for a currency the crafting no longer declares', () => {
    expect(refund(purseOf({ crowns: 2 }), { amount: 4, currency: 'shells' })).toEqual({});
  });
});

describe('the pace of a work', () => {
  it.each<[string, number | undefined, number]>([
    ['without helpers', undefined, 1],
    ['with none', 0, 1],
    ['with one', 1, 2],
    ['with two', 2, 3],
    ['with more than the recipe counts', 5, 3],
  ])('is counted %s', (_, helpers, pace) => {
    expect(pacePerDay({ helpers, pace: [2, 3] })).toBe(pace);
  });

  it('is one day of one person for work that takes no helpers', () => {
    expect(pacePerDay({ helpers: 2 })).toBe(1);
  });

  it('rounds the days that are left up and never goes below zero', () => {
    expect(daysLeft({ days: 5, done: 0 })).toBe(5);
    expect(daysLeft({ days: 5, done: 0, helpers: 1, pace: [2, 3] })).toBe(3);
    expect(daysLeft({ days: 5, done: 7 })).toBe(0);
  });
});

describe('craftingErrors', () => {
  it.each([
    ['a currency twice', [coin('bits', 1), coin('bits', 1)], /'bits' is used twice/],
    ['no smallest coin', [coin('crowns', 10)], /no coin has the value 1/],
    ['values without change', [coin('bits', 1), coin('mark', 4), coin('crowns', 10)], /4 does not divide 10/],
  ])('names %s', (_, currencies, message) => {
    expect(craftingErrors({ ...crafting, currencies })).toEqual([expect.stringMatching(message)]);
  });

  it('accepts coins that give change', () => {
    expect(craftingErrors(crafting)).toEqual([]);
  });
});

describe('the test kit', () => {
  const recipes = { 'stall:gear:rope': { cost: { amount: 1, currency: 'shells' }, days: 1 } };
  const stall = (declared?: Crafting) => {
    const bundle = scriptBundle(
      'stall',
      `definePlugin({
        deriveStats(character) { return { values: character.values }; },
        resolveRoll() { return { type: 'check', total: 1, dice: [], outcome: null }; },
        crafting() { return ${JSON.stringify(recipes)}; },
      });`,
      '1.55',
    );
    return { ...bundle, pack: { ...bundle.pack, ...(declared ? { crafting: declared } : {}) } };
  };
  const asking: GoldenCase = {
    name: 'the rope',
    operation: 'crafting',
    seed: 0,
    input: {
      character: { systemId: 'stall', values: {}, choices: {}, entries: [] },
      entries: ['stall:gear:rope'],
    },
    expected: recipes,
  };

  it('asks for a golden case of crafting', () => {
    expect(verifyPluginContract(stall(crafting), [])).toContain(
      'stall: the pack declares crafting, so add a golden case of crafting.',
    );
  });

  it('reports a price in a currency the pack does not declare', () => {
    expect(verifyPluginContract(stall(crafting), [asking])).toContain(
      'stall / the rope: the recipe of "stall:gear:rope" costs "shells", which is no key of crafting.currencies. Add it there.',
    );
  });

  it('reports recipes the app never asks for', () => {
    expect(verifyPluginContract(stall(), [asking])).toContain(
      'stall / the rope: the hook answers recipes, but the app asks none without crafting in the pack. Declare pack.crafting.',
    );
  });
});
