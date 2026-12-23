import { describe, expect, it } from 'vitest';

import type { DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

import { diceLeft, restPatch } from './rest-patch';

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

    expect(diceLeft(short, stats, play)).toBe(2);
    expect(restPatch(short, stats, play, [7, 1])).toEqual({
      restored: 6,
      patch: { used: { hitPoints: 14, hitDice: 3, surge: null } },
    });
  });

  it('never restores more than is missing', () => {
    expect(restPatch(short, stats, { used: { hitPoints: 3 } }, [9])).toEqual({
      restored: 3,
      patch: { used: { hitPoints: null, hitDice: 1 } },
    });
  });

  it('heals from zero when more damage is stored than the maximum allows', () => {
    expect(restPatch(short, stats, { used: { hitPoints: 45 } }, [10])).toEqual({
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
});
