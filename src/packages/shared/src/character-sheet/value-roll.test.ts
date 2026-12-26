import { describe, expect, it } from 'vitest';

import type { RollDescription, SheetField } from '@lorewyrm/plugin-api';

import { valueRoll, withZeroBonus } from './value-roll';

const save: RollDescription = { id: 'save', type: 'save', modifier: 2, dice: '1d20+2', text: '1d20+2' };
const under: RollDescription = { id: 'under', type: 'roll-under', dice: '1d20', text: '12' };
const barred: RollDescription = {
  ...under,
  id: 'barred',
  circumstance: { tone: 'impossible', label: 'Cannot be made', short: 'X', reason: 'Bound hands' },
};
const card = (roll?: string): SheetField => ({ id: 'wit', widget: 'number', bind: 'values.wit', roll });

describe('valueRoll', () => {
  it('puts the button in the place of the number that is the modifier of the roll', () => {
    expect(valueRoll(card('save'), [save], 2)).toEqual({ roll: save, place: 'value' });
  });

  it.each([14, null])('puts the button beside the number %s, which is not its modifier', (shown) => {
    expect(valueRoll(card('save'), [save], shown)).toEqual({ roll: save, place: 'beside' });
  });

  it('keeps an impossible roll, so that its reason can be shown', () => {
    expect(valueRoll(card('barred'), [barred], 3)).toEqual({ roll: barred, place: 'beside' });
  });

  it.each([undefined, 'unknown', 'under'])('has nothing for the reference %s', (reference) => {
    expect(valueRoll(card(reference), [save, under], 2)).toBeNull();
  });
});

describe('withZeroBonus', () => {
  it.each([
    [0, '1d20', '1d20+0'],
    [0, '1d20+0', '1d20+0'],
    [2, '1d20+2', '1d20+2'],
    [undefined, '1d20', '1d20'],
  ])('names the bonus %s of %s as %s', (modifier, dice, named) => {
    expect(withZeroBonus({ ...save, modifier })(dice)).toBe(named);
  });
});
