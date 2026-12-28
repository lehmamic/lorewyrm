import type { WorkflowDraftAction } from './workflow-draft';

function without(numbers: readonly number[], used: readonly number[]): number[] {
  const left = [...numbers];
  for (const number of used) {
    const index = left.indexOf(number);
    if (index >= 0) {
      left.splice(index, 1);
    }
  }
  return left;
}

function fits(pattern: readonly number[], assign: Record<string, number>): boolean {
  const used = Object.values(assign);
  return without(pattern, used).length === pattern.length - used.length;
}

export function patternOf(patterns: readonly number[][], assign: Record<string, number>): number {
  return Math.max(
    0,
    patterns.findIndex((pattern) => fits(pattern, assign)),
  );
}

// The pattern shown last stays while what is handed out still fits it. A suggestion may bring another one.
export function shownPattern(
  patterns: readonly number[][],
  shown: number | undefined,
  assign: Record<string, number>,
): number {
  const kept = shown === undefined ? undefined : patterns[shown];
  return kept && fits(kept, assign) ? shown! : patternOf(patterns, assign);
}

export function numbersFor(numbers: readonly number[], assign: Record<string, number>, target: string): number[] {
  const others = Object.entries(assign).flatMap(([key, value]) => (key === target ? [] : [value]));
  return [...new Set(without(numbers, others))].sort((a, b) => b - a);
}

export function assignNumber(
  assign: Record<string, number>,
  target: string,
  value: number | null,
): Record<string, number> {
  const { [target]: _, ...others } = assign;
  return value === null ? others : { ...others, [target]: value };
}

// Gives a number of the pattern to a target. The holder of a used up number takes the former one of the target.
export function handOutNumber(
  assign: Record<string, number>,
  pattern: readonly number[],
  target: string,
  value: number,
  canHold: (target: string, value: number) => boolean = () => true,
): Record<string, number> {
  const { [target]: previous, ...others } = assign;
  if (previous === value) {
    return others;
  }
  const holders = Object.keys(others).filter((key) => others[key] === value);
  const former = holders.length >= pattern.filter((number) => number === value).length ? holders.at(-1) : undefined;
  if (former !== undefined) {
    delete others[former];
    if (previous !== undefined && canHold(former, previous)) {
      others[former] = previous;
    }
  }
  return { ...others, [target]: value };
}

// The only distribution of a pattern of equal numbers on as many open targets, else null.
export function onlyAssign(targets: readonly string[], pattern: readonly number[]): Record<string, number> | null {
  return pattern.length === targets.length && new Set(pattern).size === 1
    ? Object.fromEntries(targets.map((target) => [target, pattern[0]!]))
    : null;
}

export function assignAction(key: string, assign: Record<string, number>): WorkflowDraftAction {
  return { type: 'choose', key, selection: Object.keys(assign).length > 0 ? { assign } : null };
}
