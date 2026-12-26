import type { RollDescription, RollResult } from '@lorewyrm/plugin-api';

import { isImpossible } from '../character-sheet/roll-circumstance';
import { parseDice, type RollDie, rollEachDie } from '../workflows/roll-dice';

export type RolledDice = Pick<RollResult, 'total' | 'dice'>;

const rolledTypes: ReadonlySet<RollDescription['type']> = new Set(['attack', 'check', 'save', 'damage']);
const mostDice = 100;
const mostSides = 1000;

export function rollableDice({ type, dice, circumstance }: RollDescription): string | null {
  if (!dice || !rolledTypes.has(type) || isImpossible(circumstance)) {
    return null;
  }
  const parsed = parseDice(dice);
  const isThrowable = parsed && parsed.count > 0 && parsed.count <= mostDice;
  return isThrowable && parsed.sides > 1 && parsed.sides <= mostSides ? dice : null;
}

export function rollDescribed(roll: RollDescription, die?: RollDie): RolledDice {
  const expression = rollableDice(roll);
  if (expression === null) {
    throw new Error(`The roll ${roll.id} has no dice to roll`);
  }
  const { total, dice } = rollEachDie(expression, die);
  return { total: roll.type === 'damage' ? Math.max(0, total) : total, dice };
}
