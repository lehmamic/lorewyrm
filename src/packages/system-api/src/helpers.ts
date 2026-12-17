import type { Count } from './v1/schema-types';

export function choiceKey(entryId: string, choiceId: string): string {
  return `${entryId}#${choiceId}`;
}

export function countRange(count: Count): { min: number; max: number } {
  return typeof count === 'number' ? { min: count, max: count } : count;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
