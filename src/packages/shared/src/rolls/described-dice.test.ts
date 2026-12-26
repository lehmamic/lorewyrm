import { describe, expect, it } from 'vitest';

import type { RollDescription } from '@lorewyrm/plugin-api';

import { rollableDice, rollDescribed } from './described-dice';

const described = (rest: Partial<RollDescription>): RollDescription => ({
  id: 'roll',
  type: 'check',
  text: 'x',
  dice: '1d20+5',
  ...rest,
});
const rolling =
  (...values: number[]) =>
  () =>
    values.shift()!;
const impossible = { tone: 'impossible' as const, label: 'No', short: 'X', reason: 'No' };

describe('rollableDice', () => {
  it.each(['attack', 'check', 'save', 'damage'] as const)('rolls the dice of %s', (type) => {
    expect(rollableDice(described({ type }))).toBe('1d20+5');
  });

  it.each([
    ['a roll without dice', { type: 'save', dice: undefined }],
    ['a pool', { type: 'pool' }],
    ['a duality roll', { type: 'duality' }],
    ['a roll under', { type: 'roll-under' }],
    ['an impossible roll', { circumstance: impossible }],
    ['an unknown expression', { dice: '1d8+1d6' }],
    ['fixed damage', { type: 'damage', dice: '1d1+3' }],
    ['no die', { dice: '0d6' }],
    ['too many dice', { dice: '101d6' }],
    ['a die with too many sides', { dice: '1d4294967297' }],
  ] as const)('leaves %s as text', (_, rest) => {
    expect(rollableDice(described(rest))).toBeNull();
  });
});

describe('rollDescribed', () => {
  it.each([
    ['2d20kh1+5', [7, 15], 20, [false, true]],
    ['2d20kl1+5', [7, 15], 12, [true, false]],
    ['2d20kl1', [15, 7], 7, [false, true]],
  ])('keeps the right die of %s and shows the other', (dice, values, total, kept) => {
    const result = rollDescribed(described({ dice }), rolling(...values));

    expect(result).toEqual({ total, dice: values.map((value, index) => ({ sides: 20, value, kept: kept[index] })) });
  });

  it('counts damage as at least 0, but not a check', () => {
    expect(rollDescribed(described({ type: 'damage', dice: '1d4-3' }), () => 1).total).toBe(0);
    expect(rollDescribed(described({ dice: '1d4-3' }), () => 1).total).toBe(-2);
  });

  it('refuses a roll without dice to roll', () => {
    expect(() => rollDescribed(described({ dice: '1d1' }))).toThrow('no dice to roll');
  });
});
