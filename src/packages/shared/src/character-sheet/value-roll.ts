import type { RollDescription, SheetField } from '@lorewyrm/plugin-api';

import { rollableDice } from '../rolls/described-dice';
import { isImpossible } from './roll-circumstance';

export type ValueRoll = { roll: RollDescription; place: 'value' | 'beside' };

export function valueRoll(
  field: SheetField,
  rolls: readonly RollDescription[],
  shown: number | null,
): ValueRoll | null {
  const roll = rolls.find(({ id }) => id === field.roll);
  if (!roll || (rollableDice(roll) === null && !isImpossible(roll.circumstance))) {
    return null;
  }
  return { roll, place: shown !== null && roll.modifier === shown ? 'value' : 'beside' };
}

// Why: a button that shows +0 has to be named with it, although the dice leave a bonus of 0 out.
export function withZeroBonus(roll: RollDescription): (dice: string) => string {
  return (dice) => (roll.modifier === 0 && !/[+-]\d+$/.test(dice) ? `${dice}+0` : dice);
}
