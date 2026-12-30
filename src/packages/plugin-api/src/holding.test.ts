import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { holdingAnswerErrors, holdingErrors } from './holding.ts';
import { createFakeHost, readPluginDirectory, verifyPluginContract } from './testing/index.ts';
import { repositoryRoot, scriptBundle } from './testing/repository.ts';
import type { Entry, FacilityTerms, GoldenCase, Holding, HoldingAnswer } from './v1/schema-types.ts';

const label = { en: 'x' };
const coin = (key: string, value: number) => ({ key, label, value });
const holding: Holding = {
  name: { en: 'Station' },
  plural: { en: 'Stations' },
  facilities: { types: ['room'] },
  currencies: [coin('crowns', 10), coin('bits', 1)],
};
const size = (id: string, currency = 'bits') => ({ id, name: label, cost: { amount: 5, currency }, days: 3 });
const answer = (forge: FacilityTerms): HoldingAnswer => ({
  holding: {
    turnDays: 7,
    limits: [{ id: 'rooms', label: 'Rooms', max: 2 }],
    facilities: { 'plain:room:forge': forge },
  },
});

describe('holdingErrors', () => {
  it('names coins that cannot give change', () => {
    expect(holdingErrors(holding)).toEqual([]);
    expect(holdingErrors({ ...holding, currencies: [coin('crowns', 10)] })).toEqual([
      'holding.currencies: no coin has the value 1, give the values in the smallest unit.',
    ]);
  });
});

describe('holdingAnswerErrors', () => {
  it('accepts no holding and one whose names all exist', () => {
    const smelt = { id: 'smelt', name: label, days: 7, sizes: ['small'], yields: [{ money: 3, currency: 'crowns' }] };

    expect(holdingAnswerErrors(undefined, {})).toEqual([]);
    expect(holdingAnswerErrors(holding, answer({ limit: 'rooms', sizes: [size('small')], orders: [smelt] }))).toEqual(
      [],
    );
  });

  it('names a holding without pack.holding', () => {
    expect(holdingAnswerErrors(undefined, answer({ sizes: [size('small')] }))).toEqual([
      'the hook answers a holding, but the app asks for none without holding in the pack. Declare pack.holding.',
    ]);
  });

  it('names each currency, limit, size and order that does not fit', () => {
    const order = { id: 'smelt', name: label, days: 7 };
    const forge: FacilityTerms = {
      limit: 'halls',
      sizes: [size('small', 'shells'), size('small')],
      orders: [
        { ...order, sizes: ['huge'], yields: [{ money: '1d6', currency: 'pearls' }] },
        { ...order, cost: { amount: 1, currency: 'shells' } },
      ],
    };

    expect(holdingAnswerErrors(holding, answer(forge))).toEqual([
      'the facility "plain:room:forge" names the currency "shells", which is no key of holding.currencies. Add it there.',
      'the facility "plain:room:forge" names the currency "pearls", which is no key of holding.currencies. Add it there.',
      'the facility "plain:room:forge" counts for the limit "halls", which the answer does not have. Add it to limits.',
      'the facility "plain:room:forge" has two sizes "small". Give every size an id of its own.',
      'the facility "plain:room:forge" has two orders "smelt". Give every order an id of its own.',
      'the order "smelt" of the facility "plain:room:forge" asks for the size "huge", which the facility does not have.',
    ]);
  });
});

describe('the plugin contract', () => {
  const answering = (result: HoldingAnswer) => ({
    ...scriptBundle(
      'plain',
      `definePlugin({ deriveStats: () => ({ values: {} }), resolveRoll: () => ({ type: 'x', total: 0, dice: [], outcome: null }), holding: () => (${JSON.stringify(result)}) });`,
    ),
    pack: { entries: [], holding },
  });
  const character = { systemId: 'plain', level: 1, values: {}, choices: {}, entries: [] };
  const cases = (expected?: HoldingAnswer): GoldenCase[] => [
    { name: 'stats', operation: 'deriveStats', seed: 1, input: character, expected: { values: {} } },
    {
      name: 'roll',
      operation: 'resolveRoll',
      seed: 1,
      input: { roll: { id: 'a', type: 'x' } },
      expected: { type: 'x', total: 0, dice: [], outcome: null },
    },
    ...(expected
      ? [
          {
            name: 'holding',
            operation: 'holding' as const,
            seed: 1,
            input: { character, facilities: ['plain:room:forge'], rules: [] },
            expected,
          },
        ]
      : []),
  ];

  it('asks for a golden case of a declared holding and checks its answer', () => {
    const wrong = answer({ sizes: [size('small', 'shells')] });

    expect(verifyPluginContract(answering({}), cases())).toEqual([
      'plain: the pack declares a holding, so add a golden case of holding.',
    ]);
    expect(verifyPluginContract(answering({}), cases({}))).toEqual([]);
    expect(verifyPluginContract(answering(wrong), cases(wrong))).toEqual([
      'plain / holding: the facility "plain:room:forge" names the currency "shells", which is no key of holding.currencies. Add it there.',
    ]);
  });
});

describe('the way station of the drift caravan', () => {
  const { bundle } = readPluginDirectory(
    join(repositoryRoot, 'src/packages/plugin-api/fixtures/plugins/drift-caravan'),
  );
  const { entries: compendium } = JSON.parse(
    readFileSync(
      join(repositoryRoot, 'src/packages/plugin-api/fixtures/content-packs/drift-caravan-stations/pack.json'),
      'utf8',
    ),
  ) as { entries: Entry[] };
  const idsOf = (type: string) => compendium.filter((entry) => entry.type === type).map(({ id }) => id);
  const ask = (level: number, rules = idsOf('station-rule'), entries: { id: string }[] = []) => {
    const host = createFakeHost({ compendium, refusesInvalidIds: true });
    host.load(bundle);
    const character = { systemId: 'drift-caravan', level, values: {}, choices: {}, entries };
    const input = { character, facilities: idsOf('station-room'), rules };
    return host.call('drift-caravan', 'holding', input) as HoldingAnswer;
  };
  const room = (result: HoldingAnswer, slug: string) =>
    result.holding?.facilities[`drift-caravan:station-room:${slug}`];

  it('takes everything from the content pack and answers only names that exist', () => {
    const result = ask(2);

    expect(result.holding).toMatchObject({ turnDays: 7, limits: [{ max: 2 }, { id: 'rooms', max: 2 }] });
    expect(Object.keys(result.holding?.facilities ?? {})).toEqual(idsOf('station-room'));
    expect(holdingAnswerErrors(bundle.pack.holding, result)).toEqual([]);
    expect(ask(4).holding?.limits?.[1]?.max).toBe(3);
  });

  it('allows no station below the level of the rules or without the rules', () => {
    expect(ask(1)).toEqual({});
    expect(ask(2, [])).toEqual({});
  });

  it('says which requirements of a room are met', () => {
    expect(room(ask(2), 'signal-tower')?.requirements).toEqual([{ text: 'Role: Scout', met: false }]);
    expect(room(ask(2, undefined, [{ id: 'drift-caravan:role:scout' }]), 'signal-tower')?.requirements).toEqual([
      { text: 'Role: Scout', met: true },
    ]);
    expect(room(ask(2), 'bell-foundry')?.requirements).toEqual([{ text: 'At least level 4', met: false }]);
  });
});
