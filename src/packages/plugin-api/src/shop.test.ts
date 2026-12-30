import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { coinsFor, shopAccount, shopErrors, shopOffers } from './shop.ts';
import { verifyPluginContract } from './testing/index.ts';
import { scriptBundle } from './testing/repository.ts';
import type { CharacterEntry, Entry, GoldenCase, Shop, ShopBudget } from './v1/schema-types.ts';

type ShopCase = {
  name: string;
  budget: ShopBudget[];
  purchases: CharacterEntry[];
  expected: {
    budget: number;
    spent: number;
    left: number;
    worths: (number | null)[];
    coins: { currency: string; amount: number }[];
  };
};

const fixture = JSON.parse(readFileSync(new URL('../fixtures/shop-cases.json', import.meta.url), 'utf8')) as {
  shop: Omit<Shop, 'budget'>;
  entries: Entry[];
  cases: ShopCase[];
};

const find = (id: string) => fixture.entries.find((entry) => entry.id === id) ?? null;

const shop: Shop = { ...fixture.shop, budget: [] };

describe('shopAccount', () => {
  it.each(fixture.cases.map((shopCase) => [shopCase.name, shopCase] as const))(
    'counts %s',
    (_, { budget, purchases, expected }) => {
      const stocked: Shop = { ...shop, budget };

      const account = shopAccount(stocked, { entries: purchases }, find);

      expect({
        budget: account.budget,
        spent: account.spent,
        left: account.left,
        worths: account.purchases.map(({ worth }) => worth),
        coins: coinsFor(stocked, account.left),
      }).toEqual(expected);
    },
  );
});

describe('shopOffers', () => {
  it('lists the own price and every bundle with its label', () => {
    expect(shopOffers(shop, find('test-system:goods:candle')!)).toEqual([
      { price: { amount: 1, currency: 'sp' }, worth: 10 },
      { bundle: 12, label: { en: 'Box' }, price: { amount: 1, currency: 'gp' }, worth: 100 },
    ]);
  });
});

const coins: Shop['currencies'] = [
  { key: 'big', label: { en: 'Big' }, value: 100 },
  { key: 'small', label: { en: 'Small' }, value: 1 },
];

describe('shopErrors', () => {
  it('accepts coins that give change', () => {
    expect(shopErrors({ ...shop, currencies: coins, budget: [{ currency: 'big', amount: 1 }] })).toEqual([]);
  });

  it.each([
    ['a key twice', [...coins, coins[0]!], [], /'big' is used twice/],
    ['no coin of the smallest unit', [coins[0]!], [], /no coin has the value 1/],
    [
      'a value that does not divide the next one',
      [...coins, { ...coins[0]!, key: 'odd', value: 30 }],
      [],
      /30 does not/,
    ],
    ['a budget in an unknown currency', coins, [{ currency: 'shell', amount: 1 }], /'shell' is no key/],
  ])('names %s', (_, currencies, budget, message) => {
    expect(shopErrors({ ...shop, currencies, budget })).toEqual([expect.stringMatching(message)]);
  });
});

describe('the test kit', () => {
  it('reports a shop that cannot give change', () => {
    const broken: Shop = { ...shop, currencies: [coins[0]!] };
    const bundle = scriptBundle(
      'stall',
      `definePlugin({
        deriveStats(character) { return { values: character.values }; },
        resolveRoll() { return { type: 'check', total: 1, dice: [], outcome: null }; },
        options() { return { shop: ${JSON.stringify(broken)} }; },
      });`,
      '1.55',
    );
    const stocking: GoldenCase = {
      name: 'the stall',
      operation: 'options',
      seed: 0,
      input: {
        workflow: 'create',
        step: 'gear',
        character: { systemId: 'stall', values: {}, choices: {}, entries: [] },
      },
      expected: { shop: broken },
    };

    expect(verifyPluginContract(bundle, [stocking])).toContainEqual(
      'stall / the stall: shop.currencies: no coin has the value 1, give the values in the smallest unit.',
    );
  });
});
