import { describe, expect, it } from 'vitest';

import { assignNumber, numbersFor, patternOf } from './assign-numbers';
import { baseValue, pointsFor, remainingPoints } from './budget';
import { rollDice } from './roll-dice';
import { findRow } from './table-row';

describe('rollDice', () => {
  const rolling =
    (...values: number[]) =>
    () =>
      values.shift()!;

  it.each([
    ['3d6', [1, 2, 3], 6],
    ['1d20+4', [10], 14],
    ['2d20kh1', [7, 15], 15],
    ['2d20kl1-1', [7, 15], 6],
    ['4d6kh3', [1, 6, 5, 4], 15],
  ])('rolls %s', (expression, dice, total) => {
    expect(rollDice(expression, rolling(...dice))).toBe(total);
  });

  it('stays within the sides of the die', () => {
    const rolls = Array.from({ length: 200 }, () => rollDice('1d6'));

    expect(Math.min(...rolls)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...rolls)).toBeLessThanOrEqual(6);
  });

  it('refuses an unknown notation', () => {
    expect(() => rollDice('d6')).toThrow('Invalid dice expression');
  });
});

describe('findRow', () => {
  const rows = [
    { when: [1, { min: 1, max: 3 }], result: { id: 'low' } },
    { when: [1, { min: 4, max: 6 }], result: { id: 'high' } },
  ] as Parameters<typeof findRow>[0];

  it('matches every die', () => {
    expect(findRow(rows, [1, 5])?.result.id).toBe('high');
    expect(findRow(rows, [2, 5])).toBeNull();
    expect(findRow(rows, [1])).toBeNull();
  });
});

describe('assign numbers', () => {
  it('offers each number as often as the pattern has it', () => {
    expect(numbersFor([1, 1, 2], {}, 'str')).toEqual([2, 1]);
    expect(numbersFor([1, 1, 2], { dex: 1, con: 2 }, 'str')).toEqual([1]);
    expect(numbersFor([1, 1, 2], { str: 2 }, 'str')).toEqual([2, 1]);
  });

  it('finds the pattern of a saved selection', () => {
    expect(
      patternOf(
        [
          [2, 1],
          [1, 1, 1],
        ],
        { str: 1, dex: 1 },
      ),
    ).toBe(1);
    expect(
      patternOf(
        [
          [2, 1],
          [1, 1, 1],
        ],
        {},
      ),
    ).toBe(0);
  });

  it('removes a target', () => {
    expect(assignNumber({ str: 2, dex: 1 }, 'str', null)).toEqual({ dex: 1 });
  });
});

describe('budget', () => {
  const item = { target: 'firearms', min: 0, costs: [0, 5, 15, 30] };

  it('charges only what was raised', () => {
    expect(pointsFor(item, 1, 3)).toBe(25);
    expect(baseValue(item, 3, 25)).toBe(1);
    expect(baseValue(item, 2, 0)).toBe(2);
    expect(baseValue(item, 9, 0)).toBe(3);
  });

  it('charges nothing for a value above the cost table', () => {
    expect(pointsFor(item, 3, 6)).toBe(0);
  });

  it('counts what is left', () => {
    expect(remainingPoints({ id: 'karma', type: 'budget', budget: 20, items: [item] }, { firearms: 15 })).toBe(5);
  });
});
