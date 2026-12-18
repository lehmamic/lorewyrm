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

export function patternOf(patterns: readonly number[][], assign: Record<string, number>): number {
  const used = Object.values(assign);
  return Math.max(
    0,
    patterns.findIndex((pattern) => without(pattern, used).length === pattern.length - used.length),
  );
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
