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

export function pointsFor(item: BudgetItem, base: number, value: number): number {
  return costOf(item, value) - costOf(item, base);
}

export function remainingPoints(choice: BudgetChoice, spend: Record<string, number> | undefined): number {
  return choice.budget - sum(Object.values(spend ?? {}));
}
