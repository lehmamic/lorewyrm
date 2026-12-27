import { type Dice, parseDice, rollDice } from '@lorewyrm/shared/workflows';

export type PreviewDice = { roll: Dice; queue: (totals: readonly number[]) => void; clear: () => void };

function canGive(expression: string, total: number): boolean {
  const parsed = parseDice(expression);
  if (!parsed) {
    return false;
  }
  const { count, sides, mode, keep, bonus } = parsed;
  const dice = mode ? Math.min(keep, count) : count;
  return Number.isInteger(total) && total >= dice + bonus && total <= dice * sides + bonus;
}

export function createPreviewDice(onImpossible: (message: string) => void): PreviewDice {
  let queued: number[] = [];

  return {
    roll: (expression) => {
      const total = queued.shift();
      if (total === undefined) {
        return rollDice(expression);
      }
      if (canGive(expression, total)) {
        return total;
      }
      queued = [];
      onImpossible(`The dice ${expression} cannot give ${total}.`);
      return null;
    },
    queue: (totals) => void queued.push(...totals),
    clear: () => (queued = []),
  };
}
