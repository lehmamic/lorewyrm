import { type Choice, sum } from '@lorewyrm/plugin-api';

export type BudgetChoice = Extract<Choice, { type: 'budget' }>;
export type BudgetItem = BudgetChoice['items'][number];

export function highestValue(item: BudgetItem): number {
  return item.min + item.costs.length - 1;
}

function costOf(item: BudgetItem, value: number): number {
  return item.costs[Math.min(value, highestValue(item)) - item.min] ?? 0;
}

export function baseValue(item: BudgetItem, current: number, spent: number): number {
  const value = Math.min(highestValue(item), Math.max(item.min, current));
  const cost = costOf(item, value) - spent;
  const index = spent === 0 ? value - item.min : item.costs.findIndex((candidate) => candidate === cost);
  return index < 0 ? item.min : item.min + index;
}

export function boughtValue(item: BudgetItem, values: Record<string, number>): number {
  return Math.max(item.min, values[item.target] ?? item.min);
}

export function pointsFor(item: BudgetItem, base: number, value: number): number {
  return costOf(item, value) - costOf(item, base);
}

export function remainingPoints(choice: BudgetChoice, spend: Record<string, number> | undefined): number {
  return choice.budget - sum(Object.values(spend ?? {}));
}

// The values that suggested points reach, as the values of a budget are written when the player spends them.
export function valuesForSpend(
  choice: BudgetChoice,
  suggested: Record<string, number>,
  current: Record<string, number>,
  spent: Record<string, number> = {},
): { spend: Record<string, number>; values: Record<string, number> } {
  const reached = choice.items.map((item) => {
    const base = baseValue(item, current[item.target] ?? item.min, spent[item.target] ?? 0);
    let value = base;
    while (value < highestValue(item) && pointsFor(item, base, value + 1) <= (suggested[item.target] ?? 0)) {
      value += 1;
    }
    return { target: item.target, value, points: pointsFor(item, base, value) };
  });
  return {
    spend: Object.fromEntries(reached.flatMap(({ target, points }) => (points === 0 ? [] : [[target, points]]))),
    values: Object.fromEntries(reached.map(({ target, value }) => [target, value])),
  };
}
