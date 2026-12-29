import type { Entry, EntryId, RollTable, RollTableResult, RollTableRow } from './v1/schema-types.ts';

const maxDice = 100;
const maxSides = 1000;
const expressionPattern = /^(\d+)d(\d+)(?:(?:kh|kl)(\d+))?([+-]\d+)?$/;

type Range = { min: number; max: number };

function parse(expression: string) {
  const match = expressionPattern.exec(expression);
  if (!match) {
    throw new Error(`Invalid dice expression: ${expression}`);
  }
  const [, count, sides, keep, bonus] = match;
  return { count: Number(count), sides: Number(sides), keep: Number(keep ?? count), bonus: Number(bonus ?? 0) };
}

/** The lowest and highest total of the dice, with their keep and modifier. */
export function diceRange(expression: string): { min: number; max: number } {
  const { count, sides, keep, bonus } = parse(expression);
  const kept = Math.min(keep, count);
  return { min: kept + bonus, max: kept * sides + bonus };
}

function rangeOf({ when }: RollTableRow): Range {
  return typeof when === 'number' ? { min: when, max: when } : when;
}

/** The row for a total of the dice, or null when no row has it. */
export function rowOf(table: RollTable, total: number): RollTableRow | null {
  return (
    table.rows.find((row) => {
      const { min, max } = rangeOf(row);
      return total >= min && total <= max;
    }) ?? null
  );
}

function described({ min, max }: Range): string {
  return min === max ? `${min}` : `${min} to ${max}`;
}

function merged(ranges: readonly Range[]): Range[] {
  const result: Range[] = [];
  for (const range of [...ranges].sort((left, right) => left.min - right.min)) {
    const last = result.at(-1);
    if (last && range.min <= last.max + 1) {
      last.max = Math.max(last.max, range.max);
    } else {
      result.push({ ...range });
    }
  }
  return result;
}

function coverage(ranges: readonly Range[], die: Range): { overlaps: Range[]; gaps: Range[] } {
  const overlaps: Range[] = [];
  const gaps: Range[] = [];
  let next = die.min;
  const inside = ranges
    .map(({ min, max }) => ({ min: Math.max(min, die.min), max: Math.min(max, die.max) }))
    .filter(({ min, max }) => min <= max)
    .sort((left, right) => left.min - right.min);
  for (const { min, max } of inside) {
    if (min < next) {
      overlaps.push({ min, max: Math.min(max, next - 1) });
    } else if (min > next) {
      gaps.push({ min: next, max: min - 1 });
    }
    next = Math.max(next, max + 1);
  }
  if (next <= die.max) {
    gaps.push({ min: next, max: die.max });
  }
  return { overlaps: merged(overlaps), gaps };
}

function expressionsOf({ dice, rows }: RollTable): string[] {
  return [
    dice,
    ...rows.flatMap(({ results }) =>
      results.flatMap((result) => [
        ...('money' in result ? [result.money] : []),
        ...('count' in result && typeof result.count === 'string' ? [result.count] : []),
      ]),
    ),
  ];
}

function isTooLarge(expression: string): boolean {
  const { count, sides } = parse(expression);
  return count > maxDice || sides > maxSides;
}

function rowErrors(id: string, table: RollTable): string[] {
  const tooLarge = [...new Set(expressionsOf(table).filter(isTooLarge))].map(
    (expression) =>
      `table '${id}' has the dice ${expression}, the app rolls at most ${maxDice} dice with at most ${maxSides} sides`,
  );
  const ranges = table.rows.map(rangeOf);
  const inverted = ranges
    .filter(({ min, max }) => min > max)
    .map((range) => `table '${id}' has the range ${described(range)}, whose end is before its start`);
  if (isTooLarge(table.dice)) {
    return [...tooLarge, ...inverted];
  }

  const die = diceRange(table.dice);
  const valid = ranges.filter(({ min, max }) => min <= max);
  const { overlaps, gaps } = coverage(valid, die);
  return [
    ...tooLarge,
    ...inverted,
    ...valid
      .filter(({ min, max }) => min < die.min || max > die.max)
      .map(
        (range) => `table '${id}' has the range ${described(range)}, but ${table.dice} rolls ${die.min} to ${die.max}`,
      ),
    ...overlaps.map((range) => `table '${id}' has more than one row for ${described(range)}`),
    ...gaps.map((range) => `table '${id}' has no row for ${described(range)}`),
  ];
}

function resultsOf({ rows }: RollTable): RollTableResult[] {
  return rows.flatMap(({ results }) => results);
}

// Each circle once, found by a depth first search without recursion, as a pack can chain many tables.
function circles(targets: ReadonlyMap<string, readonly string[]>): string[][] {
  const found: string[][] = [];
  const done = new Set<string>();
  for (const start of targets.keys()) {
    const path = done.has(start) ? [] : [{ id: start, next: 0 }];
    const onPath = new Set(path.map(({ id }) => id));
    while (path.length > 0) {
      const step = path.at(-1)!;
      const target = targets.get(step.id)?.[step.next++];
      if (target === undefined) {
        path.pop();
        onPath.delete(step.id);
        done.add(step.id);
      } else if (onPath.has(target)) {
        const from = path.findIndex(({ id }) => id === target);
        found.push([...path.slice(from).map(({ id }) => id), target]);
      } else if (!done.has(target)) {
        path.push({ id: target, next: 0 });
        onPath.add(target);
      }
    }
  }
  return found;
}

function currentIds(entries: readonly Entry[]): (id: string) => string {
  const current = new Map(entries.flatMap(({ id, replaces = [] }) => replaces.map((former) => [former, id] as const)));
  return (id) => current.get(id) ?? id;
}

/** The problems of the random tables within one pack. */
export function rollTableErrors(entries: readonly Entry[]): string[] {
  const currentId = currentIds(entries);
  const byId = new Map(entries.map((entry) => [entry.id as string, entry]));
  const targets = new Map<string, string[]>();
  const errors = entries.flatMap(({ id, rollTable }) => {
    if (!rollTable) {
      return [];
    }
    const named = resultsOf(rollTable).flatMap((result) => ('table' in result ? [result.table] : []));
    targets.set(id, [...new Set(named.map(currentId))]);
    return [
      ...rowErrors(id, rollTable),
      ...[...new Set(named)]
        .filter((target) => byId.has(currentId(target)) && !byId.get(currentId(target))!.rollTable)
        .map((target) => `table '${id}' rolls on '${target}', which is no table`),
    ];
  });
  return [...errors, ...circles(targets).map((circle) => `tables form a circle: ${circle.join(' -> ')}`)];
}

/** Ids that tables name and that neither the entries, by their ids or former ids, nor the known ids have. */
export function unknownRollTableEntries(
  entries: readonly Entry[],
  known: ReadonlySet<string>,
): { table: EntryId; entry: EntryId }[] {
  const own = new Set<string>(entries.flatMap(({ id, replaces = [] }) => [id, ...replaces]));
  return entries.flatMap(({ id, rollTable }) => {
    const named = rollTable
      ? resultsOf(rollTable).flatMap((result) =>
          'entry' in result ? [result.entry] : 'table' in result ? [result.table] : [],
        )
      : [];
    return [...new Set(named)]
      .filter((entry) => !own.has(entry) && !known.has(entry))
      .map((entry) => ({ table: id, entry }));
  });
}
