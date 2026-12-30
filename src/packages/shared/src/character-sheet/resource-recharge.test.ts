import { describe, expect, it } from 'vitest';

import type { DerivedStats, SheetRest } from '@lorewyrm/plugin-api';

import { amountAtRest, rechargesOf, returnedUses } from './resource-recharge';

const breather: SheetRest = {
  id: 'breather',
  label: { en: 'Breather' },
  recharge: ['breather'],
  spend: { resource: 'dice', restores: 'health', sides: 'sides', bonus: 'bonus' },
};
const night: SheetRest = { id: 'night', label: { en: 'Night' }, recharge: ['breather', 'night'] };
const some = { rest: 'breather', amount: 1 };
const stats: DerivedStats = {
  values: { sides: 8, bonus: 0 },
  resources: {
    health: { max: 20, recharges: [{ rest: 'breather', amount: 2 }] },
    dice: { max: 4, recharges: [some] },
    calls: { max: 3, recharges: [some, { rest: 'night', amount: 'all' }] },
    charms: {
      max: 5,
      recharges: [
        { rest: 'night', amount: 3 },
        { rest: 'breather', amount: 2 },
      ],
    },
    relic: { max: 2, recharges: [{ rest: 'eclipse', amount: 1 }] },
  },
};

describe('the recharges of a resource', () => {
  it('gives the greatest amount of the entries a rest matches, and never adds them', () => {
    const { calls, charms, relic } = stats.resources!;

    expect([amountAtRest(calls!, breather), amountAtRest(calls!, night)]).toEqual([1, 'all']);
    expect([amountAtRest(charms!, breather), amountAtRest(charms!, night)]).toEqual([2, 3]);
    expect([amountAtRest(relic!, breather), amountAtRest(relic!, night)]).toEqual([null, null]);
  });

  it('names a rest once per entry that decides an amount, in the order of the rests', () => {
    const { calls, relic } = stats.resources!;
    const rests = [breather, night];

    expect(rechargesOf(rests, calls!)).toEqual([
      { rest: breather, amount: 1 },
      { rest: night, amount: 'all' },
    ]);
    expect(rechargesOf(rests, { max: 1, recharge: 'breather' })).toEqual([{ rest: breather, amount: 'all' }]);
    expect(rechargesOf(rests, relic!)).toEqual([]);
  });

  it('names two rests that give the same amount through entries of their own', () => {
    const dawn: SheetRest = { id: 'dawn', label: { en: 'Dawn' }, recharge: ['dawn'] };
    const resource = { max: 3, recharges: [some, { rest: 'dawn', amount: 1 }] };

    expect(rechargesOf([breather, dawn, night], resource)).toEqual([
      { rest: breather, amount: 1 },
      { rest: dawn, amount: 1 },
    ]);
  });

  it('names both rests that give the same amount, whatever the order of the entries and the rests', () => {
    const first = { rest: 'breather', amount: 1 };
    const second = { rest: 'night', amount: 1 };
    const named = [
      { rest: breather, amount: 1 },
      { rest: night, amount: 1 },
    ];

    for (const recharges of [
      [first, second],
      [second, first],
    ]) {
      expect(rechargesOf([breather, night], { max: 3, recharges })).toEqual(named);
      expect(rechargesOf([night, breather], { max: 3, recharges })).toEqual(named.toReversed());
    }
    expect(rechargesOf([breather, night], { max: 3, recharges: [first] })).toEqual([{ rest: breather, amount: 1 }]);
  });

  it('lists only what is used and comes back, never more than the maximum', () => {
    expect(returnedUses(night, stats, { used: { calls: 9, relic: 1, charms: 0 } })).toEqual([
      { key: 'calls', count: 3, max: 3, isLimited: false },
    ]);
    expect(returnedUses(breather, stats, { used: { charms: 1 } })).toEqual([
      { key: 'charms', count: 1, max: 5, isLimited: true },
    ]);
    expect(returnedUses(night, stats, {})).toEqual([]);
  });

  it('counts the chosen dice of the resource that the rest spends', () => {
    expect(returnedUses(breather, stats, { used: { health: 10 } }, { dice: 2 })).toEqual([
      { key: 'health', count: 2, max: 20, isLimited: true },
      { key: 'dice', count: 1, max: 4, isLimited: true },
    ]);
  });
});
