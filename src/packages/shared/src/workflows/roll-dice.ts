import { sum } from '@lorewyrm/plugin-api';

const expressionPattern = /^(\d+)d(\d+)(?:(kh|kl)(\d+))?([+-]\d+)?$/;
const range = 2 ** 32;

export type RollDie = (sides: number) => number;

export const rollDie: RollDie = (sides) => {
  const limit = range - (range % sides);
  const buffer = new Uint32Array(1);
  do {
    crypto.getRandomValues(buffer);
  } while (buffer[0]! >= limit);
  return (buffer[0]! % sides) + 1;
};

export function isDiceExpression(expression: string): boolean {
  return expressionPattern.test(expression);
}

export function rollDice(expression: string, roll: RollDie = rollDie): number {
  const match = expressionPattern.exec(expression);
  if (!match) {
    throw new Error(`Invalid dice expression: ${expression}`);
  }
  const [, count, sides, mode, keep, bonus] = match;
  const dice = Array.from({ length: Number(count) }, () => roll(Number(sides))).sort((a, b) => b - a);
  const kept = mode === 'kh' ? dice.slice(0, Number(keep)) : mode === 'kl' ? dice.slice(-Number(keep)) : dice;
  return sum(kept) + Number(bonus ?? 0);
}
