import { type RolledDie, sum } from '@lorewyrm/plugin-api';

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

export function parseDice(expression: string) {
  const match = expressionPattern.exec(expression);
  if (!match) {
    return null;
  }
  const [, count, sides, mode, keep, bonus] = match;
  return { count: Number(count), sides: Number(sides), mode, keep: Number(keep), bonus: Number(bonus ?? 0) };
}

export function isDiceExpression(expression: string): boolean {
  return parseDice(expression) !== null;
}

export function rollEachDie(expression: string, roll: RollDie = rollDie): { total: number; dice: RolledDie[] } {
  const parsed = parseDice(expression);
  if (!parsed) {
    throw new Error(`Invalid dice expression: ${expression}`);
  }
  const { count, sides, mode, keep, bonus } = parsed;
  const values = Array.from({ length: count }, () => roll(sides));
  const highestFirst = [...values.keys()].sort((a, b) => values[b]! - values[a]!);
  const kept = new Set(
    mode === 'kh' ? highestFirst.slice(0, keep) : mode === 'kl' ? highestFirst.slice(-keep) : highestFirst,
  );
  const dice = values.map((value, index) => ({ sides, value, kept: kept.has(index) }));
  return { total: sum(dice.filter((die) => die.kept).map((die) => die.value)) + bonus, dice };
}

export function rollDice(expression: string, roll: RollDie = rollDie): number {
  return rollEachDie(expression, roll).total;
}
