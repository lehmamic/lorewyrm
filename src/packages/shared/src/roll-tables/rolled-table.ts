import {
  type LocalizedText,
  type RollTable,
  type RollTableCount,
  type RollTableResult,
  rowOf,
} from '@lorewyrm/plugin-api';

import { rollDice, type RollDie, rollDie } from '../workflows/roll-dice';
import { openTableOf, type TableEntries } from './table-entry';

export const maxRolls = 500;

export type RolledTable = {
  kind: 'table';
  key: string;
  tableId: string;
  // Null when the row was chosen or nothing is rolled yet
  total: number | null;
  // Null while nothing is rolled, or when no row has the total
  rowIndex: number | null;
  results: readonly RolledResult[];
};

export type RolledResult =
  | RolledTable
  | { kind: 'text'; key: string; text: LocalizedText }
  | { kind: 'entry'; key: string; entryId: string; count: number }
  | { kind: 'money'; key: string; amount: number; currency: LocalizedText };

export const rootKey = 'root';

type Rolling = { entries: TableEntries; die: RollDie; rollsLeft: number };
type Pick = { rowIndex: number | null; total: number | null };

const rollingWith = (entries: TableEntries, die: RollDie): Rolling => ({ entries, die, rollsLeft: maxRolls });

const currentId = ({ entries }: Rolling, id: string) => entries.get(id)?.id ?? id;

function unrolled(key: string, tableId: string): RolledTable {
  return { kind: 'table', key, tableId, total: null, rowIndex: null, results: [] };
}

function countOf(count: RollTableCount | undefined, { die }: Rolling): number {
  const value = typeof count === 'string' ? rollDice(count, die) : (count ?? 1);
  return Math.max(0, value);
}

function pickedRow(table: RollTable, { die }: Rolling): Pick {
  const total = rollDice(table.dice, die);
  const row = rowOf(table, total);

  return { total, rowIndex: row ? table.rows.indexOf(row) : null };
}

function resultsOf(
  result: RollTableResult,
  key: string,
  ancestors: ReadonlySet<string>,
  rolling: Rolling,
): RolledResult[] {
  if ('text' in result) {
    return [{ kind: 'text', key, text: result.text }];
  }
  if ('money' in result) {
    const amount = Math.max(0, rollDice(result.money, rolling.die) * (result.times ?? 1));
    return [{ kind: 'money', key, amount, currency: result.currency }];
  }
  if ('entry' in result) {
    const count = countOf(result.count, rolling);
    return count > 0 ? [{ kind: 'entry', key, entryId: currentId(rolling, result.entry), count }] : [];
  }

  const tableId = currentId(rolling, result.table);
  const count = countOf(result.count, rolling);
  const nested: RolledTable[] = [];
  for (let repeat = 0; repeat < count; repeat += 1) {
    const childKey = `${key}-${repeat}`;
    if (ancestors.has(tableId) || rolling.rollsLeft <= 0) {
      // One node stands for all that are left, it has its own button.
      nested.push(unrolled(childKey, tableId));
      break;
    }
    nested.push(rolledNode(childKey, tableId, ancestors, rolling));
  }
  return nested;
}

function nodeWith(
  key: string,
  tableId: string,
  pick: Pick,
  ancestors: ReadonlySet<string>,
  rolling: Rolling,
): RolledTable {
  const row = pick.rowIndex === null ? undefined : openTableOf(rolling.entries, tableId)?.rows[pick.rowIndex];
  const inside = new Set([...ancestors, tableId]);
  const results = (row?.results ?? []).flatMap((result, index) =>
    resultsOf(result, `${key}.${index}`, inside, rolling),
  );

  return { kind: 'table', key, tableId, ...pick, results };
}

function rolledNode(key: string, tableId: string, ancestors: ReadonlySet<string>, rolling: Rolling): RolledTable {
  const table = openTableOf(rolling.entries, tableId);
  if (!table) {
    return unrolled(key, tableId);
  }
  rolling.rollsLeft -= 1;
  return nodeWith(key, tableId, pickedRow(table, rolling), ancestors, rolling);
}

export function rollTable(tableId: string, entries: TableEntries, die: RollDie = rollDie): RolledTable {
  const rolling = rollingWith(entries, die);
  return rolledNode(rootKey, currentId(rolling, tableId), new Set(), rolling);
}

export function chooseRootRow(
  tableId: string,
  rowIndex: number,
  entries: TableEntries,
  die: RollDie = rollDie,
): RolledTable {
  const rolling = rollingWith(entries, die);
  return nodeWith(rootKey, currentId(rolling, tableId), { rowIndex, total: null }, new Set(), rolling);
}

export function findNode(node: RolledTable, key: string): RolledTable | null {
  if (node.key === key) {
    return node;
  }
  for (const result of node.results) {
    const found = result.kind === 'table' ? findNode(result, key) : null;
    if (found) {
      return found;
    }
  }
  return null;
}

function replaced(
  node: RolledTable,
  key: string,
  ancestors: ReadonlySet<string>,
  replace: (node: RolledTable, ancestors: ReadonlySet<string>) => RolledTable,
): RolledTable {
  if (node.key === key) {
    return replace(node, ancestors);
  }
  const inside = new Set([...ancestors, node.tableId]);
  const results = node.results.map((result) =>
    result.kind === 'table' ? replaced(result, key, inside, replace) : result,
  );

  return results.every((result, index) => result === node.results[index]) ? node : { ...node, results };
}

export function rollAgain(tree: RolledTable, key: string, entries: TableEntries, die: RollDie = rollDie): RolledTable {
  return replaced(tree, key, new Set(), (node, ancestors) =>
    rolledNode(key, node.tableId, ancestors, rollingWith(entries, die)),
  );
}

export function chooseRow(
  tree: RolledTable,
  key: string,
  rowIndex: number,
  entries: TableEntries,
  die: RollDie = rollDie,
): RolledTable {
  return replaced(tree, key, new Set(), (node, ancestors) =>
    nodeWith(key, node.tableId, { rowIndex, total: null }, ancestors, rollingWith(entries, die)),
  );
}
