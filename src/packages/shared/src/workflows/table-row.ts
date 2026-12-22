import type { Choice } from '@lorewyrm/plugin-api';

export type TableChoice = Extract<Choice, { type: 'table' }>;
export type TableRow = TableChoice['rows'][number];

export function findRow(rows: readonly TableRow[], rolls: readonly number[]): TableRow | null {
  return (
    rows.find((row) =>
      row.when.every((condition, index) => {
        const roll = rolls[index];
        if (roll === undefined) {
          return false;
        }
        return typeof condition === 'number' ? roll === condition : roll >= condition.min && roll <= condition.max;
      }),
    ) ?? null
  );
}
