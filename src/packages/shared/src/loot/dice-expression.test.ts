import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { averageOf, type DiceExpression, findDice, formatAverage, formatDice, rollExpression } from './dice-expression';

const dice = (count: number, sides: number, rest: Partial<DiceExpression> = {}): DiceExpression => ({
  count,
  sides,
  factor: 1,
  bonus: 0,
  ...rest,
});

describe('findDice', () => {
  it.each([
    ['2W6', dice(2, 6)],
    ['2d6 gold pieces', dice(2, 6)],
    ['W6 Dolche', dice(1, 6)],
    ['Beutel mit 2w6 GM', dice(2, 6)],
    ['2 W6 GM', dice(2, 6)],
    ['(3d8+2)', dice(3, 8, { bonus: 2 })],
    ['3W8 − 1', dice(3, 8, { bonus: -1 })],
    ['3d8 - 1 arrows', dice(3, 8, { bonus: -1 })],
    ['W6 × 10 GM', dice(1, 6, { factor: 10 })],
    ['2d6x10 gp', dice(2, 6, { factor: 10 })],
    ["1d4 × 1'000 gp", dice(1, 4, { factor: 1000 })],
    ['1W4 × 1.000 + 5 GM', dice(1, 4, { factor: 1000, bonus: 5 })],
    ['(2d6) × 10 gp', dice(2, 6, { factor: 10 })],
    ['(2d6+3) × 10 gp', dice(2, 6, { factor: 10, bonus: 30 })],
    ['(1W4 × 2 − 1) x 100 + 5 GM', dice(1, 4, { factor: 200, bonus: -95 })],
    ['(2d6+3) x Goldring', dice(2, 6, { bonus: 3 })],
    ['2d6, then 4d8', dice(2, 6)],
    ['500d6 or 2d4', dice(2, 4)],
    ['2d6 x Goldring', dice(2, 6)],
    ['100d1000', dice(100, 1000)],
  ])('reads %s', (text, expected) => {
    expect(findDice(text)).toEqual(expected);
  });

  it.each([
    'und 20 GM',
    'Schwert und20',
    'Hand6',
    'Rod of D6X',
    '2d6kh1',
    '0d6',
    '2d1',
    '101d6',
    '1d1001',
    'W6 2'.replace('W6', 'WW6'),
    '20 gold',
    '',
  ])('finds no dice in %j', (text) => {
    expect(findDice(text)).toBeNull();
  });
});

describe('a dice expression', () => {
  it.each([
    [dice(2, 6), 7],
    [dice(1, 6), 3.5],
    [dice(3, 8, { bonus: -1 }), 12.5],
    [dice(1, 6, { factor: 10 }), 35],
  ])('has the exact average of %j', (expression, average) => {
    expect(averageOf(expression)).toBe(average);
  });

  it('rolls every die, then applies the factor and the bonus', () => {
    const results = [2, 5];

    expect(rollExpression(dice(2, 6, { factor: 10, bonus: 3 }), () => results.shift()!)).toBe(73);
  });

  it('is written in the notation of the language', () => {
    const expression = dice(2, 6, { factor: 1000, bonus: -1 });

    expect(formatDice(expression, Locale.English)).toBe('2d6 × 1,000 − 1');
    expect(formatDice(expression, Locale.German)).toBe('2W6 × 1.000 − 1');
    expect(formatAverage(dice(1, 6), Locale.English)).toBe('3.5');
    expect(formatAverage(dice(1, 6), Locale.German)).toBe('3,5');
  });
});
