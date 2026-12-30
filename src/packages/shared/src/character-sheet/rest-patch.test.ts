import { describe, expect, it } from 'vitest';

import type { DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

import { restPatch } from './rest-patch';
import { diceLeft, rollableDice, shownSpends } from './rest-spends';

const stats: DerivedStats = {
  values: { 'hitDie.sides': 10, conModifier: -2 },
  resources: {
    hitPoints: { max: 30, recharge: 'long-rest' },
    hitDice: { max: 3, recharge: 'long-rest' },
    surge: { max: 1, recharge: 'short-rest' },
    relic: { max: 1 },
  },
};
const short: SheetRest = {
  id: 'short-rest',
  label: { en: 'Short Rest' },
  recharge: ['short-rest'],
  spend: { resource: 'hitDice', restores: 'hitPoints', sides: 'hitDie.sides', bonus: 'conModifier' },
};
const long: SheetRest = {
  id: 'long-rest',
  label: { en: 'Long Rest' },
  recharge: ['short-rest', 'long-rest'],
  clears: ['hitPoints.temp', 'other'],
  lowersConditions: ['x:rule:tired', 'x:rule:gone'],
};

describe('restPatch', () => {
  it('spends dice, each for at least one point, and gives back what recharges', () => {
    const play = { used: { hitPoints: 20, hitDice: 1, surge: 1, relic: 1 } };

    expect(diceLeft(short.spend!, stats, play)).toBe(2);
    expect(restPatch(short, stats, play, { hitDice: [7, 1] })).toEqual({
      restored: 6,
      patch: { used: { hitPoints: 14, hitDice: 3, surge: null } },
    });
  });

  it('never restores more than is missing', () => {
    expect(restPatch(short, stats, { used: { hitPoints: 3 } }, { hitDice: [9] })).toEqual({
      restored: 3,
      patch: { used: { hitPoints: null, hitDice: 1 } },
    });
  });

  it('heals from zero when more damage is stored than the maximum allows', () => {
    expect(restPatch(short, stats, { used: { hitPoints: 45 } }, { hitDice: [10] })).toEqual({
      restored: 8,
      patch: { used: { hitPoints: 22, hitDice: 1 } },
    });
  });

  it('gives everything back, clears values and lowers conditions', () => {
    const play = {
      used: { hitPoints: 20, hitDice: 1, relic: 1 },
      values: { 'hitPoints.temp': 5, gold: 2 },
      conditions: { 'x:rule:tired': 3, 'x:rule:prone': 1 },
    };

    expect(restPatch(long, stats, play).patch).toEqual({
      used: { hitPoints: null, hitDice: null },
      values: { 'hitPoints.temp': null },
      conditions: { 'x:rule:tired': 2 },
    });
    expect(restPatch(long, stats, { conditions: { 'x:rule:tired': 1 } }).patch).toEqual({
      conditions: { 'x:rule:tired': null },
    });
    expect(restPatch(long, stats, {}).patch).toEqual({});
  });

  it('gives back the amount of a rest, never more than is used, counting from the maximum', () => {
    const limited: DerivedStats = {
      values: {},
      resources: {
        surge: {
          max: 3,
          recharges: [
            { rest: 'short-rest', amount: 1 },
            { rest: 'long-rest', amount: 'all' },
          ],
        },
        charm: { max: 5, recharges: [{ rest: 'short-rest', amount: 2 }] },
      },
    };
    const left = (rest: SheetRest, used: Record<string, number>) => restPatch(rest, limited, { used }).patch.used;

    expect(left(short, { surge: 3 })).toEqual({ surge: 2 });
    expect(left(short, { surge: 2 })).toEqual({ surge: 1 });
    expect(left(long, { surge: 3 })).toEqual({ surge: null });
    expect(left(short, { charm: 1 })).toEqual({ charm: null });
    expect(left(short, { charm: 9 })).toEqual({ charm: 3 });
    expect(left(short, { surge: 0 })).toBeUndefined();
  });

  it('gives part of the spent dice back in the same rest', () => {
    const limited: DerivedStats = {
      values: stats.values,
      resources: {
        hitPoints: { max: 30, recharges: [{ rest: 'short-rest', amount: 2 }] },
        hitDice: { max: 4, recharges: [{ rest: 'short-rest', amount: 1 }] },
      },
    };

    expect(restPatch(short, limited, { used: { hitPoints: 20 } }, { hitDice: [5, 5] })).toEqual({
      restored: 6,
      patch: { used: { hitPoints: 12, hitDice: 1 } },
    });
    expect(restPatch(short, limited, { used: { hitPoints: 2 } }, { hitDice: [8] }).patch).toEqual({
      used: { hitPoints: null, hitDice: null },
    });
  });

  it('leaves dice spent by a rest that gives all of them back when none was used before', () => {
    expect(
      restPatch({ ...short, recharge: ['long-rest'] }, stats, { used: { hitPoints: 20 } }, { hitDice: [5] }).patch,
    ).toEqual({
      used: { hitPoints: null, hitDice: 1 },
    });
  });

  describe('with several kinds of dice', () => {
    const kind = (die: string) => ({
      resource: `dice.${die}`,
      restores: 'hitPoints',
      sides: `sides.${die}`,
      bonus: 'conModifier',
    });
    const breather: SheetRest = {
      id: 'breather',
      label: { en: 'Breather' },
      recharge: ['short-rest'],
      spends: [kind('d6'), kind('d8'), kind('d10')],
    };
    const mixed: DerivedStats = {
      values: { 'sides.d8': 8, 'sides.d10': 10, conModifier: 1 },
      resources: { hitPoints: { max: 40 }, 'dice.d6': { max: 0 }, 'dice.d8': { max: 3 }, 'dice.d10': { max: 2 } },
    };

    it('counts each kind on its own and adds up what they restore', () => {
      const play = { used: { hitPoints: 30, 'dice.d8': 1 } };

      expect(restPatch(breather, mixed, play, { 'dice.d8': [5, 3], 'dice.d10': [7] })).toEqual({
        restored: 18,
        patch: { used: { hitPoints: 12, 'dice.d8': 3, 'dice.d10': 1 } },
      });
      expect(restPatch(breather, mixed, play, { 'dice.d8': [], 'dice.d10': [7] }).patch).toEqual({
        used: { hitPoints: 22, 'dice.d10': 1 },
      });
    });

    it('never restores more than is missing over all kinds', () => {
      const play = { used: { hitPoints: 8 } };

      expect(restPatch(breather, mixed, play, { 'dice.d8': [5], 'dice.d10': [7] })).toEqual({
        restored: 8,
        patch: { used: { hitPoints: null, 'dice.d8': 1, 'dice.d10': 1 } },
      });
    });

    it('shows the kinds the character has and rolls those with sides', () => {
      expect(shownSpends(breather, mixed).map(({ resource }) => resource)).toEqual(['dice.d8', 'dice.d10']);
      expect(rollableDice(breather, { ...mixed, values: { 'sides.d8': 8 } }, { 'dice.d8': 2, 'dice.d10': 1 })).toEqual({
        'dice.d8': 2,
      });
    });
  });
});
